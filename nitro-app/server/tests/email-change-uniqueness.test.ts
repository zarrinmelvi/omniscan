// Uniqueness guards in the email-change pipeline.
// Tests the pre-write check and the P2002 fallback for every endpoint that
// writes user.email.

import { describe, it, expect, vi, beforeEach } from 'vitest'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'

const h = vi.hoisted(() => {
	process.env.JWT_SECRET = 'test-secret'
	return {
		user: null as any,
		body: {} as any,
		update: null as any,
		findUniqueResult: null as any, // controls the "is taken?" lookup
	}
})

// ── Token helper (uses the same string literal set in hoisted) ───────────────
const JWT_SECRET = 'test-secret'

vi.mock('../utils/email', () => ({
	sendEmailChangeCode: vi.fn(async () => ({ success: true })),
}))

vi.mock('../lib/prisma', () => {	const user = {
		findUnique: vi.fn(async ({ where }: any) => {
			// Return the acting user when looked up by id, the collision
			// target when looked up by email.
			if (where?.id !== undefined) return h.user
			return h.findUniqueResult
		}),
		update: vi.fn(async ({ data }: any) => {
			Object.assign(h.user, data)
			return h.user
		}),
	}
	h.update = user.update
	return { prisma: { user } }
})
vi.mock('../utils/requireAuth', () => ({
	requireAuth: vi.fn(() => ({ id: h.user?.id ?? 1 })),
}))
vi.mock('h3', async (orig) => {
	const actual: any = await orig()
	return {
		...actual,
		readBody: vi.fn(async () => h.body),
		getQuery: vi.fn(() => ({ token: '' })),
	}
})

import verifyChangeHandler  from '../api/users/email/verify-change.post'
import linkVerifyCodeHandler from '../api/users/email/link-verify-code.post'
import requestChangeHandler  from '../api/users/email/request-change.post'

// ── Helpers ──────────────────────────────────────────────────────────────────
async function makeUser(overrides: Record<string, unknown> = {}) {
	const hash = await bcrypt.hash('123456', 4) // fast rounds for tests
	return {
		id: 1,
		name: 'Alice',
		email: 'alice@gmail.com',
		pending_email: 'new@gmail.com',
		email_change_code_hash: hash,
		email_change_code_expires_at: new Date(Date.now() + 10 * 60 * 1000),
		...overrides,
	}
}

function verificationToken(userId: number): string {
	return jwt.sign({ userId, type: 'email_change_verified' }, JWT_SECRET, { expiresIn: '10m' })
}

beforeEach(async () => {
	h.user = await makeUser()
	h.findUniqueResult = null // no collision by default
	h.update.mockClear()
})

// ─────────────────────────────────────────────────────────────────────────────
describe('verify-change.post (in-app modal flow)', () => {
	it('succeeds when the pending email is unique', async () => {
		h.body = { code: '123456' }
		const res: any = await verifyChangeHandler({} as any)
		expect(res.success).toBe(true)
		expect(res.email).toBe('new@gmail.com')
		expect(h.user.email).toBe('new@gmail.com')
	})

	it('returns 409 with the standard message when taken (pre-write check)', async () => {
		h.findUniqueResult = { id: 99 } // different user owns the email
		h.body = { code: '123456' }
		await expect(verifyChangeHandler({} as any)).rejects.toMatchObject({
			statusCode: 409,
			statusMessage: 'This email is already in use by another account.',
		})
		// Pending state must be cleared so the user can retry with a different address.
		expect(h.update).toHaveBeenCalledWith(
			expect.objectContaining({
				data: expect.objectContaining({ pending_email: null }),
			}),
		)
	})

	it('returns 409 with the standard message when P2002 fires at write time', async () => {
		h.body = { code: '123456' }
		// Simulate the unique constraint being violated at the DB level.
		h.update.mockRejectedValueOnce(Object.assign(new Error('Unique constraint'), { code: 'P2002' }))
		await expect(verifyChangeHandler({} as any)).rejects.toMatchObject({
			statusCode: 409,
			statusMessage: 'This email is already in use by another account.',
		})
	})
})

// ─────────────────────────────────────────────────────────────────────────────
describe('link-verify-code.post (email-change link flow)', () => {
	it('succeeds when the pending email is unique', async () => {
		const token = verificationToken(h.user.id)
		h.body = { code: '123456', verification_token: token }
		const res: any = await linkVerifyCodeHandler({} as any)
		expect(res.success).toBe(true)
		expect(res.email).toBe('new@gmail.com')
	})

	it('returns 409 with the standard message when taken (pre-write check)', async () => {
		h.findUniqueResult = { id: 99 }
		const token = verificationToken(h.user.id)
		h.body = { code: '123456', verification_token: token }
		await expect(linkVerifyCodeHandler({} as any)).rejects.toMatchObject({
			statusCode: 409,
			statusMessage: 'This email is already in use by another account.',
		})
		expect(h.update).toHaveBeenCalledWith(
			expect.objectContaining({
				data: expect.objectContaining({ pending_email: null }),
			}),
		)
	})

	it('returns 409 with the standard message when P2002 fires at write time', async () => {
		const token = verificationToken(h.user.id)
		h.body = { code: '123456', verification_token: token }
		h.update.mockRejectedValueOnce(Object.assign(new Error('Unique constraint'), { code: 'P2002' }))
		await expect(linkVerifyCodeHandler({} as any)).rejects.toMatchObject({
			statusCode: 409,
			statusMessage: 'This email is already in use by another account.',
		})
	})
})

// ─────────────────────────────────────────────────────────────────────────────
describe('request-change.post (phase 1 — before code is sent)', () => {
	it('returns 409 with the standard message when the target email is taken', async () => {
		h.findUniqueResult = { id: 99 } // somebody else owns 'new@gmail.com'
		h.user.email = 'alice@gmail.com'
		h.user.email_change_code_expires_at = null
		h.body = { new_email: 'new@gmail.com' }
		await expect(requestChangeHandler({} as any)).rejects.toMatchObject({
			statusCode: 409,
			statusMessage: 'This email is already in use by another account.',
		})
	})

	it('allows the user to request their own current email target (same id)', async () => {
		// If findUnique returns the SAME user (id 1), the guard should not fire.
		// In practice this is blocked by the same-email check, but we verify the
		// ownership guard fires correctly.
		h.findUniqueResult = { id: 1 } // same user
		h.user.email = 'different@gmail.com'
		h.user.email_change_code_expires_at = null
		h.body = { new_email: 'new@gmail.com' }
		// Should not throw 409; it will fall through to the email-send mock.
		// We can't easily mock sendEmailChangeCode here, so just confirm no 409.
		try {
			await requestChangeHandler({} as any)
		} catch (err: any) {
			expect(err?.statusCode).not.toBe(409)
		}
	})
})
