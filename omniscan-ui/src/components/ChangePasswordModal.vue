<template>
	<Teleport to="body">
		<div v-if="isOpen" class="cp-backdrop" @click.self="requestClose">
			<div class="cp-panel" role="dialog" aria-modal="true">
				<div class="cp-wrap">

				<!-- Header -->
				<div class="cp-header">
					<h2 class="cp-heading">{{ showCurrentField ? 'Change Password' : 'Set Password' }}</h2>
					<button class="cp-close-btn" aria-label="Close" @click="requestClose">
						<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
							<line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
						</svg>
					</button>
				</div>

				<!-- Success state -->
				<template v-if="step === 'done'">
					<div class="cp-success-icon">
						<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#008744" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
							<polyline points="20 6 9 17 4 12" />
						</svg>
					</div>
					<p class="cp-success-msg">{{ showCurrentField ? 'Password updated successfully.' : 'Password set successfully.' }}</p>
				</template>

				<!-- Form -->
				<template v-else>
					<p v-if="saveError" class="cp-error-banner">{{ saveError }}</p>

					<!-- Current password — hidden only when explicitly set to false (Google OAuth first-time) -->
					<div v-if="showCurrentField" class="cp-field">
						<label class="cp-label">Current Password</label>
						<div class="cp-input-wrap">
							<input
								v-model="currentPassword"
								:type="showCurrent ? 'text' : 'password'"
								placeholder="Current password"
								maxlength="30"
								class="cp-input"
								:class="{ 'cp-input--error': !!currentError }"
								@input="currentError = ''"
							/>
							<button type="button" class="cp-eye-btn" @click="showCurrent = !showCurrent" :aria-label="showCurrent ? 'Hide' : 'Show'">
								<svg v-if="showCurrent" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
									<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>
								</svg>
								<svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
									<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
								</svg>
							</button>
						</div>
						<p v-if="currentError" class="cp-field-error">{{ currentError }}</p>
					</div>

					<!-- New password -->
					<div class="cp-field">
						<label class="cp-label">New Password</label>
						<div class="cp-input-wrap">
							<input
								v-model="newPassword"
								:type="showNew ? 'text' : 'password'"
								:placeholder="showCurrentField ? 'New password' : 'Set a password'"
								maxlength="30"
								class="cp-input"
								:class="{ 'cp-input--error': newPassword && !isNewPasswordValid }"
								@input="saveError = ''"
							/>
							<button type="button" class="cp-eye-btn" @click="showNew = !showNew" :aria-label="showNew ? 'Hide' : 'Show'">
								<svg v-if="showNew" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
									<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>
								</svg>
								<svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
									<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
								</svg>
							</button>
						</div>

						<!-- Strength criteria — only shown while typing -->
						<div v-if="newPassword" class="cp-criteria">
							<div class="cp-criterion" :class="{ valid: criteria.length }">
								<svg width="13" height="13" viewBox="0 0 24 24" fill="none" :stroke="criteria.length ? '#008744' : '#94a3b8'" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
									<polyline v-if="criteria.length" points="20 6 9 17 4 12"/><circle v-else cx="12" cy="12" r="9"/>
								</svg>
								At least 8 characters
							</div>
							<div class="cp-criterion" :class="{ valid: criteria.upper }">
								<svg width="13" height="13" viewBox="0 0 24 24" fill="none" :stroke="criteria.upper ? '#008744' : '#94a3b8'" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
									<polyline v-if="criteria.upper" points="20 6 9 17 4 12"/><circle v-else cx="12" cy="12" r="9"/>
								</svg>
								1 uppercase letter
							</div>
							<div class="cp-criterion" :class="{ valid: criteria.lower }">
								<svg width="13" height="13" viewBox="0 0 24 24" fill="none" :stroke="criteria.lower ? '#008744' : '#94a3b8'" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
									<polyline v-if="criteria.lower" points="20 6 9 17 4 12"/><circle v-else cx="12" cy="12" r="9"/>
								</svg>
								1 lowercase letter
							</div>
							<div class="cp-criterion" :class="{ valid: criteria.number }">
								<svg width="13" height="13" viewBox="0 0 24 24" fill="none" :stroke="criteria.number ? '#008744' : '#94a3b8'" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
									<polyline v-if="criteria.number" points="20 6 9 17 4 12"/><circle v-else cx="12" cy="12" r="9"/>
								</svg>
								1 number
							</div>
							<div class="cp-criterion" :class="{ valid: criteria.special }">
								<svg width="13" height="13" viewBox="0 0 24 24" fill="none" :stroke="criteria.special ? '#008744' : '#94a3b8'" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
									<polyline v-if="criteria.special" points="20 6 9 17 4 12"/><circle v-else cx="12" cy="12" r="9"/>
								</svg>
								1 special character
							</div>
						</div>
					</div>

					<!-- Confirm password -->
					<div class="cp-field">
						<label class="cp-label">Confirm New Password</label>
						<div class="cp-input-wrap">
							<input
								v-model="confirmPassword"
								:type="showConfirm ? 'text' : 'password'"
								placeholder="Re-enter new password"
								maxlength="30"
								class="cp-input"
								:class="{ 'cp-input--error': confirmPassword && confirmPassword !== newPassword }"
								@keydown.enter="submit"
							/>
							<button type="button" class="cp-eye-btn" @click="showConfirm = !showConfirm" :aria-label="showConfirm ? 'Hide' : 'Show'">
								<svg v-if="showConfirm" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
									<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>
								</svg>
								<svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
									<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
								</svg>
							</button>
						</div>
						<p v-if="confirmPassword && confirmPassword !== newPassword" class="cp-field-error">Passwords do not match.</p>
					</div>

					<button
						class="cp-btn-primary"
						:disabled="!canSubmit || isSaving"
						@click="submit"
					>
						<span v-if="isSaving" class="cp-btn-spinner"></span>
						<span v-else>Update Password</span>
					</button>
				</template>

			</div>
			</div>
		</div>
	</Teleport>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { apiFetch, ApiError } from '@/utils/api'

