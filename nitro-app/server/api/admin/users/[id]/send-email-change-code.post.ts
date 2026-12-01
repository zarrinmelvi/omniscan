import { defineEventHandler, createError, getRouterParam } from 'h3'
import bcrypt from 'bcrypt'
import { prisma } from '../../../../lib/prisma'
import { requireAdminAuth } from '../../../../utils/requireAdminAuth'
import { sendEmailChangeCode } from '../../../../utils/email'
import { logAuditEvent } from '../../../../lib/audit-logger'

const CODE_EXPIRY_MS = 10 * 60 * 1000  // 10 minutes
const SALT_ROUNDS    = 10

function generateOtp(): string {
	return String(Math.floor(100_000 + Math.random() * 900_000))
}

/**
 * POST /api/admin/users/:id/send-email-change-code
 * Admin-triggered email-change OTP for a consumer account.
 * Generates a 6-digit OTP, stores its bcrypt hash + expiry on the user row,
 * and sends it to the consumer's current email via the branded code email.
 * The consumer then completes the flow in-app: verify code → enter new email.
 * Writes a System Log entry. Does NOT enforce a cooldown for admin sends.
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

	const code    = generateOtp()
	const hash    = await bcrypt.hash(code, SALT_ROUNDS)
	const expires = new Date(Date.now() + CODE_EXPIRY_MS)

	await prisma.user.update({
		where: { id: user.id },
		data: {
			email_change_code_hash:       hash,
			email_change_code_expires_at: expires,
		},
	})

	const result = await sendEmailChangeCode(user.email, user.name, code)
	if (!result.success) {
		// Roll back the stored hash so the consumer can try again.
		await prisma.user.update({
			where: { id: user.id },
			data: { email_change_code_hash: null, email_change_code_expires_at: null },
		})
		throw createError({
			statusCode: 500,
			statusMessage: 'Failed to send email-change code. Please try again.',
		})
	}

	const consumerHandle = user.username ? `@${user.username}` : user.name
	await logAuditEvent({
		event_type: 'UPDATE',
		entity: 'User',
		entity_id: user.id,
		triggered_by_admin_id: admin.id,
		summary: `${admin.username} sent ${consumerHandle} an email-change verification code`,
		metadata: {
			action: 'ADMIN_SEND_EMAIL_CHANGE_CODE',
			consumer_id: user.id,
			consumer_handle: consumerHandle,
			admin_username: admin.username,
			sent_to: user.email,
		},
	})

	return {
		success: true,
		message: `Email-change code sent to ${user.email}. The consumer has 10 minutes to verify.`,
	}
})
