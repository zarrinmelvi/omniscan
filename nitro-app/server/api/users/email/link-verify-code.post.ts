import { defineEventHandler, readBody, createError } from 'h3'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { prisma } from '../../../lib/prisma'

const JWT_SECRET = process.env.JWT_SECRET || 'your-default-jwt-secret'

/**
 * POST /api/users/email/link-verify-code
 * Body: { code: string, verification_token: string }
 * PUBLIC — identity proven by the short-lived email_change_verified JWT
 * issued by verify-link.get.ts (the email-change link the user clicked).
 *
 * Step 2 of the link-based email-change flow:
 *   1. Validates the 6-digit OTP against the stored bcrypt hash + expiry.
 *   2. Reads pending_email from the user row.
 *   3. Final uniqueness check on pending_email.
 *   4. Commits user.email = pending_email (THE ONLY place email is written
 *      in this flow), marks email_verified, clears pending/OTP fields.
 */
export default defineEventHandler(async (event) => {
	const body = (await readBody(event).catch(() => null)) as {
		code?: unknown
		verification_token?: unknown
	} | null

	const code              = typeof body?.code              === 'string' ? body.code.trim()          : ''
	const verificationToken = typeof body?.verification_token === 'string' ? body.verification_token.trim() : ''

	if (!code || !/^\d{6}$/.test(code)) {
		throw createError({ statusCode: 400, statusMessage: 'Please enter the 6-digit code.' })
	}
	if (!verificationToken) {
		throw createError({ statusCode: 400, statusMessage: 'Verification token is required.' })
	}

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
			pending_email:                true,
			email_change_code_hash:       true,
			email_change_code_expires_at: true,
		},
	})

	if (!user) {
		throw createError({ statusCode: 404, statusMessage: 'User not found.' })
	}

	if (!user.pending_email || !user.email_change_code_hash || !user.email_change_code_expires_at) {
		throw createError({
			statusCode: 400,
			statusMessage: 'No pending email change found. Please start the flow again.',
		})
	}

	if (new Date() > user.email_change_code_expires_at) {
		await prisma.user.update({
			where: { id: user.id },
			data: {
				pending_email:                null,
				email_change_code_hash:       null,
				email_change_code_expires_at: null,
			},
		})
		throw createError({
			statusCode: 400,
			statusMessage: 'This code has expired. Please start the flow again.',
		})
	}

	const matches = await bcrypt.compare(code, user.email_change_code_hash)
	if (!matches) {
		throw createError({ statusCode: 400, statusMessage: 'Incorrect code. Please try again.' })
	}

	// Final uniqueness check in case another account claimed this address.
	const taken = await prisma.user.findUnique({
		where: { email: user.pending_email },
		select: { id: true },
	})
	if (taken && taken.id !== user.id) {
		await prisma.user.update({
			where: { id: user.id },
			data: {
				pending_email:                null,
				email_change_code_hash:       null,
				email_change_code_expires_at: null,
			},
		})
		throw createError({
			statusCode: 409,
			statusMessage: 'This email is already in use by another account.',
		})
	}

	// ── THE ONLY PLACE user.email IS WRITTEN in the link flow ────────────────
	const updatedEmail = user.pending_email
	try {
		await prisma.user.update({
			where: { id: user.id },
			data: {
				email:                        updatedEmail,
				email_verified:               true,
				pending_email:                null,
				email_change_code_hash:       null,
				email_change_code_expires_at: null,
			},
		})
	} catch (err: any) {
		if (err?.code === 'P2002') {
			await prisma.user.update({
				where: { id: user.id },
				data: {
					pending_email:                null,
					email_change_code_hash:       null,
					email_change_code_expires_at: null,
				},
			}).catch(() => {})
			throw createError({
				statusCode: 409,
				statusMessage: 'This email is already in use by another account.',
			})
		}
		throw err
	}

	return { success: true, email: updatedEmail }
})