const props = defineProps<{
	isOpen: boolean
	/** True when the account already has a password. Defaults to true (safest
	 *  assumption — the backend rejects if no password is set). */
	hasPassword?: boolean
}>()

// Treat undefined as true so standard accounts always see the current-password
// field even before has_password is populated by /api/auth/me.
const showCurrentField = computed(() => props.hasPassword !== false)

const emit = defineEmits<{
	(e: 'close'): void
	(e: 'done'): void
}>()

type Step = 'form' | 'done'

// ── State ─────────────────────────────────────────────────────────────────────
const step            = ref<Step>('form')
const currentPassword = ref('')
const newPassword     = ref('')
const confirmPassword = ref('')
const showCurrent     = ref(false)
const showNew         = ref(false)
const showConfirm     = ref(false)
const saveError       = ref('')
const currentError    = ref('')
const isSaving        = ref(false)

// ── Reset on open ──────────────────────────────────────────────────────────────
watch(() => props.isOpen, (val) => {
	if (val) {
		step.value            = 'form'
		currentPassword.value = ''
		newPassword.value     = ''
		confirmPassword.value = ''
		showCurrent.value     = false
		showNew.value         = false
		showConfirm.value     = false
		saveError.value       = ''
		currentError.value    = ''
		isSaving.value        = false
	}
})

// ── Password strength ─────────────────────────────────────────────────────────
const criteria = computed(() => ({
	length:  newPassword.value.length >= 8 && newPassword.value.length <= 30,
	upper:   /[A-Z]/.test(newPassword.value),
	lower:   /[a-z]/.test(newPassword.value),
	number:  /[0-9]/.test(newPassword.value),
	special: /[^A-Za-z0-9]/.test(newPassword.value),
}))

const isNewPasswordValid = computed(() => Object.values(criteria.value).every(Boolean))

const canSubmit = computed(() =>
	newPassword.value.length > 0 &&
	isNewPasswordValid.value &&
	confirmPassword.value === newPassword.value &&
	(!showCurrentField.value || currentPassword.value.length > 0),
)

// ── Submit ────────────────────────────────────────────────────────────────────
async function submit(): Promise<void> {
	if (!canSubmit.value || isSaving.value) return
	saveError.value   = ''
	currentError.value = ''
	isSaving.value    = true

	try {
		await apiFetch('/api/users/password', {
			method: 'PUT',
			body: {
				...(showCurrentField.value ? { current_password: currentPassword.value } : {}),
				new_password: newPassword.value,
			},
		})
		step.value = 'done'
		// Auto-close after a brief success moment.
		setTimeout(() => emit('done'), 1600)
	} catch (err) {
		const msg = err instanceof ApiError ? err.message : 'Failed to update password. Please try again.'
		if (msg.toLowerCase().includes('current')) {
			currentError.value = msg
		} else {
			saveError.value = msg
		}
	} finally {
		isSaving.value = false
	}
}

