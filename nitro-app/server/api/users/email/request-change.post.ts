import { defineEventHandler, readBody, createError } from 'h3'
import bcrypt from 'bcrypt'
import { prisma } from '../../../lib/prisma'
import { requireAuth } from '../../../utils/requireAuth'
import { sendEmailChangeCode } from '../../../utils/email'

const CODE_EXPIRY_MS = 10 * 60 * 1000  // 10 minutes
const COOLDOWN_MS    = 60  * 1000       // 60-second resend cooldown
const SALT_ROUNDS    = 10

const KNOWN_TLDS =
	'com|org|net|edu|gov|mil|int|info|biz|name|pro|' +
	'app|dev|io|ai|co|me|tv|cc|online|store|' +
	'us|uk|ca|au|de|fr|jp|cn|br|in|mx|ph|sg|nz|za|' +
	'ng|ke|pk|bd|id|my|th|vn|' +
	'es|it|nl|pl|se|no|fi|dk|be|ch|at|ru|tr|' +
	'sa|ae|eg|il|ar|cl|pe|ve'
const EMAIL_RE = new RegExp(`^[^\\s@]+@[^\\s@]+(\\.[^\\s@]+)*\\.(${KNOWN_TLDS})$`, 'i')

// Domain allowlist — same as the registration page.
const ALLOWED_DOMAINS = ['gmail.com', 'outlook.com', 'hotmail.com', 'yahoo.com']

function isAllowedDomain(email: string): boolean {
	const domain = email.split('@').pop()?.toLowerCase()
	return !!domain && ALLOWED_DOMAINS.includes(domain)
}

function generateOtp(): string {
	return String(Math.floor(100_000 + Math.random() * 900_000))
}

/**
 * POST /api/users/email/request-change
 * Body: { new_email: string }
 * Authenticated (consumer self-service).
 *
 * Phase 1 of the secure email-change flow:
 *   1. Validates the new email (format, length, not already taken).
 *   2. Saves it to pending_email on the user row (does NOT touch email yet).
 *   3. Generates a 6-digit OTP, hashes it, stores hash + expiry.
 *   4. Sends the code to the NEW email address so the user proves they own it.
 *   5. Returns { masked_pending_email, cooldown_seconds } for the UI.
 *
 * The DB email is only updated when verify-change.post.ts confirms the OTP.
 */
export default defineEventHandler(async (event) => {
	const authUser = requireAuth(event)

	const body = (await readBody(event).catch(() => null)) as { new_email?: unknown } | null
	const newEmail = typeof body?.new_email === 'string' ? body.new_email.trim().toLowerCase() : ''

	if (!newEmail) {
		throw createError({ statusCode: 400, statusMessage: 'New email address is required.' })
	}

	// Strict format check + domain allowlist (gmail/outlook/hotmail/yahoo only).
	if (!EMAIL_RE.test(newEmail) || !isAllowedDomain(newEmail)) {
		throw createError({ statusCode: 400, statusMessage: 'Please use a valid email provider (Gmail, Outlook, Hotmail, or Yahoo).' })
	}

	// Length guards.
	if (newEmail.length > 50) {
		throw createError({ statusCode: 400, statusMessage: 'Email is too long (max 50 characters).' })
	}
	const localPart = newEmail.split('@')[0] ?? ''
	if (localPart.length > 30) {
		throw createError({ statusCode: 400, statusMessage: 'Email is too long (local part must be 30 characters or fewer).' })
	}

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

	// Same-email guard.
	if (newEmail === user.email.toLowerCase()) {
		throw createError({ statusCode: 400, statusMessage: 'New email must be different from your current email.' })
	}

	// Uniqueness check — make sure nobody else holds this address.
	const taken = await prisma.user.findUnique({
		where: { email: newEmail },
		select: { id: true },
	})
	if (taken && taken.id !== user.id) {
		throw createError({ statusCode: 409, statusMessage: 'This email is already in use by another account.' })
	}

	// 60-second resend cooldown.
	if (user.email_change_code_expires_at) {
		const issuedAt = user.email_change_code_expires_at.getTime() - CODE_EXPIRY_MS
		const elapsed  = Date.now() - issuedAt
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

	// Store the pending email and the OTP hash — no change to `email` yet.
	await prisma.user.update({
		where: { id: user.id },
		data: {
			pending_email:                newEmail,
			email_change_code_hash:       hash,
			email_change_code_expires_at: expires,
		},
	})

	// Send the code to the NEW email address so the user proves they own it.
	const result = await sendEmailChangeCode(newEmail, user.name, code)
	if (!result.success) {
		// Roll back so the user can try again immediately.
		await prisma.user.update({
			where: { id: user.id },
			data: {
				pending_email:                null,
				email_change_code_hash:       null,
				email_change_code_expires_at: null,
			},
		})
		throw createError({
			statusCode: 500,
			statusMessage: 'Failed to send verification code. Please try again.',
		})
	}

	// Mask the pending email for display: s***2@gmail.com
	const [local, domain] = newEmail.split('@')
	const masked = local.length <= 2
		? `${local[0]}***@${domain}`
		: `${local[0]}***${local[local.length - 1]}@${domain}`

	return { success: true, masked_pending_email: masked, cooldown_seconds: 60 }
})
