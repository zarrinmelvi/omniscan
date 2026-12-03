import { defineEventHandler, readBody, createError } from 'h3'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { prisma } from '../../../lib/prisma'
import { sendEmailChangeCode } from '../../../utils/email'

const JWT_SECRET      = process.env.JWT_SECRET || 'your-default-jwt-secret'
const CODE_EXPIRY_MS  = 10 * 60 * 1000  // 10 minutes
const COOLDOWN_MS     = 60  * 1000      // 60-second resend cooldown
const SALT_ROUNDS     = 10

// Same TLD allowlist as the Registration page, plus the domain allowlist.
const KNOWN_TLDS =
	'com|org|net|edu|gov|mil|int|info|biz|name|pro|' +
	'app|dev|io|ai|co|me|tv|cc|online|store|' +
	'us|uk|ca|au|de|fr|jp|cn|br|in|mx|ph|sg|nz|za|' +
	'ng|ke|pk|bd|id|my|th|vn|' +
	'es|it|nl|pl|se|no|fi|dk|be|ch|at|ru|tr|' +
	'sa|ae|eg|il|ar|cl|pe|ve'
const EMAIL_RE = new RegExp(`^[^\\s@]+@[^\\s@]+(\\.[^\\s@]+)*\\.(${KNOWN_TLDS})$`, 'i')

const ALLOWED_DOMAINS = ['gmail.com', 'outlook.com', 'hotmail.com', 'yahoo.com']

function isAllowedDomain(email: string): boolean {
	const domain = email.split('@').pop()?.toLowerCase()
	return !!domain && ALLOWED_DOMAINS.includes(domain)
}

function generateOtp(): string {
	return String(Math.floor(100_000 + Math.random() * 900_000))
}

/**
 * POST /api/users/email/link-request-code
 * Body: { new_email: string, verification_token: string }
 * PUBLIC — no session. The verification_token is the short-lived
 * email_change_verified JWT issued by verify-link.get.ts (the admin-sent /
 * self-sent email-change link), so identity is proven by the token.
 *
 * Step 1 of the link-based email-change flow:
 *   1. Validates the token and the new email (strict format, lengths, unique).
 *   2. Stores pending_email + bcrypt-hashed 6-digit OTP + 10-min expiry.
 *   3. Emails the code to the NEW address so the user proves ownership.
 * The DB email is only written by link-verify-code.post.ts.
 */
export default defineEventHandler(async (event) => {
	const body = (await readBody(event).catch(() => null)) as {
		new_email?: unknown
		verification_token?: unknown
	} | null

	const newEmail          = typeof body?.new_email          === 'string' ? body.new_email.trim().toLowerCase()          : ''
	const verificationToken = typeof body?.verification_token === 'string' ? body.verification_token.trim() : ''

	if (!newEmail) {
		throw createError({ statusCode: 400, statusMessage: 'New email address is required.' })
	}
	if (!EMAIL_RE.test(newEmail) || !isAllowedDomain(newEmail)) {
		throw createError({ statusCode: 400, statusMessage: 'Please use a valid email provider (Gmail, Outlook, Hotmail, or Yahoo).' })
	}
	if (newEmail.length > 50) {
		throw createError({ statusCode: 400, statusMessage: 'Email is too long (max 50 characters).' })
	}
	const localPart = newEmail.split('@')[0] ?? ''
	if (localPart.length > 30) {
		throw createError({ statusCode: 400, statusMessage: 'Email is too long (local part must be 30 characters or fewer).' })
	}
	if (!verificationToken) {
		throw createError({ statusCode: 400, statusMessage: 'Verification token is required.' })
	}

	// Validate the short-lived identity JWT.
	let payload: { userId: number; type: string }
	try {
		payload = jwt.verify(verificationToken, JWT_SECRET) as { userId: number; type: string }
	} catch {
		throw createError({ statusCode: 400, statusMessage: 'Verification session has expired. Please start over.' })
	}
	if (payload.type !== 'email_change_verified' || !payload.userId) {
		throw createError({ statusCode: 400, statusMessage: 'Invalid verification token.' })
	}

	const user = await prisma.user.findUnique({
		where: { id: payload.userId },
		select: {
			id: true,
			name: true,
			email: true,
			pending_email: true,
			email_change_code_expires_at: true,
		},
	})

	if (!user) {
		throw createError({ statusCode: 404, statusMessage: 'User not found.' })
	}

	if (newEmail === user.email.toLowerCase()) {
		throw createError({ statusCode: 400, statusMessage: 'New email must be different from your current email.' })
	}

	// Uniqueness check.
	const taken = await prisma.user.findUnique({
		where: { email: newEmail },
		select: { id: true },
	})
	if (taken && taken.id !== user.id) {
		throw createError({ statusCode: 409, statusMessage: 'This email is already in use by another account.' })
	}

	// 60-second resend cooldown, derived from the last code's issued-at time.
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

	// Store the pending email and OTP hash — `email` stays untouched.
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