function requestClose(): void {
	emit('close')
}
</script>

<style scoped>
/* ── Overlay ── */
.cp-backdrop {
	position: fixed;
	inset: 0;
	background: rgba(15, 23, 42, 0.55);
	display: flex;
	align-items: center;
	justify-content: center;
	z-index: 1200;
	padding: 24px;
}

.cp-panel {
	background: #ffffff;
	border-radius: 20px;
	width: 100%;
	max-width: 420px;
	max-height: 90vh;
	overflow-y: auto;
	box-shadow: 0 20px 60px rgba(0, 0, 0, 0.2);
}

html.ion-palette-dark .cp-panel,
body.dark .cp-panel {
	background: #1e293b;
}

.cp-wrap {
	display: flex;
	flex-direction: column;
	padding: 20px 24px 36px;
}

/* Header */
.cp-header {
	display: flex; justify-content: space-between; align-items: center;
	margin-bottom: 20px;
}
.cp-heading { font-size: 1.15rem; font-weight: 700; color: #0f172a; margin: 0; }
html.ion-palette-dark .cp-heading,
body.dark .cp-heading { color: #f1f5f9; }

.cp-close-btn {
	background: none; border: none; color: #94a3b8; cursor: pointer;
	padding: 4px; border-radius: 6px; display: flex; align-items: center;
	transition: color .12s, background .12s;
}
.cp-close-btn:hover { color: #334155; background: #f1f5f9; }

/* Error banner */
.cp-error-banner {
	background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px;
	color: #dc2626; font-size: 0.82rem; padding: 10px 12px; margin-bottom: 14px;
}

/* Fields */
.cp-field { margin-bottom: 16px; }
.cp-label { display: block; font-size: 0.82rem; font-weight: 600; color: #374151; margin-bottom: 6px; }
html.ion-palette-dark .cp-label,
body.dark .cp-label { color: #94a3b8; }

.cp-input-wrap { position: relative; }
.cp-input {
	width: 100%; box-sizing: border-box; padding: 12px 42px 12px 14px;
	border-radius: 10px; border: 1.5px solid #e2e8f0; font-size: 0.95rem;
	color: #0f172a; outline: none; transition: border-color .15s;
	background: #fff; font-family: inherit;
}
.cp-input:focus { border-color: #008744; }
.cp-input--error { border-color: #dc2626; }
.cp-field-error { font-size: 0.78rem; color: #dc2626; margin: 5px 0 0; }

html.ion-palette-dark .cp-input,
body.dark .cp-input {
	background: #0f172a; border-color: #334155; color: #f1f5f9;
}

.cp-eye-btn {
	position: absolute; right: 10px; top: 50%; transform: translateY(-50%);
	background: none; border: none; color: #94a3b8; cursor: pointer;
	display: flex; align-items: center; padding: 4px;
}
.cp-eye-btn:hover { color: #0f172a; }

/* Strength criteria */
.cp-criteria {
	display: grid; grid-template-columns: 1fr 1fr;
	gap: 6px; margin-top: 10px;
}
.cp-criterion {
	display: flex; align-items: center; gap: 5px;
	font-size: 0.75rem; color: #94a3b8; transition: color .15s;
}
.cp-criterion.valid { color: #008744; }

/* Primary button */
.cp-btn-primary {
	width: 100%; padding: 13px; border-radius: 12px; border: none;
	background: #008744; color: #fff; font-size: 0.95rem; font-weight: 700;
	cursor: pointer; transition: background .15s; display: flex;
	align-items: center; justify-content: center; gap: 8px; margin-top: 4px;
}
.cp-btn-primary:hover:not(:disabled) { background: #006d36; }
.cp-btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }

/* Success */
.cp-success-icon {
	width: 60px; height: 60px; border-radius: 50%;
	background: #f0fdf4; border: 2px solid #bbf7d0;
	display: flex; align-items: center; justify-content: center;
	margin: 16px auto 14px;
}
.cp-success-msg {
	text-align: center; font-size: 0.95rem; color: #008744;
	font-weight: 600; margin: 0 0 24px;
}

/* Spinner */
@keyframes cp-spin { to { transform: rotate(360deg); } }
.cp-btn-spinner {
	display: inline-block; width: 16px; height: 16px; border-radius: 50%;
	border: 2px solid rgba(255,255,255,.4); border-top-color: #fff;
	animation: cp-spin .7s linear infinite;
}
</style>
