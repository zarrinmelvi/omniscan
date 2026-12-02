<template>
	<div class="vec-page">
		<div class="vec-card">
			<!-- OmniScan brand mark -->
			<div class="vec-brand">OmniScan</div>

			<!-- ── Verifying (token check in progress) ── -->
			<div v-if="step === 'verifying'" class="vec-center">
				<div class="vec-spinner"></div>
				<p class="vec-hint">Verifying your identity…</p>
			</div>

			<!-- ── Invalid / expired link ── -->
			<div v-else-if="step === 'invalid'" class="vec-center">
				<div class="vec-icon vec-icon--error">
					<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
						<circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>
					</svg>
				</div>
				<h2 class="vec-heading">Link expired or invalid</h2>
				<p class="vec-subtext">This link has expired or has already been used. Please request a new one from your Settings or ask the admin to resend.</p>
				<a class="vec-btn-primary" href="/tabs/settings">Go to Settings</a>
			</div>

			<!-- ── Enter new email ── -->
			<template v-else-if="step === 'form'">
				<div class="vec-icon vec-icon--success">
					<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#008744" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
						<polyline points="20 6 9 17 4 12"/>
					</svg>
				</div>
				<h2 class="vec-heading">Identity verified</h2>
				<p class="vec-subtext">
					Your current email <strong>{{ maskedCurrent }}</strong> has been verified.<br/>
					Enter the new email address you'd like to use.
				</p>

				<div class="vec-field">
					<label class="vec-label">New Email Address</label>
					<input
						v-model="newEmail"
						type="email"
						inputmode="email"
						maxlength="50"
						placeholder="you@example.com"
						class="vec-input"
						:class="{ 'vec-input--error': !!formError }"
						:disabled="isSaving"
						@keydown.enter="submit"
					/>
					<p v-if="formError" class="vec-field-error">{{ formError }}</p>
				</div>

				<button class="vec-btn-primary" :disabled="!newEmail.trim() || isSaving" @click="submit">
					<span v-if="isSaving" class="vec-btn-spinner"></span>
					<span v-else>Save New Email</span>
				</button>
			</template>

			<!-- ── Done ── -->
			<div v-else-if="step === 'done'" class="vec-center">
				<div class="vec-icon vec-icon--success">
					<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#008744" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
						<polyline points="20 6 9 17 4 12"/>
					</svg>
				</div>
				<h2 class="vec-heading">Email updated!</h2>
				<p class="vec-subtext">Your email address has been changed to <strong>{{ newEmail }}</strong>. You may need to log in again.</p>
				<a class="vec-btn-primary" href="/tabs/settings">Back to Settings</a>
			</div>

		</div>
	</div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useRoute } from 'vue-router'
import { apiFetch, ApiError } from '@/utils/api'

type Step = 'verifying' | 'invalid' | 'form' | 'done'

const route = useRoute()

const step              = ref<Step>('verifying')
const verificationToken = ref('')
const currentEmail      = ref('')
const newEmail          = ref('')
const formError         = ref('')
const isSaving          = ref(false)

/** Mask the current email for display: s***2@gmail.com */
const maskedCurrent = computed(() => {
	const e = currentEmail.value
	if (!e.includes('@')) return e
	const [local, domain] = e.split('@')
	return local.length <= 2
		? `${local[0]}***@${domain}`
		: `${local[0]}***${local[local.length - 1]}@${domain}`
})

onMounted(async () => {
	const token = route.query.token as string | undefined
	if (!token) {
		step.value = 'invalid'
		return
	}

	try {
		const res = await apiFetch<{ success: boolean; verification_token: string; user_email: string }>(
			`/api/users/email/verify-link?token=${encodeURIComponent(token)}`,
			{ method: 'GET' },
		)
		verificationToken.value = res.verification_token
		currentEmail.value      = res.user_email
		step.value              = 'form'
	} catch {
		step.value = 'invalid'
	}
})

// Broad email format regex — matches any valid-looking email regardless of domain.
// Same pattern used on the registration page, without the domain allowlist.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

async function submit(): Promise<void> {
	const email = newEmail.value.trim()
	if (!email || isSaving.value) return

	if (!EMAIL_RE.test(email)) {
		formError.value = 'Please enter a valid email address.'
		return
	}
	if (email.toLowerCase() === currentEmail.value.toLowerCase()) {
		formError.value = 'New email must be different from your current email.'
		return
	}

	isSaving.value  = true
	formError.value = ''

	try {
		await apiFetch('/api/users/email', {
			method: 'PUT',
			body: { new_email: email, verification_token: verificationToken.value },
		})
		step.value = 'done'
	} catch (err) {
		formError.value = err instanceof ApiError ? err.message : 'Failed to update email. Please try again.'
	} finally {
		isSaving.value = false
	}
}
</script>

