import { defineStore } from 'pinia'
import { apiFetch, ApiError } from '@/utils/api'

const TOKEN_KEY = 'omniscan_token'
const ADMIN_TOKEN_KEY = 'omniscan_admin_token'
const ADMIN_KEY = 'omniscan_admin'

export interface AuthUser {
	id: number
	name: string
	email: string
	first_name?: string | null
	last_name?: string | null
	username?: string | null
	avatar_base64?: string | null
	oauth_provider?: string | null
	has_password?: boolean
}

interface LoginResponse {
	token: string
	user: AuthUser
	message: string
}

interface RegisterResponse {
	requiresVerification: boolean
	email: string
	message: string
}

interface MeResponse {
	user: AuthUser
}

interface AuthState {
	user: AuthUser | null
	token: string | null
	pendingGoogleData: {
		email: string
		firstName: string
		lastName: string
		googleId: string
		username: string
		pendingToken: string
	} | null
}

export const useAuthStore = defineStore('auth', {
	state: (): AuthState => ({
		user: null,
		token: null,
		pendingGoogleData: null,
	}),

	getters: {
		isAuthenticated: (state): boolean => !!state.token && !!state.user,
	},

	actions: {
		async login(email: string, password: string): Promise<LoginResponse> {
			// Bug 1a fix — cross-tab: directly remove admin tokens from sessionStorage
			// before proceeding. sessionStorage is tab-scoped so this clears the
			// current tab's admin session only (correct behavior — other tabs have
			// independent sessionStorage). This is synchronous so it completes before
			// the network call, avoiding any race with concurrent navigations.
			sessionStorage.removeItem(ADMIN_TOKEN_KEY)
			sessionStorage.removeItem(ADMIN_KEY)

			// Also reset the current tab's admin Pinia instance (same-tab isolation).
			// Dynamic import avoids the circular dependency at module load time.
			const { useAdminAuthStore } = await import('@/stores/adminAuthStore')
			const adminAuthStore = useAdminAuthStore()
			adminAuthStore.admin = null
			adminAuthStore.token = null

			const response = await apiFetch<LoginResponse>('/api/auth/login', {
				method: 'POST',
				// `email` parameter now carries either a username or an email address
				body: { identifier: email, password },
				skipAuth: true,
			})

			localStorage.setItem(TOKEN_KEY, response.token)
			this.token = response.token
			this.user = response.user

			return response
		},

		async register(firstName: string, lastName: string, username: string, email: string, password: string, gender: string, birthday: string): Promise<RegisterResponse> {
			const response = await apiFetch<RegisterResponse>('/api/auth/register', {
				method: 'POST',
				body: { first_name: firstName, last_name: lastName, username, email, password, gender, birthday },
				skipAuth: true,
			})
			return response
		},

		setPendingGoogleData(data: { email: string; firstName: string; lastName: string; googleId: string; username: string; pendingToken: string }): void {
			this.pendingGoogleData = data
		},

		clearPendingGoogleData(): void {
			this.pendingGoogleData = null
		},

		async createGoogleAccount(username: string, gender: string, birthday: string): Promise<{ token: string; user: AuthUser }> {
			const pending = this.pendingGoogleData
			if (!pending) {
				throw new Error('No pending Google data')
			}

			const response = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/google/register', {
				method: 'POST',
				body: {
					email: pending.email,
					firstName: pending.firstName,
					lastName: pending.lastName,
					googleId: pending.googleId,
					pending_token: pending.pendingToken,
					username,
					gender,
					birthday,
				},
				skipAuth: true,
			})

			// skipCheck=true: skip checkAuth on native — the fetch can fail
			// and wipe the token before the user reaches step 2 of registration.
			await this.loginWithOAuthToken(response.token, true)

			// Immediately populate authStore.user from the registration response so
			// ProfilePage and other consumers see the name/email without waiting for
			// the next checkAuth() call. The router guard will refresh it on navigation.
			this.user = response.user

			this.clearPendingGoogleData()
			return response
		},

		async loginWithOAuthToken(token: string, skipCheck = false): Promise<void> {
			// Clear any admin session (cross-session isolation, same as password login)
			sessionStorage.removeItem('omniscan_admin_token')
			sessionStorage.removeItem('omniscan_admin')
			const { useAdminAuthStore } = await import('@/stores/adminAuthStore')
			const adminAuthStore = useAdminAuthStore()
			adminAuthStore.admin = null
			adminAuthStore.token = null

			localStorage.setItem('omniscan_token', token)
			this.token = token

			// skipCheck=true on native: skip the /api/auth/me call here because
			// on Android the WebView fetch can fail and checkAuth clears the token.
			// The router guard will call checkAuth() on the next navigation instead,
			// by which point the native HTTP layer is fully ready.
			if (!skipCheck) {
				await this.checkAuth()
			}
		},

		logout(): void {
			this.user = null
			this.token = null
			localStorage.removeItem(TOKEN_KEY)
		},

		async checkAuth(): Promise<void> {
			// Cross-tab session isolation guard: if an admin session is active in
			// sessionStorage, no consumer session may coexist. Force consumer logout.
			// This fires on every navigation via the router beforeEach guard, so
			// Tab A will detect that Tab B logged in as admin on the next navigation
			// or page refresh — the consumer session is invalidated immediately.
			const adminTokenPresent = !!sessionStorage.getItem(ADMIN_TOKEN_KEY)
			if (adminTokenPresent) {
				this.user = null
				this.token = null
				localStorage.removeItem(TOKEN_KEY)
				return
			}

			const storedToken = localStorage.getItem(TOKEN_KEY)

			if (!storedToken) {
				this.user = null
				this.token = null
				return
			}

			this.token = storedToken

			try {
				const response = await apiFetch<MeResponse>('/api/auth/me', { method: 'GET' })
				this.user = response.user
			} catch (err) {
				if (err instanceof ApiError && err.status !== 401) {
					console.error('checkAuth failed:', err.message)
				}
				this.user = null
				this.token = null
				localStorage.removeItem(TOKEN_KEY)
			}
		},
	},
})
