import { defineEventHandler, readBody, createError } from 'h3'
import jwt from 'jsonwebtoken'
import { prisma } from '../../../lib/prisma'

const JWT_SECRET = process.env.JWT_SECRET || 'your-default-jwt-secret'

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

	// Basic email format check.
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
		throw createError({ statusCode: 400, statusMessage: 'Please enter a valid email address.' })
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
	if (existing) {
		throw createError({ statusCode: 409, statusMessage: 'That email address is already in use.' })
	}

	await prisma.user.update({
		where: { id: payload.userId },
		data: {
			email:          newEmail,
			email_verified: true,
		},
	})

	return { success: true, email: newEmail }
})
