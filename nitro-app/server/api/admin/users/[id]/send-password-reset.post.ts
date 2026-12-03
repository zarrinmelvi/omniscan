import { defineEventHandler, createError, getRouterParam } from 'h3'
import jwt from 'jsonwebtoken'
import { prisma } from '../../../../lib/prisma'
import { requireAdminAuth } from '../../../../utils/requireAdminAuth'
import { sendPasswordResetEmail } from '../../../../utils/email'
import { passwordFingerprint } from '../../../../lib/password-reset'
import { logAuditEvent } from '../../../../lib/audit-logger'

const JWT_SECRET = process.env.JWT_SECRET || 'your-default-jwt-secret'

/**
 * POST /api/admin/users/:id/send-password-reset
 * Admin-triggered password reset email for a consumer account.
 * Generates a 30-minute JWT reset token (same shape as the self-service flow),
 * sends the email, writes a System Log entry, and updates password_reset_requested_at.
 * Does NOT enforce the consumer-facing cooldown — an admin may send at any time.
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
		select: { id: true, name: true, email: true, username: true, password: true },
	})

	if (!user) {
		throw createError({ statusCode: 404, statusMessage: 'User not found.' })
	}
	if (!user.email) {
		throw createError({ statusCode: 400, statusMessage: 'This account has no email address.' })
	}

	// Build the same JWT shape the self-service forgot-password flow uses so the
	// existing /reset-password frontend route handles it without changes.
	const resetToken = jwt.sign(
		{
			userId: user.id,
			email: user.email,
			type: 'password_reset',
			pwf: passwordFingerprint(user.password),
		},
		JWT_SECRET,
		{ expiresIn: '30m' },
	)

	// isFirstTime: Google-only accounts (password null) get the "Set your
	// password" wording instead of "Reset".
	const result = await sendPasswordResetEmail(user.email, user.name, resetToken, !user.password)
	if (!result.success) {
		throw createError({
			statusCode: 500,
			statusMessage: 'Failed to send password reset email. Please try again.',
		})
	}

	// Record the cooldown timestamp so the token can only be used once per window.
	await prisma.user.update({
		where: { id: user.id },
		data: { password_reset_requested_at: new Date() },
	})

	const consumerHandle = user.username ? `@${user.username}` : user.name

	// Mask the email for display: first char + *** + last char before @, full domain.
	const [local, domain] = user.email.split('@')
	const maskedEmail = local.length <= 2
		? `${local[0]}***@${domain}`
		: `${local[0]}***${local[local.length - 1]}@${domain}`
	await logAuditEvent({
		event_type: 'UPDATE',
		entity: 'User',
		entity_id: user.id,
		triggered_by_admin_id: admin.id,
		summary: `${admin.username} sent ${consumerHandle} a password reset link`,
		metadata: {
			action: 'ADMIN_SEND_PASSWORD_RESET',
			consumer_id: user.id,
			consumer_handle: consumerHandle,
			admin_username: admin.username,
			sent_to: user.email,
		},
	})

	return {
		success: true,
		message: `Password reset email sent to ${maskedEmail}.`,
	}
})
