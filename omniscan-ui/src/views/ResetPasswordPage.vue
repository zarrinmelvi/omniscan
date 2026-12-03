<template>
	<ion-page>
		<ion-content class="auth-content">
			<div class="auth-layout">
				<aside class="auth-brand-panel">
					<div class="brand-panel-inner">
						<span class="brand-panel-name">OmniScan</span>
						<p class="brand-panel-tagline">Scan with confidence. Live with intention.</p>
					</div>
				</aside>

				<div class="auth-card">
					<span class="brand-label">OmniScan</span>
					<template v-if="isTokenValid !== false">
						<h1 class="auth-title">{{ isFirstTimeSetup ? 'Create a Password' : 'Set New Password' }}</h1>
						<p class="auth-subtitle">
							{{ isFirstTimeSetup
								? 'You signed up with Google — choose a password you can also use to sign in with your email.'
								: 'Please enter and confirm your new password.' }}
						</p>
					</template>

					<div v-if="isTokenValid === null" class="auth-subtitle">Verifying link…</div>

				<template v-else-if="isTokenValid === false">
					<div class="rp-expired-card">
						<div class="rp-expired-icon-wrap">
							<div class="rp-expired-icon">
								<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
									<circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>
								</svg>
							</div>
						</div>
						<h2 class="rp-expired-heading">Link expired or invalid</h2>
						<p class="rp-expired-subtext">
							{{ errorMessage || 'This link has expired or is invalid.' }}<br/>
							Password reset links expire after 30 minutes for your security.
						</p>
						<router-link to="/forgot-password" class="rp-expired-btn">Request New Link</router-link>
					</div>
				</template>

				<template v-else>

				<div v-if="errorMessage" class="form-error">{{ errorMessage }}</div>

					<form v-if="!isCompleted" @submit.prevent="handleResetPassword">
						<div class="form-group">
							<label class="input-label">New Password</label>
							<div class="custom-input-wrapper">
								<input
									v-model="password"
									:type="showPassword ? 'text' : 'password'"
									placeholder="Enter new password"
									required
									maxlength="30"
									class="custom-input has-toggle" />
								<ion-icon
									:icon="showPassword ? eyeOffOutline : eyeOutline"
									class="password-toggle"
									@click="showPassword = !showPassword" />
							</div>
						</div>

						<!-- Password Requirements Checklist -->
						<div class="password-checklist">
							<div class="check-item" :class="{ valid: passCriteria.length }">
								<ion-icon :icon="passCriteria.length ? checkmarkCircle : closeCircle" />
								<span>At least 8 characters</span>
							</div>
							<div class="check-item" :class="{ valid: passCriteria.upper }">
								<ion-icon :icon="passCriteria.upper ? checkmarkCircle : closeCircle" />
								<span>At least 1 uppercase letter (A-Z)</span>
							</div>
							<div class="check-item" :class="{ valid: passCriteria.lower }">
								<ion-icon :icon="passCriteria.lower ? checkmarkCircle : closeCircle" />
								<span>At least 1 lowercase letter (a-z)</span>
							</div>
							<div class="check-item" :class="{ valid: passCriteria.number }">
								<ion-icon :icon="passCriteria.number ? checkmarkCircle : closeCircle" />
								<span>At least 1 number (0-9)</span>
							</div>
							<div class="check-item" :class="{ valid: passCriteria.special }">
								<ion-icon :icon="passCriteria.special ? checkmarkCircle : closeCircle" />
								<span>At least 1 special character (!@#$%^&*)</span>
							</div>
						</div>

						<div class="form-group margin-top">
							<label class="input-label">Confirm New Password</label>
							<div class="custom-input-wrapper">
								<input
									v-model="confirmPassword"
									:type="showConfirmPassword ? 'text' : 'password'"
									placeholder="Re-enter new password"
									required
									maxlength="30"
									class="custom-input has-toggle" />
								<ion-icon
									:icon="showConfirmPassword ? eyeOffOutline : eyeOutline"
									class="password-toggle"
									@click="showConfirmPassword = !showConfirmPassword" />
							</div>
							<p v-if="confirmPassword && password !== confirmPassword" class="field-error">Passwords do not match.</p>
						</div>

						<ion-button
							expand="block"
							type="submit"
							class="submit-button"
							:disabled="isSubmitting || !isPasswordValid || password !== confirmPassword">
							<ion-spinner v-if="isSubmitting" name="crescent" class="btn-spinner" />
							<span v-else>{{ isFirstTimeSetup ? 'Create Password' : 'Update Password' }}</span>
						</ion-button>
					</form>

					<p v-else class="switch-auth">
						<router-link to="/login" class="switch-link">Proceed to Sign In</router-link>
					</p>

				</template> <!-- end v-else (token valid) -->
				</div>
			</div>
		</ion-content>
	</ion-page>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { IonPage, IonContent, IonButton, IonIcon, IonSpinner, toastController } from '@ionic/vue'
import { eyeOutline, eyeOffOutline, checkmarkCircle, closeCircle } from 'ionicons/icons'
import { apiFetch, ApiError } from '@/utils/api'

const route = useRoute()
const router = useRouter()

const token = (route.query.token as string) || ''
// First-time password setup (Google-only account). Seeded from the email
// link's ?setup=1 so the heading doesn't flash "Set New Password" while the
// token is being validated, then corrected from the server's authoritative
// `first_time` value.
const isFirstTimeSetup = ref(route.query.setup === '1')
const password = ref('')
const confirmPassword = ref('')
const showPassword = ref(false)
const showConfirmPassword = ref(false)
const isSubmitting = ref(false)
const isCompleted = ref(false)
const errorMessage = ref<string | null>(null)
const isTokenValid = ref<boolean | null>(null)   // null = checking, false = expired/invalid

// Password Strictness Checks
const passCriteria = computed(() => {
	const val = password.value
	return {
		length: val.length >= 8,
		upper: /[A-Z]/.test(val),
		lower: /[a-z]/.test(val),
		number: /[0-9]/.test(val),
		special: /[^A-Za-z0-9]/.test(val),
	}
})

const isPasswordValid = computed(() => {
	const c = passCriteria.value
	return c.length && c.upper && c.lower && c.number && c.special && password.value.length <= 30
})

async function handleResetPassword() {
	errorMessage.value = null

	if (!token) {
		errorMessage.value = 'Missing or invalid reset token.'
		return
	}

	if (!isPasswordValid.value) {
		errorMessage.value = 'Please ensure your password meets all safety criteria.'
		return
	}

	if (password.value !== confirmPassword.value) {
		errorMessage.value = 'Passwords do not match.'
		return
	}

	isSubmitting.value = true

	try {
		await apiFetch<{ message: string }>('/api/auth/reset-password', {
			method: 'POST',
			body: { token, password: password.value },
			skipAuth: true,
		})

		isCompleted.value = true
		const toast = await toastController.create({
			message: isFirstTimeSetup.value ? 'Password created successfully' : 'Update successfully',
			duration: 2500,
			color: 'success',
			position: 'top',
		})
		await toast.present()
		router.replace('/login')
	} catch (err) {
		errorMessage.value = err instanceof ApiError ? err.message : 'Failed to reset password.'
	} finally {
		isSubmitting.value = false
	}
}

onMounted(async () => {
	if (!token) {
		isTokenValid.value = false
		errorMessage.value = 'No reset token found. Please use the link from your email.'
		return
	}
	try {
		const res = await apiFetch<{ valid: boolean; first_time?: boolean }>(
			`/api/auth/validate-reset-token?token=${encodeURIComponent(token)}`,
			{
				method: 'GET',
				skipAuth: true,
			},
		)
		isTokenValid.value = true
		isFirstTimeSetup.value = !!res.first_time
	} catch (err) {
		isTokenValid.value = false
		errorMessage.value = err instanceof ApiError ? err.message : 'This link has expired or is invalid.'
	}
})
</script>

<style scoped>
.auth-content { --background: #ffffff; }
.auth-layout { width: 100%; }
.auth-brand-panel { display: none; }
.auth-card { max-width: 380px; margin: 0 auto; padding: 24px 24px 32px; padding-top: calc(24px + env(safe-area-inset-top)); background: #ffffff; }
.brand-label { display: block; color: #05c450; font-weight: 600; font-size: 0.85rem; margin-bottom: 4px; }
.auth-title { font-size: 1.85rem; font-weight: 700; color: #111827; margin: 0 0 6px; letter-spacing: -0.02em; }
.auth-subtitle { color: #6b7280; font-size: 0.85rem; line-height: 1.4; margin: 0 0 20px; }
.form-group { margin-bottom: 12px; }
.margin-top { margin-top: 16px; }
.input-label { display: block; font-size: 0.8rem; font-weight: 600; color: #374151; margin-bottom: 6px; }
.custom-input-wrapper { position: relative; display: flex; align-items: center; }
.custom-input { width: 100%; height: 46px; border: 1px solid #e5e7eb; border-radius: 12px; padding: 0 14px; font-size: 16px; color: #111827; outline: none; background: #ffffff; }
.custom-input:focus { border-color: #05c450; }
.custom-input.has-toggle { padding-right: 44px; }
.password-toggle { position: absolute; right: 14px; font-size: 1.1rem; color: #6b7280; cursor: pointer; }

/* Checklist Styling */
.password-checklist { background: #f9fafb; border: 1px solid #f3f4f6; border-radius: 10px; padding: 10px 12px; margin-top: 8px; display: flex; flex-direction: column; gap: 6px; }
.check-item { display: flex; align-items: center; gap: 6px; font-size: 0.78rem; color: #9ca3af; }
.check-item.valid { color: #16a34a; font-weight: 500; }
.check-item ion-icon { font-size: 0.95rem; }

.submit-button { --background: #05c450; --background-activated: #04ab45; --border-radius: 9999px; --color: #ffffff; font-weight: 600; font-size: 0.95rem; height: 48px; text-transform: none; margin-top: 20px; }
.submit-button[disabled] { opacity: 0.6; }
.btn-spinner { width: 18px; height: 18px; }
.switch-auth { text-align: center; margin-top: 24px; font-size: 0.85rem; color: #4b5563; }
.switch-link { color: #05c450; font-weight: 600; text-decoration: none; margin-left: 2px; }
.form-error { background: #fee2e2; color: #b91c1c; border-radius: 8px; padding: 8px 12px; margin-bottom: 16px; font-size: 0.85rem; }
.field-error { color: #b91c1c; font-size: 0.78rem; margin: 6px 0 0; }

/* ── Expired / invalid link state — same clean centered-card design as the
      expired email-change link (VerifyEmailChangePage) ── */
.rp-expired-card {
	display: flex;
	flex-direction: column;
	align-items: center;
	text-align: center;
	padding: 28px 0 8px;
}
.rp-expired-icon-wrap { margin-bottom: 16px; }
.rp-expired-icon {
	width: 56px;
	height: 56px;
	border-radius: 50%;
	background: #fef2f2;
	border: 2px solid #fecaca;
	display: flex;
	align-items: center;
	justify-content: center;
	margin: 0 auto;
}
.rp-expired-heading {
	font-size: 1.25rem;
	font-weight: 700;
	color: #0f172a;
	margin: 0 0 8px;
}
.rp-expired-subtext {
	font-size: 0.88rem;
	color: #64748b;
	line-height: 1.65;
	margin: 0 0 24px;
}
.rp-expired-btn {
	display: flex;
	align-items: center;
	justify-content: center;
	width: 100%;
	max-width: 280px;
	padding: 13px;
	border-radius: 12px;
	border: none;
	background: #008744;
	color: #fff;
	font-size: 0.95rem;
	font-weight: 700;
	cursor: pointer;
	text-decoration: none;
	transition: background 0.15s;
	box-sizing: border-box;
}
.rp-expired-btn:hover { background: #006d36; }
html.ion-palette-dark .rp-expired-heading { color: #f1f5f9; }
html.ion-palette-dark .rp-expired-subtext { color: #94a3b8; }
html.ion-palette-dark .rp-expired-icon { background: #2a1010; border-color: #7f1d1d; }

@media (min-width: 768px) {
	.auth-layout { display: flex; align-items: center; justify-content: center; min-height: 100%; }
	.auth-card { max-width: 460px; width: 100%; padding: 48px 40px 56px; }
}

@media (min-width: 1024px) {
	.auth-layout { display: grid; grid-template-columns: 45% 55%; min-height: 100%; align-items: stretch; }
	.auth-brand-panel { display: flex; align-items: center; justify-content: center; padding: 64px; background: linear-gradient(135deg, #05c450 0%, #04863a 100%); color: #ffffff; }
	.brand-panel-inner { max-width: 360px; }
	.brand-panel-name { display: block; font-size: 2.5rem; font-weight: 700; margin-bottom: 16px; }
	.brand-panel-tagline { font-size: 1.15rem; line-height: 1.5; font-weight: 500; margin: 0; opacity: 0.95; }
	.auth-card { display: flex; flex-direction: column; justify-content: center; max-width: none; width: 100%; margin: 0; padding: 48px 64px; }
	.auth-card > * { width: 100%; max-width: 400px; margin-left: auto; margin-right: auto; }
}

/* DARK MODE */
html.ion-palette-dark .auth-content { --background: #0f172a; }
html.ion-palette-dark .auth-card { background: #0f172a; }
html.ion-palette-dark .auth-title { color: #f1f5f9; }
html.ion-palette-dark .auth-subtitle { color: #94a3b8; }
html.ion-palette-dark .input-label { color: #cbd5e1; }
html.ion-palette-dark .custom-input {
	background: #1e293b !important;
	background-color: #1e293b !important;
	border-color: #334155 !important;
	color: #f1f5f9 !important;
	-webkit-text-fill-color: #f1f5f9 !important;
}
html.ion-palette-dark .custom-input::placeholder { color: #6b7280 !important; }
html.ion-palette-dark .custom-input:focus { border-color: #05c450 !important; }
html.ion-palette-dark .custom-input:-webkit-autofill,
html.ion-palette-dark .custom-input:-webkit-autofill:hover,
html.ion-palette-dark .custom-input:-webkit-autofill:focus {
	-webkit-box-shadow: 0 0 0 1000px #1e293b inset !important;
	-webkit-text-fill-color: #f1f5f9 !important;
}
html.ion-palette-dark .password-toggle { color: #94a3b8; }
html.ion-palette-dark .password-checklist { background: #1e293b; border-color: #334155; }
html.ion-palette-dark .check-item { color: #94a3b8; }
html.ion-palette-dark .check-item.valid { color: #4ade80; }
html.ion-palette-dark .switch-auth { color: #94a3b8; }
html.ion-palette-dark .form-error { background: #2a1010; color: #fca5a5; }
html.ion-palette-dark .field-error { color: #fca5a5; }
</style>