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
					Enter the new email address you'd like to use. We'll send a 6-digit code to it to confirm you own it.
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
						:disabled="isSending"
						@keydown.enter="submitNewEmail"
					/>
					<p v-if="formError" class="vec-field-error">{{ formError }}</p>
				</div>

				<button class="vec-btn-primary" :disabled="!newEmail.trim() || isSending" @click="submitNewEmail">
					<span v-if="isSending" class="vec-btn-spinner"></span>
					<span v-else>Send Verification Code</span>
				</button>
			</template>

			<!-- ── Sending code (brief spinner) ── -->
			<div v-else-if="step === 'sending'" class="vec-center">
				<div class="vec-spinner"></div>
				<p class="vec-hint">Sending code to {{ maskedPending || 'your new email' }}…</p>
			</div>

			<!-- ── Enter 6-digit code ── -->
			<template v-else-if="step === 'code'">
				<div class="vec-icon vec-icon--success">
					<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#008744" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
						<polyline points="20 6 9 17 4 12"/>
					</svg>
				</div>
				<h2 class="vec-heading">We sent you a code</h2>
				<p class="vec-subtext">
					Enter the 6-digit verification code sent to
					<strong>{{ maskedPending }}</strong>.
				</p>

				<div class="vec-field">
					<input
						v-model="codeInput"
						type="text"
						inputmode="numeric"
						maxlength="6"
						placeholder="Enter the verification code"
						class="vec-input vec-input--code"
						:class="{ 'vec-input--error': !!codeError }"
						@input="onCodeInput"
						@keydown.enter="verifyCode"
					/>
					<p v-if="codeError" class="vec-field-error">{{ codeError }}</p>
				</div>

				<button class="vec-btn-primary" :disabled="codeInput.length !== 6 || isVerifying" @click="verifyCode">
					<span v-if="isVerifying" class="vec-btn-spinner"></span>
					<span v-else>Verify Code</span>
				</button>

				<div class="vec-resend-row">
					<span v-if="resendTimer > 0" class="vec-resend-timer">
						Didn't receive code? Resend in {{ resendTimer }}s
					</span>
					<button v-else class="vec-resend-btn" :disabled="isResending" @click="resendCode">
						{{ isResending ? 'Sending…' : "Didn't receive code? Resend" }}
					</button>
				</div>
			</template>

			<!-- ── Done ── -->
			<div v-else-if="step === 'done'" class="vec-center">
				<div class="vec-icon vec-icon--success">
					<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#008744" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
						<polyline points="20 6 9 17 4 12"/>
					</svg>
				</div>
				<h2 class="vec-heading">Email updated!</h2>
				<p class="vec-subtext">
					Your email address has been changed to <strong>{{ newEmail }}</strong>.
					Use it next time you sign in. If you were signed in on another device, you may need to log in again.
				</p>
			</div>

		</div>
	</div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import { apiFetch, ApiError } from '@/utils/api'
import { isValidChangeEmail, EMAIL_LOCAL_MAX_LENGTH } from '@/utils/emailValidation'

type Step = 'verifying' | 'invalid' | 'form' | 'sending' | 'code' | 'done'

const route = useRoute()

const step              = ref<Step>('verifying')
const verificationToken = ref('')
const currentEmail      = ref('')
const newEmail          = ref('')
const formError         = ref('')
const codeError         = ref('')
const codeInput         = ref('')
const maskedPending     = ref('')
const isSending         = ref(false)
const isVerifying       = ref(false)
const isResending       = ref(false)
const resendTimer       = ref(0)

let resendInterval: ReturnType<typeof setInterval> | undefined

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

onUnmounted(() => stopTimer())

/** Mask the current email for display: s***2@gmail.com */
const maskedCurrent = computed(() => {
	const e = currentEmail.value
	if (!e.includes('@')) return e
	const [local, domain] = e.split('@')
	return local.length <= 2
		? `${local[0]}***@${domain}`
		: `${local[0]}***${local[local.length - 1]}@${domain}`
})

// ── Timer helpers ─────────────────────────────────────────────────────────────
function startTimer(seconds = 60): void {
	stopTimer()
	resendTimer.value = seconds
	resendInterval = setInterval(() => {
		if (resendTimer.value > 0) resendTimer.value--
		else stopTimer()
	}, 1000)
}

function stopTimer(): void {
	if (resendInterval) { clearInterval(resendInterval); resendInterval = undefined }
}

