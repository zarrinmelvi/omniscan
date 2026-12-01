import { defineEventHandler, readBody, createError } from 'h3'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { prisma } from '../../../lib/prisma'
import { requireAuth } from '../../../utils/requireAuth'

const JWT_SECRET      = process.env.JWT_SECRET || 'your-default-jwt-secret'
const TOKEN_EXPIRY_MS = 10 * 60 * 1000  // 10-minute window to submit the new email

/**
 * POST /api/users/email/verify-code
 * Body: { code: string }
 * Authenticated. Validates the 6-digit OTP against the stored hash.
 * On success clears the OTP fields and returns a short-lived signed token
 * { type: 'email_change_verified', userId } that the final PUT /api/users/email
 * step requires. The token expires in 10 minutes.
 */
export default defineEventHandler(async (event) => {
	const authUser = requireAuth(event)

	const body = (await readBody(event).catch(() => null)) as { code?: unknown } | null
	const code = typeof body?.code === 'string' ? body.code.trim() : ''

	if (!code || !/^\d{6}$/.test(code)) {
		throw createError({ statusCode: 400, statusMessage: 'Please enter the 6-digit code.' })
	}

	const user = await prisma.user.findUnique({
		where: { id: authUser.id },
		select: {
			id: true,
			email_change_code_hash:       true,
			email_change_code_expires_at: true,
		},
	})

	if (!user) {
		throw createError({ statusCode: 404, statusMessage: 'User not found.' })
	}

	if (!user.email_change_code_hash || !user.email_change_code_expires_at) {
		throw createError({ statusCode: 400, statusMessage: 'No verification code found. Please request a new one.' })
	}

	if (new Date() > user.email_change_code_expires_at) {
		throw createError({ statusCode: 400, statusMessage: 'This code has expired. Please request a new one.' })
	}

	const matches = await bcrypt.compare(code, user.email_change_code_hash)
	if (!matches) {
		throw createError({ statusCode: 400, statusMessage: 'Incorrect code. Please try again.' })
	}

	// Clear the OTP immediately — single use.
	await prisma.user.update({
		where: { id: user.id },
		data: {
			email_change_code_hash:       null,
			email_change_code_expires_at: null,
		},
	})

	// Issue a short-lived token so the next step knows this user has verified.
	const verificationToken = jwt.sign(
		{ userId: user.id, type: 'email_change_verified' },
		JWT_SECRET,
		{ expiresIn: '10m' },
	)

	return { success: true, verification_token: verificationToken }
})
