import crypto from 'crypto'
import { Resend } from 'resend'
import { getAdminSettings } from '../lib/admin-settings'
import { prisma } from '../lib/prisma'

const RESEND_API_KEY = process.env.RESEND_API_KEY
const EMAIL_FROM = process.env.EMAIL_FROM || 'OmniScan <onboarding@resend.dev>'
const FRONTEND_URL = process.env.FRONTEND_URL || 'https://omniscan.website'
const ADMIN_URL = process.env.ADMIN_URL || 'https://admin.omniscan.website'

const resend = new Resend(RESEND_API_KEY)

const ALLOWED_DOMAINS = ['gmail.com', 'outlook.com', 'hotmail.com', 'yahoo.com']

export function isAllowedEmailDomain(email: string): boolean {
	if (!email || !email.includes('@')) return false
	const domain = email.split('@').pop()?.toLowerCase()
	return domain ? ALLOWED_DOMAINS.includes(domain) : false
}

interface EmailResult {
	success: boolean
	error?: string
}

export function generateVerificationToken(): string {
	return crypto.randomBytes(32).toString('base64url')
}

export async function sendVerificationEmail(
	email: string,
	name: string,
	token: string
): Promise<EmailResult> {
	const verificationUrl = `${FRONTEND_URL}/verify/${token}`

	try {
		const { error } = await resend.emails.send({
			from: EMAIL_FROM,
			to: email,
			subject: 'Verify your OmniScan email',
			html: buildVerificationEmailHtml(name, verificationUrl),
		})

		if (error) {
			console.error('[email] Resend API error (verification):', error)
			return { success: false, error: error.message }
		}

		console.log(`[email] Verification email sent to ${email}`)
		return { success: true }
	} catch (err: any) {
		console.error('[email] Failed to send verification email:', err)
		return { success: false, error: err?.message ?? 'Unknown error' }
	}
}

export async function sendWelcomeEmail(email: string, name: string): Promise<EmailResult> {
	try {
		const { error } = await resend.emails.send({
			from: EMAIL_FROM,
			to: email,
			subject: 'Welcome to OmniScan!',
			html: buildWelcomeEmailHtml(name),
		})

		if (error) {
			console.error('[email] Resend API error (welcome):', error)
			return { success: false, error: error.message }
		}

		console.log(`[email] Welcome email sent to ${email}`)
		return { success: true }
	} catch (err: any) {
		console.error('[email] Failed to send welcome email:', err)
		return { success: false, error: err?.message ?? 'Unknown error' }
	}
}

/**
 * Password reset / first-time set email.
 * `isFirstTime` is true for Google-only accounts (no local password): the
 * wording becomes "Set your OmniScan password" / "Create Password" instead
 * of "Reset", and the link carries ?setup=1 so the frontend can render the
 * "Create a Password" heading without a flash of the reset wording.
 */
export async function sendPasswordResetEmail(
	email: string,
	name: string,
	token: string,
	isFirstTime = false
): Promise<EmailResult> {
	const resetUrl = `${FRONTEND_URL}/reset-password?token=${token}${isFirstTime ? '&setup=1' : ''}`
	const subject  = isFirstTime ? 'Set your OmniScan password' : 'Reset your OmniScan password'
	const html     = isFirstTime
		? buildPasswordSetEmailHtml(name, resetUrl)
		: buildPasswordResetEmailHtml(name, resetUrl)

	try {
		const { error } = await resend.emails.send({
			from: EMAIL_FROM,
			to: email,
			subject,
			html,
		})

		if (error) {
			console.error('[email] Resend API error (password reset):', error)
			return { success: false, error: error.message }
		}

		console.log(`[email] Password ${isFirstTime ? 'set' : 'reset'} email sent to ${email}`)
		return { success: true }
	} catch (err: any) {
		console.error('[email] Failed to send password reset email:', err)
		return { success: false, error: err?.message ?? 'Unknown error' }
	}
}

export async function sendAccountArchivedEmail(email: string, name: string): Promise<EmailResult> {
	const loginUrl = `${FRONTEND_URL}/login`

	try {
		const { error } = await resend.emails.send({
			from: EMAIL_FROM,
			to: email,
			subject: 'Your OmniScan account will be removed in 7 days - log in to keep it',
			html: buildAccountArchivedEmailHtml(name, loginUrl),
		})

		if (error) {
			console.error('[email] Resend API error (account archived):', error)
			return { success: false, error: error.message }
		}

		console.log(`[email] Account archived email sent to ${email}`)
		return { success: true }
	} catch (err: any) {
		console.error('[email] Failed to send account archived email:', err)
		return { success: false, error: err?.message ?? 'Unknown error' }
	}
}

