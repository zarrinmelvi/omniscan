import { defineEventHandler, createError, getRouterParam } from 'h3'
import { prisma } from '../../../../lib/prisma'
import { requireAdminAuth } from '../../../../utils/requireAdminAuth'

/**
 * POST /api/admin/users/:id/log-email-view
 * Writes an audit log entry when an admin reveals a consumer's email address.
 * Returns { success: true } on success; throws on failure so the frontend
 * knows the reveal was not logged.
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
		select: { id: true, name: true, username: true },
	})

	if (!user) {
		throw createError({ statusCode: 404, statusMessage: 'User not found.' })
	}

	const now = new Date()
	const consumerHandle = user.username ? `@${user.username}` : user.name
	const summary = `${admin.username} viewed ${consumerHandle}'s email`

	try {
		await prisma.auditEvent.create({
			data: {
				event_type: 'UPDATE',
				entity: 'User',
				entity_id: userId,
				triggered_by_admin_id: admin.id,
				summary,
				metadata: {
					action: 'VIEW_EMAIL',
					consumer_id: userId,
					consumer_handle: consumerHandle,
					admin_username: admin.username,
					viewed_at: now.toISOString(),
				},
			},
		})
	} catch (err) {
		console.error('[log-email-view] Failed to write audit event:', err)
		throw createError({
			statusCode: 500,
			statusMessage: 'Failed to record email view in System Logs.',
		})
	}

	return { success: true }
})
