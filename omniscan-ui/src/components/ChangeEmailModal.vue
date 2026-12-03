<template>
	<Teleport to="body">
		<div v-if="isOpen" class="ce-backdrop" @click.self="requestClose">
			<div class="ce-panel" role="dialog" aria-modal="true">
				<div class="ce-wrap">

				<!-- Header row -->
				<div class="ce-header">
					<button class="ce-close-btn" aria-label="Close" @click="requestClose">
						<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
							<line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
						</svg>
					</button>
				</div>

				<!-- ── STEP 1: new-email — user enters desired new address ── -->
				<template v-if="step === 'new-email'">
					<h2 class="ce-heading">Change Email</h2>
					<p class="ce-subtext">Enter the new email address you'd like to use. We'll send a verification code to confirm you own it.</p>

					<div class="ce-field">
						<input
							ref="newEmailInputEl"
							v-model="newEmailInput"
							type="email"
							inputmode="email"
							maxlength="50"
							placeholder="New email address"
							class="ce-input"
							:class="{ 'ce-input--error': !!requestError }"
							:disabled="isRequesting"
							@keydown.enter="submitNewEmail"
						/>
						<p v-if="requestError" class="ce-field-error">{{ requestError }}</p>
					</div>

					<button
						class="ce-btn-primary"
						:disabled="!newEmailInput.trim() || isRequesting"
						@click="submitNewEmail"
					>
						<span v-if="isRequesting" class="ce-btn-spinner"></span>
						<span v-else>Send Verification Code</span>
					</button>
				</template>

				<!-- ── STEP: sending (brief spinner after request-change) ── -->
				<div v-else-if="step === 'sending'" class="ce-center">
					<div class="ce-spinner"></div>
					<p class="ce-sending-text">Sending code to {{ maskedPendingEmail || 'your new email' }}…</p>
				</div>

				<!-- ── STEP 2: verify — OTP sent to the NEW email ── -->
				<template v-else-if="step === 'verify'">
					<h2 class="ce-heading">We sent you a code</h2>
					<p class="ce-subtext">
						Enter the verification code sent to
						<strong>{{ maskedPendingEmail }}</strong>.
					</p>

					<div class="ce-field">
						<input
							ref="codeInputEl"
							v-model="codeInput"
							type="text"
							inputmode="numeric"
							maxlength="6"
							placeholder="Enter the verification code"
							class="ce-input"
							:class="{ 'ce-input--error': !!verifyError }"
							@input="onCodeInput"
							@keydown.enter="verifyChange"
						/>
						<p v-if="verifyError" class="ce-field-error">{{ verifyError }}</p>
					</div>

					<button
						class="ce-btn-primary"
						:disabled="codeInput.length !== 6 || isVerifying"
						@click="verifyChange"
					>
						<span v-if="isVerifying" class="ce-btn-spinner"></span>
						<span v-else>Verify Code</span>
					</button>

					<div class="ce-resend-row">
						<span v-if="resendTimer > 0" class="ce-resend-timer">
							Didn't receive code? Resend in {{ resendTimer }}s
						</span>
						<button v-else class="ce-resend-btn" :disabled="isResending" @click="resendCode">
							{{ isResending ? 'Sending…' : "Didn't receive code?" }}
						</button>
					</div>
				</template>

				<!-- ── STEP 3: done ── -->
				<template v-else-if="step === 'done'">
					<div class="ce-success-icon ce-success-icon--large">
						<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#008744" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
							<polyline points="20 6 9 17 4 12" />
						</svg>
					</div>
					<h2 class="ce-heading">Email updated!</h2>
					<p class="ce-subtext">Your email address has been successfully changed to <strong>{{ newEmailInput }}</strong>.</p>
					<button class="ce-btn-primary" @click="emit('done', newEmailInput)">Done</button>
				</template>

			</div>
			</div>
		</div>
	</Teleport>
</template>

<script setup lang="ts">
import { ref, watch, nextTick } from 'vue'
import { apiFetch, ApiError } from '@/utils/api'
import { isValidChangeEmail, EMAIL_LOCAL_MAX_LENGTH } from '@/utils/emailValidation'

const props = defineProps<{ isOpen: boolean }>()
const emit  = defineEmits<{
	(e: 'close'): void
	(e: 'done', newEmail: string): void
}>()

type Step = 'new-email' | 'sending' | 'verify' | 'done'

