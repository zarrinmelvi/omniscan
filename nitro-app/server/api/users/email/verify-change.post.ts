import { defineEventHandler, readBody, createError } from 'h3'
import bcrypt from 'bcrypt'
import { prisma } from '../../../lib/prisma'
import { requireAuth } from '../../../utils/requireAuth'

/**
 * POST /api/users/email/verify-change
 * Body: { code: string }
 * Authenticated (consumer self-service).
 *
 * Phase 2 of the secure email-change flow:
 *   1. Validates the 6-digit OTP against the stored hash + expiry.
 *   2. Reads pending_email from the user row.
 *   3. Performs a final uniqueness check on pending_email.
 *   4. Updates user.email = pending_email (the ONLY place the email changes).
 *   5. Clears pending_email, OTP hash, and OTP expiry.
 *   6. Returns { success, email } so the frontend can update the store.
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
		// Clean up expired state.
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

	// Final uniqueness check in case another account claimed this address
	// between request-change and now.
	const taken = await prisma.user.findUnique({
		where: { email: user.pending_email },
		select: { id: true },
	})
	if (taken && taken.id !== authUser.id) {
		// Clean up — force the user to restart with a different address.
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

	// ── THE ONLY PLACE user.email IS WRITTEN ──────────────────────────────────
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
		// P2002: lost the race — another account took the address between the
		// check above and the write. Clean up and return a user-friendly error.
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