<style scoped>
.vec-page {
	min-height: 100vh;
	display: flex;
	align-items: center;
	justify-content: center;
	background: #f1f5f9;
	padding: 24px;
	font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

.vec-card {
	background: #fff;
	border-radius: 20px;
	box-shadow: 0 8px 40px rgba(0, 0, 0, 0.10);
	padding: 40px 36px;
	width: 100%;
	max-width: 440px;
}

.vec-brand {
	font-size: 1.1rem;
	font-weight: 800;
	color: #008744;
	margin-bottom: 28px;
	text-align: center;
	letter-spacing: -0.01em;
}

/* Centred layout for spinner / error / done */
.vec-center {
	display: flex;
	flex-direction: column;
	align-items: center;
	text-align: center;
	gap: 14px;
}

/* Icons */
.vec-icon {
	width: 56px;
	height: 56px;
	border-radius: 50%;
	display: flex;
	align-items: center;
	justify-content: center;
}
.vec-icon--success { background: #f0fdf4; border: 2px solid #bbf7d0; }
.vec-icon--error   { background: #fef2f2; border: 2px solid #fecaca; }

/* Typography */
.vec-heading {
	font-size: 1.25rem;
	font-weight: 700;
	color: #0f172a;
	margin: 0;
}
.vec-subtext {
	font-size: 0.88rem;
	color: #64748b;
	line-height: 1.65;
	margin: 0;
}

/* Form */
.vec-field { margin: 20px 0 16px; }
.vec-label {
	display: block;
	font-size: 0.82rem;
	font-weight: 600;
	color: #374151;
	margin-bottom: 6px;
}
.vec-input {
	width: 100%;
	box-sizing: border-box;
	padding: 13px 14px;
	border-radius: 10px;
	border: 1.5px solid #e2e8f0;
	font-size: 0.95rem;
	color: #0f172a;
	outline: none;
	transition: border-color 0.15s;
	font-family: inherit;
	background: #fff;
}
.vec-input:focus { border-color: #008744; }
.vec-input--error { border-color: #dc2626; }
.vec-input:disabled { opacity: 0.6; cursor: not-allowed; }
.vec-field-error { font-size: 0.8rem; color: #dc2626; margin: 6px 0 0; }

/* Primary button / link */
.vec-btn-primary {
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 8px;
	width: 100%;
	padding: 13px;
	border-radius: 12px;
	border: none;
	background: #008744;
	color: #fff;
	font-size: 0.95rem;
	font-weight: 700;
	cursor: pointer;
	transition: background 0.15s;
	text-decoration: none;
	box-sizing: border-box;
	margin-top: 4px;
}
.vec-btn-primary:hover { background: #006d36; }
.vec-btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }

/* Spinner */
@keyframes vec-spin { to { transform: rotate(360deg); } }
.vec-spinner {
	width: 32px;
	height: 32px;
	border-radius: 50%;
	border: 3px solid #e2e8f0;
	border-top-color: #008744;
	animation: vec-spin 0.7s linear infinite;
}
.vec-btn-spinner {
	display: inline-block;
	width: 16px;
	height: 16px;
	border-radius: 50%;
	border: 2px solid rgba(255,255,255,0.4);
	border-top-color: #fff;
	animation: vec-spin 0.7s linear infinite;
}
.vec-hint { font-size: 0.85rem; color: #94a3b8; margin: 0; }

/* Dark mode */
html.ion-palette-dark .vec-page,
body.dark .vec-page { background: #0f172a; }
html.ion-palette-dark .vec-card,
body.dark .vec-card { background: #1e293b; box-shadow: 0 8px 40px rgba(0,0,0,0.4); }
html.ion-palette-dark .vec-heading,
body.dark .vec-heading { color: #f1f5f9; }
html.ion-palette-dark .vec-subtext,
body.dark .vec-subtext { color: #94a3b8; }
html.ion-palette-dark .vec-label,
body.dark .vec-label { color: #94a3b8; }
html.ion-palette-dark .vec-input,
body.dark .vec-input { background: #0f172a; border-color: #334155; color: #f1f5f9; }
</style>
