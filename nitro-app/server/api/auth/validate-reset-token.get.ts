import { defineEventHandler, getQuery, createError } from 'h3'
import jwt from 'jsonwebtoken'
import { prisma } from '../../lib/prisma'
import { passwordFingerprint } from '../../lib/password-reset'

const JWT_SECRET = process.env.JWT_SECRET || 'your-default-jwt-secret'

/**
 * GET /api/auth/validate-reset-token?token=<jwt>
 * Public. Validates a password-reset JWT without consuming it.
 * Used by ResetPasswordPage on mount so it can show an "expired" state
 * immediately rather than only on submit.
 * Returns { valid: true } or throws 400 with an explanatory message.
 */
export default defineEventHandler(async (event) => {
	const { token } = getQuery(event) as { token?: string }

	if (!token || typeof token !== 'string') {
		throw createError({ statusCode: 400, statusMessage: 'Token is required.' })
	}

	let payload: any
	try {
		payload = jwt.verify(token, JWT_SECRET)
	} catch {
		throw createError({
			statusCode: 400,
			statusMessage: 'This password reset link has expired or is invalid. Please request a new one.',
		})
	}

	if (payload.type !== 'password_reset' || !payload.userId) {
		throw createError({ statusCode: 400, statusMessage: 'Invalid reset token format.' })
	}

	// Verify the password-fingerprint so a link that was already used is also flagged,
	// and tell the frontend whether this is a first-time set (Google-only account).
	const user = await prisma.user.findUnique({
		where: { id: payload.userId },
		select: { password: true },
	})

	if (!user) {
		throw createError({ statusCode: 400, statusMessage: 'Account not found.' })
	}

	if (typeof payload.pwf !== 'string' || payload.pwf !== passwordFingerprint(user.password)) {
		throw createError({
			statusCode: 400,
			statusMessage: 'This reset link has already been used or is invalid. Please request a new one.',
		})
	}

	return { valid: true, first_time: !user.password }
})