export async function sendAccountDeletedEmail(email: string, name: string): Promise<EmailResult> {
	const signupUrl = `${FRONTEND_URL}/register`

	try {
		const { error } = await resend.emails.send({
			from: EMAIL_FROM,
			to: email,
			subject: 'Your OmniScan account has been deleted',
			html: buildAccountDeletedEmailHtml(name, signupUrl),
		})

		if (error) {
			console.error('[email] Resend API error (account deleted):', error)
			return { success: false, error: error.message }
		}

		console.log(`[email] Account deleted email sent to ${email}`)
		return { success: true }
	} catch (err: any) {
		console.error('[email] Failed to send account deleted email:', err)
		return { success: false, error: err?.message ?? 'Unknown error' }
	}
}

export function buildAccountDeletedEmailHtml(name: string, signupUrl: string): string {
	return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Your OmniScan account has been deleted</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f4f4;font-family:Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
    <tr>
      <td align="center" style="padding:40px 20px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0"
               style="background:#ffffff;border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,0.08);overflow:hidden;">

          <!-- Header -->
          <tr>
            <td style="padding:32px 40px;border-bottom:3px solid #E53935;text-align:center;">
              <h1 style="margin:0;font-size:24px;color:#333333;">OmniScan Account Deleted</h1>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:40px;">
              <p style="margin:0 0 16px;font-size:18px;color:#333333;">Hi ${name},</p>
              <p style="margin:0 0 20px;font-size:15px;color:#555555;line-height:1.6;">
                Your OmniScan account was not accessed within 7 days of being archived, so it and your associated personal data have now been <strong>permanently deleted</strong> in compliance with PDPA / GDPR.
              </p>
              <p style="margin:0 0 24px;font-size:15px;color:#555555;line-height:1.6;">
                You are always welcome back. You can create a new account at any time.
              </p>

              <!-- CTA -->
              <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 24px;">
                <tr>
                  <td>
                    <a href="${signupUrl}"
                       style="display:inline-block;padding:14px 36px;background-color:#4CAF50;color:#ffffff;
                              text-decoration:none;border-radius:6px;font-size:16px;font-weight:bold;">
                      Sign Up Again
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:24px 40px;background-color:#f8f8f8;border-top:1px solid #eeeeee;text-align:center;">
              <p style="margin:0;font-size:12px;color:#aaaaaa;">
                &copy; ${new Date().getFullYear()} OmniScan. All rights reserved.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

function buildVerificationEmailHtml(name: string, verificationUrl: string): string {
	return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Verify your OmniScan email</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f4f4;font-family:Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
    <tr>
      <td align="center" style="padding:40px 20px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0"
               style="background:#ffffff;border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,0.08);overflow:hidden;">

          <!-- Header -->
          <tr>
            <td style="padding:32px 40px;border-bottom:3px solid #4CAF50;text-align:center;">
              <h1 style="margin:0;font-size:26px;color:#333333;">OmniScan</h1>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:40px;">
              <p style="margin:0 0 16px;font-size:18px;color:#333333;">Hi ${name},</p>
              <p style="margin:0 0 24px;font-size:15px;color:#555555;line-height:1.6;">
                Thanks for signing up! Please verify your email address to activate your account
                and start scanning products.
              </p>

              <!-- CTA -->
              <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 24px;">
                <tr>
                  <td>
                    <a href="${verificationUrl}"
                       style="display:inline-block;padding:14px 36px;background-color:#4CAF50;color:#ffffff;
                              text-decoration:none;border-radius:6px;font-size:16px;font-weight:bold;">
                      Verify Email Address
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin:0 0 8px;font-size:13px;color:#777777;">
                Or copy and paste this link into your browser:
              </p>
              <p style="margin:0 0 32px;font-size:13px;">
                <a href="${verificationUrl}" style="color:#4CAF50;word-break:break-all;">${verificationUrl}</a>
              </p>

              <p style="margin:0;padding-top:24px;border-top:1px solid #eeeeee;font-size:13px;color:#999999;line-height:1.6;">
                <strong>This link expires in 24 hours.</strong> You can request a new one from the login page.<br />
                Verify your email within 7 days or your account will be automatically deleted.<br />
                If you didn't create an OmniScan account, you can safely ignore this email.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:24px 40px;background-color:#f8f8f8;border-top:1px solid #eeeeee;text-align:center;">
              <p style="margin:0;font-size:12px;color:#aaaaaa;">
                &copy; ${new Date().getFullYear()} OmniScan. All rights reserved.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

function buildWelcomeEmailHtml(name: string): string {
	return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Welcome to OmniScan!</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f4f4;font-family:Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
    <tr>
      <td align="center" style="padding:40px 20px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0"
               style="background:#ffffff;border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,0.08);overflow:hidden;">

          <!-- Header -->
          <tr>
            <td style="padding:32px 40px;border-bottom:3px solid #4CAF50;text-align:center;">
              <h1 style="margin:0;font-size:26px;color:#333333;">Welcome to OmniScan! 🎉</h1>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:40px;">
              <p style="margin:0 0 16px;font-size:18px;color:#333333;">Hi ${name},</p>
              <p style="margin:0 0 32px;font-size:15px;color:#555555;line-height:1.6;">
                Your email is verified and your account is ready. Here are a few tips to help
                you get the most out of OmniScan:
              </p>

              <!-- Tips -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="padding:16px 0;border-bottom:1px solid #f0f0f0;">
                    <p style="margin:0 0 4px;font-size:15px;font-weight:bold;color:#333333;">
                      🥗 Set your allergens / allergy list
                    </p>
                    <p style="margin:0;font-size:14px;color:#666666;line-height:1.5;">
                      Tell OmniScan about your allergies and if you want Halal verified food products so every scan is personalized to you.
                    </p>
                  </td>
                </tr>
                <tr>
                  <td style="padding:16px 0;border-bottom:1px solid #f0f0f0;">
                    <p style="margin:0 0 4px;font-size:15px;font-weight:bold;color:#333333;">
                      📷 Scan food product or stock foods
                    </p>
                    <p style="margin:0;font-size:14px;color:#666666;line-height:1.5;">
                      Point your camera at any food products: package name and ingredient labels for an instant safety analysis.
                    </p>
                  </td>
                </tr>
                <tr>
                  <td style="padding:16px 0;border-bottom:1px solid #f0f0f0;">
                    <p style="margin:0 0 4px;font-size:15px;font-weight:bold;color:#333333;">
                      🛒 Build your pantry
                    </p>
                    <p style="margin:0;font-size:14px;color:#666666;line-height:1.5;">
                      Add scanned items to your pantry to track expiration dates and reduce food waste.
                    </p>
                  </td>
                </tr>
                <tr>
                  <td style="padding:16px 0;">
                    <p style="margin:0 0 4px;font-size:15px;font-weight:bold;color:#333333;">
                      🍳 Discover recipes
                    </p>
                    <p style="margin:0;font-size:14px;color:#666666;line-height:1.5;">
                      Find recipes that match what's already in your pantry — less waste, more delicious meals.
                    </p>
                  </td>
                </tr>
              </table>

              <p style="margin:32px 0 0;padding-top:24px;border-top:1px solid #eeeeee;
                         font-size:13px;color:#999999;line-height:1.6;">
                Happy scanning!<br />The OmniScan Team
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:24px 40px;background-color:#f8f8f8;border-top:1px solid #eeeeee;text-align:center;">
              <p style="margin:0;font-size:12px;color:#aaaaaa;">
                &copy; ${new Date().getFullYear()} OmniScan. All rights reserved.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

/**
 * First-time password email for Google-only accounts: "you never had a
 * password, create one". Same green branding as the reset template.
 */
function buildPasswordSetEmailHtml(name: string, setUrl: string): string {
	return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Set your OmniScan password</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f4f4;font-family:Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
    <tr>
      <td align="center" style="padding:40px 20px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0"
               style="background:#ffffff;border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,0.08);overflow:hidden;">

          <!-- Header -->
          <tr>
            <td style="padding:32px 40px;border-bottom:3px solid #05c450;text-align:center;">
              <h1 style="margin:0;font-size:26px;color:#333333;">OmniScan</h1>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:40px;">
              <p style="margin:0 0 16px;font-size:18px;color:#333333;">Hi ${name},</p>
              <p style="margin:0 0 24px;font-size:15px;color:#555555;line-height:1.6;">
                You signed up with Google, so your OmniScan account doesn't have a
                password yet. Click the button below to create one — you'll then be
                able to sign in with your email and password, in addition to Google:
              </p>

              <!-- CTA -->
              <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 24px;">
                <tr>
                  <td>
                    <a href="${setUrl}"
                       style="display:inline-block;padding:14px 36px;background-color:#05c450;color:#ffffff;
                              text-decoration:none;border-radius:6px;font-size:16px;font-weight:bold;">
                      Create Password
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin:0 0 8px;font-size:13px;color:#777777;">
                Or copy and paste this link into your browser:
              </p>
              <p style="margin:0 0 32px;font-size:13px;">
                <a href="${setUrl}" style="color:#05c450;word-break:break-all;">${setUrl}</a>
              </p>

              <p style="margin:0;padding-top:24px;border-top:1px solid #eeeeee;font-size:13px;color:#999999;line-height:1.6;">
                <strong>This link expires in 30 minutes.</strong><br />
                If you didn't request this, you can safely ignore this email — your Google sign-in keeps working as always.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:24px 40px;background-color:#f8f8f8;border-top:1px solid #eeeeee;text-align:center;">
              <p style="margin:0;font-size:12px;color:#aaaaaa;">
                &copy; ${new Date().getFullYear()} OmniScan. All rights reserved.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

function buildPasswordResetEmailHtml(name: string, resetUrl: string): string {
	return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Reset your OmniScan password</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f4f4;font-family:Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
    <tr>
      <td align="center" style="padding:40px 20px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0"
               style="background:#ffffff;border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,0.08);overflow:hidden;">

          <!-- Header -->
          <tr>
            <td style="padding:32px 40px;border-bottom:3px solid #05c450;text-align:center;">
              <h1 style="margin:0;font-size:26px;color:#333333;">OmniScan</h1>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:40px;">
              <p style="margin:0 0 16px;font-size:18px;color:#333333;">Hi ${name},</p>
              <p style="margin:0 0 24px;font-size:15px;color:#555555;line-height:1.6;">
                We received a request to reset your OmniScan password. Click the button below to choose a new password:
              </p>

              <!-- CTA -->
              <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 24px;">
                <tr>
                  <td>
                    <a href="${resetUrl}"
                       style="display:inline-block;padding:14px 36px;background-color:#05c450;color:#ffffff;
                              text-decoration:none;border-radius:6px;font-size:16px;font-weight:bold;">
                      Reset Password
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin:0 0 8px;font-size:13px;color:#777777;">
                Or copy and paste this link into your browser:
              </p>
              <p style="margin:0 0 32px;font-size:13px;">
                <a href="${resetUrl}" style="color:#05c450;word-break:break-all;">${resetUrl}</a>
              </p>

              <p style="margin:0;padding-top:24px;border-top:1px solid #eeeeee;font-size:13px;color:#999999;line-height:1.6;">
                <strong>This link expires in 30 minutes.</strong><br />
                If you didn't request a password reset, you can safely ignore this email.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:24px 40px;background-color:#f8f8f8;border-top:1px solid #eeeeee;text-align:center;">
              <p style="margin:0;font-size:12px;color:#aaaaaa;">
                &copy; ${new Date().getFullYear()} OmniScan. All rights reserved.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

function buildAccountArchivedEmailHtml(name: string, loginUrl: string): string {
	return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Your OmniScan account will be removed in 7 days</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f4f4;font-family:Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
    <tr>
      <td align="center" style="padding:40px 20px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0"
               style="background:#ffffff;border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,0.08);overflow:hidden;">

          <!-- Header -->
          <tr>
            <td style="padding:32px 40px;border-bottom:3px solid #E53935;text-align:center;">
              <h1 style="margin:0;font-size:24px;color:#333333;">OmniScan Account Notice</h1>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:40px;">
              <p style="margin:0 0 16px;font-size:18px;color:#333333;">Hi ${name},</p>
              <p style="margin:0 0 20px;font-size:15px;color:#555555;line-height:1.6;">
                Your OmniScan account has been inactive for <strong>6 months (180 days)</strong> and has been moved to <strong>Archive</strong>. It is about to be removed.
              </p>

              <div style="background-color:#FFEBEE;border-left:4px solid #E53935;padding:16px;border-radius:4px;margin-bottom:24px;">
                <p style="margin:0;font-size:14px;color:#C62828;line-height:1.5;font-weight:bold;">
                  ⚠️ Your account is about to be removed. Log in within 7 days (1 week) to keep it; otherwise your account and personal data will be permanently deleted in compliance with PDPA / GDPR.
                </p>
              </div>

              <!-- CTA -->
              <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 24px;">
                <tr>
                  <td>
                    <a href="${loginUrl}"
                       style="display:inline-block;padding:14px 36px;background-color:#E53935;color:#ffffff;
                              text-decoration:none;border-radius:6px;font-size:16px;font-weight:bold;">
                      Log In to Keep Account Active
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin:0;padding-top:24px;border-top:1px solid #eeeeee;font-size:13px;color:#999999;line-height:1.6;">
                If you choose not to log in within 7 days, your account and associated personal data will be permanently deleted and anonymized.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:24px 40px;background-color:#f8f8f8;border-top:1px solid #eeeeee;text-align:center;">
              <p style="margin:0;font-size:12px;color:#aaaaaa;">
                &copy; ${new Date().getFullYear()} OmniScan. All rights reserved.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

/**
 * Resolve the admin email that notification emails should be delivered to.
 * Picks the first admin that has a non-null email set. Returns null if no
 * admin has an email configured yet (callers must handle this gracefully).
 */
async function resolveAdminRecipient(): Promise<{ email: string; full_name: string } | null> {
	try {
		const admin = await prisma.admin.findFirst({
			where: { email: { not: null } },
			select: { email: true, full_name: true },
		})
		if (!admin || !admin.email) return null
		return { email: admin.email, full_name: admin.full_name }
	} catch (err) {
		console.error('[email] Failed to resolve admin recipient:', err)
		return null
	}
}

/**
 * Notify the admin about a server-side system error. Gated by the
 * `emailOnSystemError` admin setting — if the toggle is off, nothing is sent.
 * Defensive: never throws, always returns an EmailResult.
 */
export async function sendSystemErrorNotification(details: {
	context: string
	message: string
}): Promise<EmailResult> {
	try {
		const settings = await getAdminSettings()
		if (!settings.emailOnSystemError) {
			return { success: false, error: 'disabled' }
		}

		const recipient = await resolveAdminRecipient()
		if (!recipient) {
			console.warn('[email] System-error notification skipped — no admin email configured.')
			return { success: false, error: 'no admin email' }
		}

		const { error } = await resend.emails.send({
			from: EMAIL_FROM,
			to: recipient.email,
			subject: `⚠️ System error: ${details.context}`,
			html: buildSystemErrorEmailHtml(details),
		})

		if (error) {
			console.error('[email] Resend API error (system error):', error)
			return { success: false, error: error.message }
		}

		console.log(`[email] System-error notification sent to ${recipient.email}`)
		return { success: true }
	} catch (err: any) {
		console.error('[email] Failed to send system-error notification:', err)
		return { success: false, error: err?.message ?? 'Unknown error' }
	}
}

function buildSystemErrorEmailHtml(details: { context: string; message: string }): string {
	return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>System error: ${details.context}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f4f4;font-family:Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
    <tr>
      <td align="center" style="padding:40px 20px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0"
               style="background:#ffffff;border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,0.08);overflow:hidden;">

          <!-- Header -->
          <tr>
            <td style="padding:32px 40px;border-bottom:3px solid #FB8C00;text-align:center;">
              <h1 style="margin:0;font-size:24px;color:#333333;">⚠️ System Error</h1>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:40px;">
              <p style="margin:0 0 8px;font-size:14px;color:#777777;">Context</p>
              <p style="margin:0 0 20px;font-size:17px;font-weight:bold;color:#333333;">${details.context}</p>

              <p style="margin:0 0 8px;font-size:14px;color:#777777;">Message</p>
              <p style="margin:0 0 24px;font-size:15px;color:#555555;line-height:1.6;">${details.message}</p>

              <p style="margin:0;padding-top:24px;border-top:1px solid #eeeeee;font-size:13px;color:#999999;line-height:1.6;">
                You are receiving this because "Email on System Error" is enabled in Admin Settings.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:24px 40px;background-color:#f8f8f8;border-top:1px solid #eeeeee;text-align:center;">
              <p style="margin:0;font-size:12px;color:#aaaaaa;">
                &copy; ${new Date().getFullYear()} OmniScan. All rights reserved.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

/**
 * Send the admin a daily summary of newly flagged scans. Gated by the
 * `dailySummaryReport` admin setting — if the toggle is off, nothing is sent.
 * Defensive: never throws, always returns an EmailResult.
 */
export async function sendDailySummaryNotification(details: {
	periodLabel: string
	totalFlags: number
	byStatus: { pending: number; approved: number; dismissed: number; other: number }
	topFlags: { productName: string; flagReason: string; verdict: string | null }[]
}): Promise<EmailResult> {
	try {
		const settings = await getAdminSettings()
		if (!settings.dailySummaryReport) {
			return { success: false, error: 'disabled' }
		}

		const recipient = await resolveAdminRecipient()
		if (!recipient) {
			console.warn('[email] Daily-summary notification skipped — no admin email configured.')
			return { success: false, error: 'no admin email' }
		}

		const { error } = await resend.emails.send({
			from: EMAIL_FROM,
			to: recipient.email,
			subject: `Daily summary: ${details.totalFlags} new flag(s) — ${details.periodLabel}`,
			html: buildDailySummaryEmailHtml(details),
		})

		if (error) {
			console.error('[email] Resend API error (daily summary):', error)
			return { success: false, error: error.message }
		}

		console.log(`[email] Daily-summary notification sent to ${recipient.email}`)
		return { success: true }
	} catch (err: any) {
		console.error('[email] Failed to send daily-summary notification:', err)
		return { success: false, error: err?.message ?? 'Unknown error' }
	}
}

function buildDailySummaryEmailHtml(details: {
	periodLabel: string
	totalFlags: number
	byStatus: { pending: number; approved: number; dismissed: number; other: number }
	topFlags: { productName: string; flagReason: string; verdict: string | null }[]
}): string {
	const topFlagsRows =
		details.topFlags.length > 0
			? details.topFlags
					.map(
						(f) => `
                <tr>
                  <td style="padding:12px 0;border-bottom:1px solid #f0f0f0;">
                    <p style="margin:0 0 4px;font-size:15px;font-weight:bold;color:#333333;">
                      ${f.productName}${f.verdict ? ` <span style="font-size:12px;font-weight:normal;color:#777777;">(${f.verdict})</span>` : ''}
                    </p>
                    <p style="margin:0;font-size:14px;color:#666666;line-height:1.5;">${f.flagReason}</p>
                  </td>
                </tr>`
					)
					.join('')
			: `
                <tr>
                  <td style="padding:12px 0;">
                    <p style="margin:0;font-size:14px;color:#999999;">No new flags in this period. 🎉</p>
                  </td>
                </tr>`

	const dashboardUrl = `${ADMIN_URL}/admin/verification`
	const generatedAt = new Date().toLocaleString('en-US', {
		timeZone: 'UTC',
		year: 'numeric',
		month: 'short',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
		hour12: false,
	})

	return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Daily summary: ${details.periodLabel}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f4f4;font-family:Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
    <tr>
      <td align="center" style="padding:40px 20px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0"
               style="background:#ffffff;border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,0.08);overflow:hidden;">

          <!-- Header -->
          <tr>
            <td style="padding:32px 40px;border-bottom:3px solid #1E88E5;text-align:center;">
              <h1 style="margin:0;font-size:24px;color:#333333;">Daily Summary Report</h1>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:40px;">
              <p style="margin:0 0 8px;font-size:14px;color:#777777;">Period</p>
              <p style="margin:0 0 20px;font-size:15px;color:#555555;">${details.periodLabel}</p>

              <p style="margin:0 0 8px;font-size:14px;color:#777777;">New flags</p>
              <p style="margin:0 0 24px;font-size:28px;font-weight:bold;color:#1E88E5;">${details.totalFlags}</p>

              <p style="margin:0 0 8px;font-size:14px;color:#777777;">Status breakdown</p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px;">
                <tr>
                  <td style="padding:8px 0;font-size:14px;color:#555555;">Pending</td>
                  <td style="padding:8px 0;font-size:14px;font-weight:bold;color:#333333;text-align:right;">${details.byStatus.pending}</td>
                </tr>
                <tr>
                  <td style="padding:8px 0;font-size:14px;color:#555555;">Approved</td>
                  <td style="padding:8px 0;font-size:14px;font-weight:bold;color:#333333;text-align:right;">${details.byStatus.approved}</td>
                </tr>
                <tr>
                  <td style="padding:8px 0;font-size:14px;color:#555555;">Dismissed</td>
                  <td style="padding:8px 0;font-size:14px;font-weight:bold;color:#333333;text-align:right;">${details.byStatus.dismissed}</td>
                </tr>
                <tr>
                  <td style="padding:8px 0;font-size:14px;color:#555555;">Other</td>
                  <td style="padding:8px 0;font-size:14px;font-weight:bold;color:#333333;text-align:right;">${details.byStatus.other}</td>
                </tr>
              </table>

              <p style="margin:0 0 8px;font-size:14px;color:#777777;">Recent flags</p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${topFlagsRows}
              </table>

              <table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0 8px;">
                <tr>
                  <td align="center" style="border-radius:6px;background-color:#008744;">
                    <a href="${dashboardUrl}"
                       style="display:inline-block;padding:13px 32px;font-size:15px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:6px;">
                      View in Dashboard
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin:24px 0 0;padding-top:24px;border-top:1px solid #eeeeee;font-size:13px;color:#999999;line-height:1.6;">
                You are receiving this because "Daily Summary Report" is enabled in Admin Settings.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:24px 40px;background-color:#f8f8f8;border-top:1px solid #eeeeee;text-align:center;">
              <p style="margin:0 0 6px;font-size:12px;color:#aaaaaa;">
                Generated ${generatedAt} UTC
              </p>
              <p style="margin:0;font-size:12px;color:#aaaaaa;">
                &copy; ${new Date().getFullYear()} OmniScan. All rights reserved.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

/**
 * Send the admin a monthly report of Halal logos that need re-verification.
 * Logos are considered overdue when last_checked_at is NULL or older than 30 days.
 * Gated by the `monthlyLogoCheck` admin setting.
 * Defensive: never throws, always returns an EmailResult.
 */
export async function sendMonthlyLogoCheckNotification(details: {
	overdueCount: number
	totalActive: number
	overdueLogos: { certifier: string; full_name: string; country: string | null; last_checked_at: Date | null }[]
}): Promise<EmailResult> {
	try {
		const settings = await getAdminSettings()
		if (!settings.monthlyLogoCheck) {
			return { success: false, error: 'disabled' }
		}

		const recipient = await resolveAdminRecipient()
		if (!recipient) {
			console.warn('[email] Monthly logo check skipped — no admin email configured.')
			return { success: false, error: 'no admin email' }
		}

		const { error } = await resend.emails.send({
			from: EMAIL_FROM,
			to: recipient.email,
			subject: `🔍 Monthly Halal Logo Check — ${details.overdueCount} logo(s) need verification`,
			html: buildMonthlyLogoCheckEmailHtml(details),
		})

		if (error) {
			console.error('[email] Resend API error (monthly logo check):', error)
			return { success: false, error: error.message }
		}

		console.log(`[email] Monthly logo check notification sent to ${recipient.email}`)
		return { success: true }
	} catch (err: any) {
		console.error('[email] Failed to send monthly logo check notification:', err)
		return { success: false, error: err?.message ?? 'Unknown error' }
	}
}

function buildMonthlyLogoCheckEmailHtml(details: {
	overdueCount: number
	totalActive: number
	overdueLogos: { certifier: string; full_name: string; country: string | null; last_checked_at: Date | null }[]
}): string {
	const logoRows = details.overdueLogos
		.map(
			(l) => `
      <tr>
        <td style="padding:10px 12px;border-bottom:1px solid #eeeeee;font-size:14px;color:#333333;font-weight:600;">${l.certifier}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #eeeeee;font-size:14px;color:#555555;">${l.full_name}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #eeeeee;font-size:14px;color:#555555;">${l.country ?? '—'}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #eeeeee;font-size:14px;color:#888888;">${l.last_checked_at ? new Date(l.last_checked_at).toISOString().slice(0, 10) : 'Never checked'}</td>
      </tr>`,
		)
		.join('')

	return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Monthly Halal Logo Check</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f4f4;font-family:Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
    <tr>
      <td align="center" style="padding:40px 20px;">
        <table role="presentation" width="640" cellpadding="0" cellspacing="0"
               style="background:#ffffff;border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,0.08);overflow:hidden;">
          <tr>
            <td style="padding:32px 40px;border-bottom:3px solid #05c450;text-align:center;">
              <h1 style="margin:0;font-size:24px;color:#333333;">🔍 Monthly Halal Logo Check</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:32px 40px;">
              <p style="margin:0 0 20px;font-size:15px;color:#555555;line-height:1.6;">
                This is your monthly reminder to verify that the Halal certification logos in your library are still valid and current.
              </p>
              <p style="margin:0 0 8px;font-size:14px;color:#777777;">Summary</p>
              <p style="margin:0 0 24px;font-size:17px;font-weight:bold;color:#333333;">
                ${details.overdueCount} of ${details.totalActive} active logo(s) need re-verification
              </p>
              ${details.overdueLogos.length > 0 ? `
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                     style="border:1px solid #eeeeee;border-radius:6px;overflow:hidden;margin-bottom:24px;">
                <thead>
                  <tr style="background:#f8f8f8;">
                    <th style="padding:10px 12px;text-align:left;font-size:12px;color:#999999;font-weight:600;text-transform:uppercase;letter-spacing:0.04em;">Code</th>
                    <th style="padding:10px 12px;text-align:left;font-size:12px;color:#999999;font-weight:600;text-transform:uppercase;letter-spacing:0.04em;">Full Name</th>
                    <th style="padding:10px 12px;text-align:left;font-size:12px;color:#999999;font-weight:600;text-transform:uppercase;letter-spacing:0.04em;">Country</th>
                    <th style="padding:10px 12px;text-align:left;font-size:12px;color:#999999;font-weight:600;text-transform:uppercase;letter-spacing:0.04em;">Last Checked</th>
                  </tr>
                </thead>
                <tbody>${logoRows}</tbody>
              </table>` : '<p style="color:#888888;font-size:14px;">All logos are up to date.</p>'}
              <p style="margin:0;padding-top:24px;border-top:1px solid #eeeeee;font-size:13px;color:#999999;line-height:1.6;">
                You are receiving this because "Monthly Logo Check" is enabled in Admin Settings.<br />
                Visit the Admin Portal → Manage Product Data → Halal Library to review and update logos.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 40px;background-color:#f8f8f8;border-top:1px solid #eeeeee;text-align:center;">
              <p style="margin:0;font-size:12px;color:#aaaaaa;">&copy; ${new Date().getFullYear()} OmniScan. All rights reserved.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}


/**
 * Send a 6-digit OTP to the user's current email as part of the self-service
 * email-change flow. The code is for identity verification only — no link.
 */
export async function sendEmailChangeCode(
	email: string,
	name: string,
	code: string,
): Promise<EmailResult> {
	try {
		const { error } = await resend.emails.send({
			from: EMAIL_FROM,
			to: email,
			subject: 'Your OmniScan email-change code',
			html: buildEmailChangeCodeHtml(name, code),
		})

		if (error) {
			console.error('[email] Resend API error (email-change code):', error)
			return { success: false, error: error.message }
		}

		console.log(`[email] Email-change code sent to ${email}`)
		return { success: true }
	} catch (err: any) {
		console.error('[email] Failed to send email-change code:', err)
		return { success: false, error: err?.message ?? 'Unknown error' }
	}
}

function buildEmailChangeCodeHtml(name: string, code: string): string {
	return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Your OmniScan email-change code</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f4f4;font-family:Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
    <tr>
      <td align="center" style="padding:40px 20px;">
        <table role="presentation" width="520" cellpadding="0" cellspacing="0"
               style="background:#ffffff;border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,0.08);overflow:hidden;">
          <tr>
            <td style="padding:32px 40px;border-bottom:3px solid #05c450;text-align:center;">
              <h1 style="margin:0;font-size:24px;color:#333333;">OmniScan</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:36px 40px;text-align:center;">
              <p style="margin:0 0 8px;font-size:16px;color:#555555;">Hi ${name},</p>
              <p style="margin:0 0 28px;font-size:15px;color:#555555;line-height:1.6;">
                Use the code below to verify your identity and change your email address.
                It expires in <strong>10 minutes</strong>.
              </p>
              <div style="display:inline-block;padding:16px 40px;background:#f0fdf4;border:2px solid #05c450;
                          border-radius:12px;font-size:36px;font-weight:700;letter-spacing:10px;color:#0f172a;">
                ${code}
              </div>
              <p style="margin:28px 0 0;font-size:13px;color:#9ca3af;">
                If you didn't request this, you can safely ignore this email.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 40px;background-color:#f8f8f8;border-top:1px solid #eeeeee;text-align:center;">
              <p style="margin:0;font-size:12px;color:#aaaaaa;">
                &copy; ${new Date().getFullYear()} OmniScan. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

/**
 * Send a branded clickable link to the user's current email so they can
 * verify identity before changing their email address.
 * Used by both the self-service flow and the admin-initiated flow.
 */
export async function sendEmailChangeLink(
	email: string,
	name: string,
	verifyUrl: string,
): Promise<EmailResult> {
	try {
		const { error } = await resend.emails.send({
			from: EMAIL_FROM,
			to: email,
			subject: 'Verify your email change',
			html: buildEmailChangeLinkHtml(name, verifyUrl),
		})

		if (error) {
			console.error('[email] Resend API error (email-change link):', error)
			return { success: false, error: error.message }
		}

		console.log(`[email] Email-change link sent to ${email}`)
		return { success: true }
	} catch (err: any) {
		console.error('[email] Failed to send email-change link:', err)
		return { success: false, error: err?.message ?? 'Unknown error' }
	}
}

function buildEmailChangeLinkHtml(name: string, verifyUrl: string): string {
	return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Verify your identity — OmniScan</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f4f4;font-family:Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
    <tr>
      <td align="center" style="padding:40px 20px;">
        <table role="presentation" width="520" cellpadding="0" cellspacing="0"
               style="background:#ffffff;border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,0.08);overflow:hidden;">
          <tr>
            <td style="padding:32px 40px;border-bottom:3px solid #05c450;text-align:center;">
              <h1 style="margin:0;font-size:24px;color:#333333;">OmniScan</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:36px 40px;text-align:center;">
              <p style="margin:0 0 8px;font-size:16px;color:#555555;">Hi ${name},</p>
              <p style="margin:0 0 28px;font-size:15px;color:#555555;line-height:1.6;">
                You have requested to change the email address on your OmniScan account.
                Click the button below to verify your new address.
              </p>
              <a href="${verifyUrl}"
                 style="display:inline-block;padding:14px 36px;background:#008744;color:#ffffff;
                        text-decoration:none;border-radius:8px;font-size:16px;font-weight:700;">
                Verify My Email
              </a>
              <p style="margin:28px 0 0;font-size:13px;color:#9ca3af;">
                This link expires in <strong>30 minutes</strong>.<br/>
                If you didn't request this, you can safely ignore this email.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 40px;background-color:#f8f8f8;border-top:1px solid #eeeeee;text-align:center;">
              <p style="margin:0;font-size:12px;color:#aaaaaa;">
                &copy; ${new Date().getFullYear()} OmniScan. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}
