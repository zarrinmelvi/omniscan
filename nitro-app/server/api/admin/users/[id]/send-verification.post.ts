import { defineEventHandler, createError, getRouterParam } from 'h3'
import { prisma } from '../../../../lib/prisma'
import { requireAdminAuth } from '../../../../utils/requireAdminAuth'
import { sendVerificationEmail } from '../../../../utils/email'
import { createVerificationToken, readPendingUsername } from '../../../../lib/verification-token'
import { logAuditEvent } from '../../../../lib/audit-logger'

/**
 * POST /api/admin/users/:id/send-verification
 * Admin-triggered verification email for a consumer account.
 * Generates a fresh 24-hour token (same scheme as the self-service resend flow),
 * sends the email, and writes a System Log entry.
 * Does NOT enforce the 60-second consumer cooldown — an admin may send at any time.
 * Returns 400 if the account is already verified.
 */
export default defineEventHandler(async (event) => {
	const admin = requireAdminAuth(event)

	const rawId = getRouterParam(event, 'id')
	const userId = rawId ? parseInt(rawId, 10) : NaN
	if (!userId || isNaN(userId)) {
		throw createError({ statusCode: 400, statusMessage: 'Invalid user id.' })
	}

	const user = await prisma.user.findFirst({
		where: { id: userId, deleted_at: null },
		select: {
			id: true,
			name: true,
			email: true,
			username: true,
			email_verified: true,
			verification_token: true,
		},
	})

	if (!user) {
		throw createError({ statusCode: 404, statusMessage: 'User not found.' })
	}
	if (!user.email) {
		throw createError({ statusCode: 400, statusMessage: 'This account has no email address.' })
	}
	if (user.email_verified) {
		throw createError({ statusCode: 400, statusMessage: 'This account is already verified.' })
	}

	// Generate a fresh token preserving any pending username embedded in the old one.
	const token = createVerificationToken(readPendingUsername(user.verification_token))
	const tokenExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000)

	await prisma.user.update({
		where: { id: user.id },
		data: {
			verification_token: token,
			verification_token_expires_at: tokenExpiry,
			last_verification_sent_at: new Date(),
		},
	})

	const result = await sendVerificationEmail(user.email, user.name, token)
	if (!result.success) {
		throw createError({
			statusCode: 500,
			statusMessage: 'Failed to send verification email. Please try again.',
		})
	}

	const consumerHandle = user.username ? `@${user.username}` : user.name
	await logAuditEvent({
		event_type: 'UPDATE',
		entity: 'User',
		entity_id: user.id,
		triggered_by_admin_id: admin.id,
		summary: `${admin.username} resent a verification email to ${consumerHandle}`,
		metadata: {
			action: 'ADMIN_SEND_VERIFICATION',
			consumer_id: user.id,
			consumer_handle: consumerHandle,
			admin_username: admin.username,
			sent_to: user.email,
		},
	})

	return {
		success: true,
		message: `Verification email sent to ${user.email}.`,
	}
})