// ── State ─────────────────────────────────────────────────────────────────────
const step               = ref<Step>('new-email')
const newEmailInput      = ref('')
const maskedPendingEmail = ref('')   // masked new email shown in verify step
const codeInput          = ref('')
const requestError       = ref('')   // errors on the new-email form
const verifyError        = ref('')   // errors on the OTP form
const isRequesting       = ref(false)
const isVerifying        = ref(false)
const isResending        = ref(false)
const resendTimer        = ref(0)

const newEmailInputEl = ref<HTMLInputElement | null>(null)
const codeInputEl     = ref<HTMLInputElement | null>(null)

let resendInterval: ReturnType<typeof setInterval> | undefined

// ── Lifecycle ─────────────────────────────────────────────────────────────────
watch(() => props.isOpen, async (val) => {
	if (val) {
		reset()
		await nextTick()
		newEmailInputEl.value?.focus()
	} else {
		stopTimer()
	}
})

function reset(): void {
	step.value               = 'new-email'
	newEmailInput.value      = ''
	maskedPendingEmail.value = ''
	codeInput.value          = ''
	requestError.value       = ''
	verifyError.value        = ''
	isRequesting.value       = false
	isVerifying.value        = false
	isResending.value        = false
	resendTimer.value        = 0
	stopTimer()
}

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
	verifyError.value = ''
	if (codeInput.value.length === 6) void verifyChange()
}

// ── Phase 1: submit new email, send OTP to it ─────────────────────────────────
async function submitNewEmail(): Promise<void> {
	const email = newEmailInput.value.trim()
	if (!email || isRequesting.value) return

	if (!isValidChangeEmail(email)) {
		requestError.value = (email.split('@')[0]?.length ?? 0) > EMAIL_LOCAL_MAX_LENGTH
			? 'Email is too long (local part must be 30 characters or fewer).'
			: 'Please use a valid email provider (Gmail, Outlook, Hotmail, or Yahoo).'
		return
	}

	isRequesting.value = true
	requestError.value = ''
	step.value = 'sending'

	try {
		const res = await apiFetch<{ success: boolean; masked_pending_email: string; cooldown_seconds: number }>(
			'/api/users/email/request-change',
			{ method: 'POST', body: { new_email: email } },
		)
		maskedPendingEmail.value = res.masked_pending_email
		step.value = 'verify'
		startTimer(res.cooldown_seconds ?? 60)
		await nextTick()
		codeInputEl.value?.focus()
	} catch (err) {
		step.value = 'new-email'
		const data = (err as any)?.data
		if (data?.cooldown_seconds) {
			// A code was already sent — go straight to verify.
			maskedPendingEmail.value = maskedPendingEmail.value || email.replace(/^(.).*@/, '$1***@')
			step.value = 'verify'
			startTimer(data.cooldown_seconds)
		} else {
			requestError.value = err instanceof ApiError ? err.message : 'Failed to send code. Please try again.'
		}
	} finally {
		isRequesting.value = false
	}
}

// ── Phase 2: verify OTP → DB updated ─────────────────────────────────────────
async function verifyChange(): Promise<void> {
	if (codeInput.value.length !== 6 || isVerifying.value) return
	isVerifying.value = true
	verifyError.value = ''
	try {
		await apiFetch('/api/users/email/verify-change', {
			method: 'POST',
			body: { code: codeInput.value },
		})
		stopTimer()
		step.value = 'done'
	} catch (err) {
		verifyError.value = err instanceof ApiError ? err.message : 'Verification failed. Please try again.'
	} finally {
		isVerifying.value = false
	}
}

// ── Resend: re-use the same new email, send a fresh code ──────────────────────
async function resendCode(): Promise<void> {
	if (isResending.value || resendTimer.value > 0) return
	isResending.value = true
	verifyError.value = ''
	codeInput.value   = ''
	try {
		const res = await apiFetch<{ success: boolean; masked_pending_email: string; cooldown_seconds: number }>(
			'/api/users/email/request-change',
			{ method: 'POST', body: { new_email: newEmailInput.value.trim() } },
		)
		maskedPendingEmail.value = res.masked_pending_email
		startTimer(res.cooldown_seconds ?? 60)
		await nextTick()
		codeInputEl.value?.focus()
	} catch (err) {
		verifyError.value = err instanceof ApiError ? err.message : 'Failed to resend code.'
	} finally {
		isResending.value = false
	}
}

function requestClose(): void {
	stopTimer()
	emit('close')
}
</script>

