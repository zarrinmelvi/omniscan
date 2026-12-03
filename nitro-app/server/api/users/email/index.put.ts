import { defineEventHandler, readBody, createError } from 'h3'
import jwt from 'jsonwebtoken'
import { prisma } from '../../../lib/prisma'

const JWT_SECRET = process.env.JWT_SECRET || 'your-default-jwt-secret'

// Strict TLD regex + domain allowlist — same as the registration page.
// Only gmail/outlook/hotmail/yahoo are accepted.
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

/**
 * PUT /api/users/email
 * Body: { new_email: string, verification_token: string }
 * PUBLIC — no session cookie required. The verification_token (a short-lived
 * JWT issued by verify-link.get.ts or verify-code.post.ts) is the sole
 * proof of identity. userId is extracted from the token itself, not from a
 * session, because this endpoint is called from VerifyEmailChangePage which
 * the user opens from an email link while unauthenticated.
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

	// Length guards — prevents absurdly long strings from reaching the DB.
	if (newEmail.length > 50) {
		throw createError({ statusCode: 400, statusMessage: 'Email is too long (max 50 characters).' })
	}
	const localPart = newEmail.split('@')[0] ?? ''
	if (localPart.length > 30) {
		throw createError({ statusCode: 400, statusMessage: 'Email is too long (local part before @ must be 30 characters or fewer).' })
	}
	if (!verificationToken) {
		throw createError({ statusCode: 400, statusMessage: 'Verification token is required.' })
	}

	// Strict format + domain allowlist (gmail/outlook/hotmail/yahoo only).
	if (!EMAIL_RE.test(newEmail) || !isAllowedDomain(newEmail)) {
		throw createError({ statusCode: 400, statusMessage: 'Please use a valid email provider (Gmail, Outlook, Hotmail, or Yahoo).' })
	}

	// Validate the short-lived JWT — userId lives inside it, no session needed.
	let payload: { userId: number; type: string }
	try {
		payload = jwt.verify(verificationToken, JWT_SECRET) as { userId: number; type: string }
	} catch {
		throw createError({ statusCode: 400, statusMessage: 'Verification session has expired. Please start over.' })
	}

	if (payload.type !== 'email_change_verified' || !payload.userId) {
		throw createError({ statusCode: 400, statusMessage: 'Invalid verification token.' })
	}

	// Make sure the new email is not already taken.
	const existing = await prisma.user.findUnique({ where: { email: newEmail } })
	if (existing && existing.id !== payload.userId) {
		throw createError({ statusCode: 409, statusMessage: 'This email is already in use by another account.' })
	}

	try {
		await prisma.user.update({
			where: { id: payload.userId },
			data: {
				email:          newEmail,
				email_verified: true,
			},
		})
	} catch (err: any) {
		if (err?.code === 'P2002') {
			throw createError({
				statusCode: 409,
				statusMessage: 'This email is already in use by another account.',
			})
		}
		throw err
	}

	return { success: true, email: newEmail }
})
