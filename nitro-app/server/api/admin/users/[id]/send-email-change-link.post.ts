import { defineEventHandler, createError, getRouterParam } from 'h3'
import jwt from 'jsonwebtoken'
import { prisma } from '../../../../lib/prisma'
import { requireAdminAuth } from '../../../../utils/requireAdminAuth'
import { sendEmailChangeLink } from '../../../../utils/email'
import { logAuditEvent } from '../../../../lib/audit-logger'

const JWT_SECRET    = process.env.JWT_SECRET || 'your-default-jwt-secret'
const FRONTEND_URL  = process.env.FRONTEND_URL || 'https://omniscan.website'
const LINK_EXPIRY_S = 30 * 60   // 30 minutes

/**
 * POST /api/admin/users/:id/send-email-change-link
 * Admin-triggered identity-verification email for a consumer account.
 * Generates a signed JWT link pointing to FRONTEND_URL/verify-email-change.
 * When the consumer clicks it, the frontend page validates the token server-
 * side and immediately shows the "enter new email" form — no manual navigation
 * to Settings required.
 * Writes a System Log entry. No cooldown for admin sends.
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
		select: { id: true, name: true, email: true, username: true },
	})

	if (!user) {
		throw createError({ statusCode: 404, statusMessage: 'User not found.' })
	}
	if (!user.email) {
		throw createError({ statusCode: 400, statusMessage: 'This account has no email address.' })
	}

	const token = jwt.sign(
		{ userId: user.id, email: user.email, type: 'email_change_identity' },
		JWT_SECRET,
		{ expiresIn: `${LINK_EXPIRY_S}s` },
	)

	const verifyUrl = `${FRONTEND_URL}/verify-email-change?token=${encodeURIComponent(token)}`

	const result = await sendEmailChangeLink(user.email, user.name, verifyUrl)
	if (!result.success) {
		throw createError({
			statusCode: 500,
			statusMessage: 'Failed to send email-change link. Please try again.',
		})
	}

	// Mask the email for display: first char + *** + last char before @, full domain.
	const [local, domain] = user.email.split('@')
	const maskedEmail = local.length <= 2
		? `${local[0]}***@${domain}`
		: `${local[0]}***${local[local.length - 1]}@${domain}`

	const consumerHandle = user.username ? `@${user.username}` : user.name
	await logAuditEvent({
		event_type: 'UPDATE',
		entity: 'User',
		entity_id: user.id,
		triggered_by_admin_id: admin.id,
		summary: `${admin.username} sent ${consumerHandle} an email-change verification link`,
		metadata: {
			action: 'ADMIN_SEND_EMAIL_CHANGE_LINK',
			consumer_id: user.id,
			consumer_handle: consumerHandle,
			admin_username: admin.username,
			sent_to: user.email,
		},
	})

	return {
		success: true,
		message: `Email-change verification link sent to ${maskedEmail}. It expires in 30 minutes.`,
	}
})