// ── OTP input helper ──────────────────────────────────────────────────────────
function onCodeInput(): void {
	codeInput.value = codeInput.value.replace(/\D/g, '').slice(0, 6)
	codeError.value = ''
	if (codeInput.value.length === 6) void verifyCode()
}

// ── Step 1: submit the new email → server emails a 6-digit code to it ────────
async function submitNewEmail(): Promise<void> {
	const email = newEmail.value.trim()
	if (!email || isSending.value) return

	if (!isValidChangeEmail(email)) {
		formError.value = (email.split('@')[0]?.length ?? 0) > EMAIL_LOCAL_MAX_LENGTH
			? 'Email is too long (local part must be 30 characters or fewer).'
			: 'Please use a valid email provider (Gmail, Outlook, Hotmail, or Yahoo).'
		return
	}
	if (email.toLowerCase() === currentEmail.value.toLowerCase()) {
		formError.value = 'New email must be different from your current email.'
		return
	}

	isSending.value = true
	formError.value = ''
	step.value = 'sending'

	try {
		const res = await apiFetch<{ success: boolean; masked_pending_email: string; cooldown_seconds: number }>(
			'/api/users/email/link-request-code',
			{ method: 'POST', body: { new_email: email, verification_token: verificationToken.value } },
		)
		maskedPending.value = res.masked_pending_email
		step.value = 'code'
		startTimer(res.cooldown_seconds ?? 60)
	} catch (err) {
		step.value = 'form'
		const data = (err as any)?.data
		if (data?.cooldown_seconds) {
			// A code was already sent to this address — go straight to entry.
			maskedPending.value = maskedPending.value || newEmail.value.replace(/^(.).*@/, '$1***@')
			step.value = 'code'
			startTimer(data.cooldown_seconds)
		} else {
			formError.value = err instanceof ApiError ? err.message : 'Failed to send code. Please try again.'
		}
	} finally {
		isSending.value = false
	}
}

// ── Step 2: verify the code → the server commits the email change ───────────
async function verifyCode(): Promise<void> {
	if (codeInput.value.length !== 6 || isVerifying.value) return
	isVerifying.value = true
	codeError.value = ''
	try {
		await apiFetch('/api/users/email/link-verify-code', {
			method: 'POST',
			body: { code: codeInput.value, verification_token: verificationToken.value },
		})
		stopTimer()
		step.value = 'done'
	} catch (err) {
		codeError.value = err instanceof ApiError ? err.message : 'Verification failed. Please try again.'
	} finally {
		isVerifying.value = false
	}
}

// ── Resend: same new email, fresh code ──────────────────────────────────────
async function resendCode(): Promise<void> {
	if (isResending.value || resendTimer.value > 0) return
	isResending.value = true
	codeError.value = ''
	codeInput.value = ''
	try {
		const res = await apiFetch<{ success: boolean; masked_pending_email: string; cooldown_seconds: number }>(
			'/api/users/email/link-request-code',
			{ method: 'POST', body: { new_email: newEmail.value.trim(), verification_token: verificationToken.value } },
		)
		maskedPending.value = res.masked_pending_email
		startTimer(res.cooldown_seconds ?? 60)
	} catch (err) {
		const data = (err as any)?.data
		if (data?.cooldown_seconds) {
			startTimer(data.cooldown_seconds)
		} else {
			codeError.value = err instanceof ApiError ? err.message : 'Failed to resend code.'
		}
	} finally {
		isResending.value = false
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
	margin: 0 auto 4px;
}
.vec-icon--success { background: #f0fdf4; border: 2px solid #bbf7d0; }
.vec-icon--error   { background: #fef2f2; border: 2px solid #fecaca; }

/* Typography */
.vec-heading {
	font-size: 1.25rem;
	font-weight: 700;
	color: #0f172a;
	margin: 0;
	text-align: center;
}
.vec-subtext {
	font-size: 0.88rem;
	color: #64748b;
	line-height: 1.65;
	margin: 0 0 4px;
	text-align: center;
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
.vec-input--code {
	text-align: center;
	font-size: 1.35rem;
	letter-spacing: 0.45em;
	font-weight: 700;
}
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

/* Resend row */
.vec-resend-row { margin-top: 18px; text-align: center; }
.vec-resend-timer { font-size: 0.82rem; color: #94a3b8; }
.vec-resend-btn {
	background: none; border: none; color: #008744; font-size: 0.82rem;
	font-weight: 600; cursor: pointer; padding: 0;
}
.vec-resend-btn:hover:not(:disabled) { text-decoration: underline; }
.vec-resend-btn:disabled { opacity: 0.5; cursor: not-allowed; }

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
