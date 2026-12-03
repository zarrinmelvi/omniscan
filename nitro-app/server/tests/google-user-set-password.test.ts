// Google-only (OAuth) account password flows:
//   - forgot-password sends the FIRST-TIME "set your password" email
//   - validate-reset-token reports first_time
//   - reset-password establishes the first password
//   - login then succeeds with email + password
//   - the link is single-use (fingerprint dies once the password exists)

import { describe, it, expect, vi, beforeEach } from 'vitest'
import jwt from 'jsonwebtoken'

const h = vi.hoisted(() => {
	process.env.JWT_SECRET = 'test-secret'
	return {
		user: null as any,
		body: {} as any,
		query: {} as any,
		sendCalls: [] as any[],
	}
})

vi.mock('../lib/prisma', () => {
	const user = {
		findUnique: vi.fn(async ({ where }: any) => (h.user && (!where.id || where.id === h.user.id) ? h.user : null)),
		update: vi.fn(async ({ data }: any) => {
			Object.assign(h.user, data)
			return h.user
		}),
		updateMany: vi.fn(async () => ({ count: 0 })),
	}
	h.prismaUser = user
	return { prisma: { user, $transaction: vi.fn() } }
})
vi.mock('../utils/email', () => ({
	sendPasswordResetEmail: vi.fn(async (email: string, name: string, token: string, isFirstTime = false) => {
		h.sendCalls.push({ email, name, token, isFirstTime })
		return { success: true }
	}),
}))
vi.mock('../lib/audit-logger', () => ({ logAuditEvent: vi.fn(async () => {}) }))
vi.mock('h3', async (orig) => {
	const actual: any = await orig()
	return {
		...actual,
		readBody: vi.fn(async () => h.body),
		getQuery: vi.fn(() => h.query),
	}
})

import forgotHandler from '../api/auth/forgot-password.post'
import resetHandler from '../api/auth/reset-password.post'
import validateHandler from '../api/auth/validate-reset-token.get'
import loginHandler from '../api/auth/login.post'
import { passwordFingerprint } from '../lib/password-reset'

function googleUser(): any {
	return {
		id: 5,
		name: 'Goo Gle',
		username: null,
		email: 'g@gmail.com',
		password: null, // Google-only: no local password
		oauth_provider: 'google',
		email_verified: true,
		avatar_base64: null,
		status: 'ACTIVE',
		session_token: null,
		password_reset_requested_at: null,
	}
}

beforeEach(() => {
	h.user = googleUser()
	h.body = {}
	h.query = {}
	h.sendCalls = []
	h.prismaUser.findUnique.mockClear()
	h.prismaUser.update.mockClear()
})

describe('Google-only account: forgot -> set -> login', () => {
	it('forgot-password sends the first-time "set your password" email', async () => {
		h.body = { email: 'g@gmail.com' }
		const res: any = await forgotHandler({} as any)
		expect(res.success).toBe(true)
		expect(res.message).toContain('set your password')

		expect(h.sendCalls).toHaveLength(1)
		const call = h.sendCalls[0]
		expect(call.isFirstTime).toBe(true)
		expect(call.email).toBe('g@gmail.com')

		// The token fingerprints the empty string (null password).
		const payload: any = jwt.decode(call.token)
		expect(payload.type).toBe('password_reset')
		expect(payload.pwf).toBe(passwordFingerprint(null))
	})

	it('validate-reset-token reports first_time for the Google user', async () => {
		h.body = { email: 'g@gmail.com' }
		await forgotHandler({} as any)
		const token = h.sendCalls[0].token

		h.query = { token }
		const res: any = await validateHandler({} as any)
		expect(res.valid).toBe(true)
		expect(res.first_time).toBe(true)
	})

	it('reset-password establishes the first password, then login succeeds and the link dies', async () => {
		h.body = { email: 'g@gmail.com' }
		await forgotHandler({} as any)
		const token = h.sendCalls[0].token

		// Set the first password.
		h.body = { token, password: 'NewPass1!' }
		const res: any = await resetHandler({} as any)
		expect(res.success).toBe(true)
		expect(typeof h.user.password).toBe('string')
		expect(h.user.password).not.toBeNull()

		// The page's validation now rejects the used link (fingerprint mismatch),
		// so the user cannot land on the form twice with the same token.
		h.query = { token }
		await expect(validateHandler({} as any)).rejects.toMatchObject({ statusCode: 400 })
	})

	it('the used link is rejected and login with the new password succeeds', async () => {
		h.body = { email: 'g@gmail.com' }
		await forgotHandler({} as any)
		const token = h.sendCalls[0].token

		h.body = { token, password: 'NewPass1!' }
		await resetHandler({} as any)

		// Reusing the same link fails (fingerprint no longer matches).
		h.body = { token, password: 'Other1!x' }
		await expect(resetHandler({} as any)).rejects.toMatchObject({ statusCode: 400 })

		// Standard login with the newly created password now works.
		h.body = { identifier: 'g@gmail.com', password: 'NewPass1!' }
		const login: any = await loginHandler({} as any)
		expect(typeof login.token).toBe('string')
		expect(login.user.email).toBe('g@gmail.com')

		// Wrong password is rejected.
		h.body = { identifier: 'g@gmail.com', password: 'Wrong1!x' }
		await expect(loginHandler({} as any)).rejects.toMatchObject({ statusCode: 401 })
	})

	it('a standard (password) account still gets the reset wording', async () => {
		h.user = { ...googleUser(), id: 9, email: 'p@gmail.com', password: '$2b$10$somehash', oauth_provider: null }
		h.body = { email: 'p@gmail.com' }
		const res: any = await forgotHandler({} as any)
		expect(res.message).toContain('reset link')
		expect(h.sendCalls[0].isFirstTime).toBe(false)
	})
})
