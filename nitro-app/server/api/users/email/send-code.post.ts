import { defineEventHandler, createError } from 'h3'
import bcrypt from 'bcrypt'
import { prisma } from '../../../lib/prisma'
import { requireAuth } from '../../../utils/requireAuth'
import { sendEmailChangeCode } from '../../../utils/email'

const CODE_EXPIRY_MS  = 10 * 60 * 1000  // 10 minutes
const COOLDOWN_MS     = 60  * 1000       // 60-second resend cooldown
const SALT_ROUNDS     = 10

/** Generate a zero-padded 6-digit numeric OTP. */
function generateOtp(): string {
	return String(Math.floor(100_000 + Math.random() * 900_000))
}

/**
 * POST /api/users/email/send-code
 * Authenticated. Generates a 6-digit OTP, stores its bcrypt hash + a 10-minute
 * expiry on the user row, and sends the code to the user's current email.
 * Enforces a 60-second cooldown to prevent spam.
 * Returns { success, masked_email, cooldown_seconds: 0 } on success.
 */
export default defineEventHandler(async (event) => {
	const authUser = requireAuth(event)

	const user = await prisma.user.findUnique({
		where: { id: authUser.id },
		select: {
			id: true,
			name: true,
			email: true,
			email_change_code_expires_at: true,
		},
	})

	if (!user) {
		throw createError({ statusCode: 404, statusMessage: 'User not found.' })
	}

	// Cooldown: if a code was sent recently, tell the client how long to wait.
	if (user.email_change_code_expires_at) {
		const issuedAt  = user.email_change_code_expires_at.getTime() - CODE_EXPIRY_MS
		const elapsed   = Date.now() - issuedAt
		if (elapsed < COOLDOWN_MS) {
			const remaining = Math.ceil((COOLDOWN_MS - elapsed) / 1000)
			throw createError({
				statusCode: 429,
				statusMessage: `Please wait ${remaining} second${remaining === 1 ? '' : 's'} before requesting another code.`,
				data: { cooldown_seconds: remaining },
			})
		}
	}

	const code    = generateOtp()
	const hash    = await bcrypt.hash(code, SALT_ROUNDS)
	const expires = new Date(Date.now() + CODE_EXPIRY_MS)

	await prisma.user.update({
		where: { id: user.id },
		data: {
			email_change_code_hash:       hash,
			email_change_code_expires_at: expires,
		},
	})

	const result = await sendEmailChangeCode(user.email, user.name, code)
	if (!result.success) {
		// Roll back the stored hash so the user can try again immediately.
		await prisma.user.update({
			where: { id: user.id },
			data: {
				email_change_code_hash:       null,
				email_change_code_expires_at: null,
			},
		})
		throw createError({
			statusCode: 500,
			statusMessage: 'Failed to send verification code. Please try again.',
		})
	}

	// Mask the email for display: first char + *** + last char before @, full domain.
	const [local, domain] = user.email.split('@')
	const masked = local.length <= 2
		? `${local[0]}***@${domain}`
		: `${local[0]}***${local[local.length - 1]}@${domain}`

	return { success: true, masked_email: masked, cooldown_seconds: 60 }
})
