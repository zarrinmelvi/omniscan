import { defineEventHandler, createError } from 'h3'
import jwt from 'jsonwebtoken'
import { prisma } from '../../../lib/prisma'
import { requireAuth } from '../../../utils/requireAuth'
import { sendEmailChangeLink } from '../../../utils/email'

const JWT_SECRET     = process.env.JWT_SECRET || 'your-default-jwt-secret'
const FRONTEND_URL   = process.env.FRONTEND_URL || 'https://omniscan.website'
const COOLDOWN_MS    = 60 * 1000   // 60-second resend cooldown
const LINK_EXPIRY_S  = 30 * 60     // 30 minutes

/**
 * POST /api/users/email/send-link
 * Authenticated (consumer). Generates a signed JWT, embeds it in a clickable
 * link, and emails it to the user's current address.
 * The link points to FRONTEND_URL/verify-email-change?token=<jwt>.
 * When the user clicks it, the frontend calls GET /api/users/email/verify-link
 * which validates the JWT and returns a short-lived verification_token for the
 * PUT /api/users/email step.
 * Enforces a 60-second resend cooldown via email_change_code_expires_at.
 */
export default defineEventHandler(async (event) => {
	const authUser = requireAuth(event)

	const user = await prisma.user.findUnique({
		where: { id: authUser.id },
		select: {
			id: true,
			name: true,
			email: true,
			email_change_code_expires_at: true,
		},
	})

	if (!user) {
		throw createError({ statusCode: 404, statusMessage: 'User not found.' })
	}

	// 60-second cooldown — reuse the same expiry field (the link JWT is
	// self-contained so we just need something to gate spam).
	if (user.email_change_code_expires_at) {
		const issuedAt = user.email_change_code_expires_at.getTime() - (LINK_EXPIRY_S * 1000)
		const elapsed  = Date.now() - issuedAt
		if (elapsed < COOLDOWN_MS) {
			const remaining = Math.ceil((COOLDOWN_MS - elapsed) / 1000)
			throw createError({
				statusCode: 429,
				statusMessage: `Please wait ${remaining} second${remaining === 1 ? '' : 's'} before requesting another link.`,
				data: { cooldown_seconds: remaining },
			})
		}
	}

	// Store a sentinel expiry so the cooldown check above works on resend.
	await prisma.user.update({
		where: { id: user.id },
		data: { email_change_code_expires_at: new Date(Date.now() + LINK_EXPIRY_S * 1000) },
	})

	const token = jwt.sign(
		{ userId: user.id, email: user.email, type: 'email_change_identity' },
		JWT_SECRET,
		{ expiresIn: `${LINK_EXPIRY_S}s` },
	)

	const verifyUrl = `${FRONTEND_URL}/verify-email-change?token=${encodeURIComponent(token)}`

	const result = await sendEmailChangeLink(user.email, user.name, verifyUrl)
	if (!result.success) {
		// Roll back the sentinel so they can retry immediately.
		await prisma.user.update({
			where: { id: user.id },
			data: { email_change_code_expires_at: null },
		})
		throw createError({
			statusCode: 500,
			statusMessage: 'Failed to send verification link. Please try again.',
		})
	}

	// Mask the email for display: first char + *** + last char before @, full domain.
	const [local, domain] = user.email.split('@')
	const masked = local.length <= 2
		? `${local[0]}***@${domain}`
		: `${local[0]}***${local[local.length - 1]}@${domain}`

	return { success: true, masked_email: masked, cooldown_seconds: 60 }
})
