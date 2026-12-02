import { defineEventHandler, readBody, createError } from 'h3'
import jwt from 'jsonwebtoken'
import { prisma } from '../../../lib/prisma'
import { requireAuth } from '../../../utils/requireAuth'

const JWT_SECRET = process.env.JWT_SECRET || 'your-default-jwt-secret'

/**
 * PUT /api/users/email
 * Body: { new_email: string, verification_token: string }
 * Authenticated. Validates the short-lived JWT issued by verify-code, checks
 * the new email is not already in use, then updates the user's email and marks
 * it as verified (email was just confirmed via OTP on their old address).
 */
export default defineEventHandler(async (event) => {
	const authUser = requireAuth(event)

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

	// Validate the short-lived JWT from the verify-code step.
	let payload: { userId: number; type: string }
	try {
		payload = jwt.verify(verificationToken, JWT_SECRET) as { userId: number; type: string }
	} catch {
		throw createError({ statusCode: 400, statusMessage: 'Verification session has expired. Please start over.' })
	}

	if (payload.type !== 'email_change_verified' || payload.userId !== authUser.id) {
		throw createError({ statusCode: 400, statusMessage: 'Invalid verification token.' })
	}

	// Make sure the new email is not already taken.
	const existing = await prisma.user.findUnique({ where: { email: newEmail } })
	if (existing) {
		throw createError({ statusCode: 409, statusMessage: 'That email address is already in use.' })
	}

	await prisma.user.update({
		where: { id: authUser.id },
		data: {
			email:          newEmail,
			email_verified: true,   // OTP on old email serves as identity proof
		},
	})

	return { success: true, email: newEmail }
})
