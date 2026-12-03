import { defineEventHandler, createError } from 'h3'
import { prisma } from '../../lib/prisma'
import { requireAuth } from '../../utils/requireAuth'
import { logAuditEvent } from '../../lib/audit-logger'

/**
 * POST /api/users/disconnect-google
 * Authenticated (consumer).
 * Removes the Google OAuth link from the user's account so they can only sign
 * in with email + password from that point on.
 *
 * Guards:
 *  - Account must actually be linked to Google.
 *  - User must already have a local password — otherwise they would be locked
 *    out with no way to sign back in.
 */
export default defineEventHandler(async (event) => {
	const authUser = requireAuth(event)

	const user = await prisma.user.findUnique({
		where: { id: authUser.id },
		select: { id: true, email: true, oauth_provider: true, password: true },
	})

	if (!user) {
		throw createError({ statusCode: 404, statusMessage: 'User not found.' })
	}

	if (user.oauth_provider !== 'google') {
		throw createError({
			statusCode: 400,
			statusMessage: 'Your account is not connected to Google.',
		})
	}

	if (!user.password) {
		throw createError({
			statusCode: 400,
			statusMessage: 'You must set a password before disconnecting your Google account.',
		})
	}

	await prisma.user.update({
		where: { id: user.id },
		data: {
			oauth_provider:    null,
			oauth_provider_id: null,
		},
	})

	await logAuditEvent({
		event_type: 'UPDATE',
		entity:     'User',
		entity_id:  user.id,
		triggered_by_user_id: user.id,
		summary:    `User ${user.email} disconnected their Google account`,
	})

	return { success: true }
})