<style scoped>
/* ── Overlay ── */
.ce-backdrop {
	position: fixed;
	inset: 0;
	background: rgba(15, 23, 42, 0.55);
	display: flex;
	align-items: center;
	justify-content: center;
	z-index: 1200;
	padding: 24px;
}

.ce-panel {
	background: #ffffff;
	border-radius: 20px;
	width: 100%;
	max-width: 420px;
	max-height: 90vh;
	overflow-y: auto;
	box-shadow: 0 20px 60px rgba(0, 0, 0, 0.2);
}

html.ion-palette-dark .ce-panel,
body.dark .ce-panel {
	background: #1e293b;
}

.ce-wrap {
	display: flex;
	flex-direction: column;
	padding: 20px 24px 36px;
	min-height: 260px;
}

/* Header */
.ce-header { display: flex; justify-content: flex-end; margin-bottom: 4px; }
.ce-close-btn {
	background: none; border: none; color: #94a3b8; cursor: pointer;
	padding: 4px; border-radius: 6px; display: flex; align-items: center;
	transition: color .12s, background .12s;
}
.ce-close-btn:hover { color: #334155; background: #f1f5f9; }

/* Typography */
.ce-heading {
	font-size: 1.3rem; font-weight: 700; color: #0f172a;
	margin: 0 0 10px; line-height: 1.25;
}
.ce-subtext  { font-size: 0.88rem; color: #64748b; line-height: 1.6; margin: 0 0 22px; }

html.ion-palette-dark .ce-heading,
body.dark .ce-heading { color: #f1f5f9; }
html.ion-palette-dark .ce-subtext,
body.dark .ce-subtext  { color: #94a3b8; }

/* Input */
.ce-field { margin-bottom: 16px; }
.ce-input {
	width: 100%; box-sizing: border-box;
	padding: 13px 16px; border-radius: 12px;
	border: 1.5px solid #e2e8f0; font-size: 1rem;
	color: #0f172a; outline: none; transition: border-color .15s;
	background: #fff; font-family: inherit;
}
.ce-input:focus { border-color: #008744; }
.ce-input--error { border-color: #dc2626; }
.ce-field-error { font-size: 0.8rem; color: #dc2626; margin: 6px 0 0; }

html.ion-palette-dark .ce-input,
body.dark .ce-input {
	background: #0f172a; border-color: #334155; color: #f1f5f9;
}

/* Primary button */
.ce-btn-primary {
	width: 100%; padding: 13px; border-radius: 12px; border: none;
	background: #008744; color: #fff; font-size: 0.95rem; font-weight: 700;
	cursor: pointer; transition: background .15s; display: flex;
	align-items: center; justify-content: center; gap: 8px;
}
.ce-btn-primary:hover:not(:disabled) { background: #006d36; }
.ce-btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }

/* Resend row */
.ce-resend-row { margin-top: 18px; text-align: center; }
.ce-resend-timer { font-size: 0.82rem; color: #94a3b8; }
.ce-resend-btn {
	background: none; border: none; color: #008744; font-size: 0.82rem;
	font-weight: 600; cursor: pointer; padding: 0;
}
.ce-resend-btn:hover:not(:disabled) { text-decoration: underline; }
.ce-resend-btn:disabled { opacity: 0.5; cursor: not-allowed; }

/* Success icon */
.ce-success-icon {
	width: 52px; height: 52px; border-radius: 50%;
	background: #f0fdf4; border: 2px solid #bbf7d0;
	display: flex; align-items: center; justify-content: center;
	margin: 0 auto 16px;
}
.ce-success-icon--large { width: 64px; height: 64px; margin-bottom: 20px; }

/* Sending state */
.ce-center { display: flex; flex-direction: column; align-items: center; padding: 32px 0; gap: 16px; }
.ce-sending-text { font-size: 0.88rem; color: #64748b; }

/* Spinners */
@keyframes ce-spin { to { transform: rotate(360deg); } }
.ce-spinner {
	width: 32px; height: 32px; border-radius: 50%;
	border: 3px solid #e2e8f0; border-top-color: #008744;
	animation: ce-spin .7s linear infinite;
}
.ce-btn-spinner {
	display: inline-block; width: 16px; height: 16px; border-radius: 50%;
	border: 2px solid rgba(255,255,255,.4); border-top-color: #fff;
	animation: ce-spin .7s linear infinite;
}
</style>
