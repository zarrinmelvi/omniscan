import { defineEventHandler, getQuery, sendRedirect } from 'h3'
import jwt from 'jsonwebtoken'
import { randomUUID } from 'crypto'
import { prisma } from '../../../lib/prisma'
import {
    GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI,
    GOOGLE_TOKEN_URL, GOOGLE_USERINFO_URL,
    OAUTH_FRONTEND_SUCCESS, OAUTH_FRONTEND_FAILURE, OAUTH_FRONTEND_REGISTER, isGoogleOAuthConfigured,
} from '../../../lib/oauth'
import { parseGoogleState } from '../../../lib/google-intent'
import { logAuditEvent } from '../../../lib/audit-logger'
import { fetchGoogleAvatarAsDataUri } from '../../../lib/google-avatar'

const JWT_SECRET = process.env.JWT_SECRET
const TOKEN_EXPIRY = '7d'

interface GoogleUserInfo {
    id: string
    email: string
    verified_email: boolean
    name?: string
    given_name?: string
    family_name?: string
    picture?: string
}

export default defineEventHandler(async (event) => {
    if (!isGoogleOAuthConfigured() || !JWT_SECRET) {
        return sendRedirect(event, `${OAUTH_FRONTEND_FAILURE}?oauth_error=not_configured`)
    }

    const query = getQuery(event)
    const code = typeof query.code === 'string' ? query.code : null
    if (query.error || !code) {
        return sendRedirect(event, `${OAUTH_FRONTEND_FAILURE}?oauth_error=denied`)
    }

    try {
        // 1. Exchange authorization code for tokens
        const tokenRes = await $fetch<{ access_token: string; id_token: string }>(GOOGLE_TOKEN_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
                code,
                client_id: GOOGLE_CLIENT_ID,
                client_secret: GOOGLE_CLIENT_SECRET,
                redirect_uri: GOOGLE_REDIRECT_URI,
                grant_type: 'authorization_code',
            }).toString(),
        })

        // 2. Fetch the Google profile
        const profile = await $fetch<GoogleUserInfo>(GOOGLE_USERINFO_URL, {
            headers: { Authorization: `Bearer ${tokenRes.access_token}` },
        })

        if (!profile.email || !profile.verified_email) {
            return sendRedirect(event, `${OAUTH_FRONTEND_FAILURE}?oauth_error=email_unverified`)
        }

        const email = profile.email.toLowerCase()
        const firstName = profile.given_name?.trim() || profile.name?.split(' ')[0] || 'User'
        const lastName = profile.family_name?.trim() || profile.name?.split(' ').slice(1).join(' ') || ''

        // Parse the OAuth state up front so the intent is known before the
        // user lookup. The four intent × existence scenarios must be decided
        // here, in this order:
        //   LOGIN   + exists    → log in, redirect home
        //   LOGIN   + missing   → /login?oauth_error=account_not_found
        //   REGISTER+ exists    → /login?oauth_error=account_exists
        //   REGISTER+ missing   → /register?oauth_pending=<30-min JWT>
        const { mobile: stateMobile, intent } = parseGoogleState(query.state)

        // 3. Find existing user.
        // Primary: look up by Google Provider ID so a user who changed their
        // OmniScan email is still found even though Google reports the original address.
        // Fallback: look up by email, but ONLY to detect account conflicts on the
        // register path. On the login path the email fallback is intentionally not
        // used — a user who disconnected Google (oauth_provider = null) must not be
        // re-linked and re-authenticated silently.
        let user = await prisma.user.findFirst({
            where: { oauth_provider: 'google', oauth_provider_id: profile.id, deleted_at: null },
        })

        if (!user && intent === 'register') {
            // For register: also check by email so we can detect an existing account.
            user = await prisma.user.findUnique({ where: { email } }) ?? null
        }

        if (!user) {
            if (intent === 'register') {
                // Scenario 4: REGISTER + no user — hand the frontend a
                // short-lived pending registration token (same shape as
                // /api/auth/google/verify) so the Register page can
                // pre-fill the Google profile and complete sign-up.
                const pendingToken = jwt.sign(
                    {
                        type: 'google_pending',
                        email,
                        firstName,
                        lastName,
                        googleId: profile.id,
                        picture: profile.picture ?? null,
                    },
                    JWT_SECRET!,
                    { expiresIn: '30m' }
                )

                return sendRedirect(event, `${OAUTH_FRONTEND_REGISTER}?oauth_pending=${encodeURIComponent(pendingToken)}`)
            }

            // Scenario 2: LOGIN + no user — check if the account exists but
            // has Google disconnected. Show a distinct error so the user knows
            // to sign in with email/password instead.
            const disconnectedUser = await prisma.user.findFirst({
                where: { email, oauth_provider: null, deleted_at: null },
                select: { id: true },
            })
            if (disconnectedUser) {
                return sendRedirect(event, `${OAUTH_FRONTEND_FAILURE}?oauth_error=google_disconnected`)
            }

            // No account at all — back to the login page with a clear error.
            // No auto-redirect to /register; the user must consciously click "sign up".
            return sendRedirect(event, `${OAUTH_FRONTEND_FAILURE}?oauth_error=account_not_found`)
        }

        if (intent === 'register') {
            // Scenario 3: REGISTER + user already exists — force them through
            // the Login flow. No session issued, no account updates.
            return sendRedirect(event, `${OAUTH_FRONTEND_FAILURE}?oauth_error=account_exists`)
        }

        // Scenario 1: LOGIN + existing user — proceed with login
        // Link the Google identity if this account was previously password-only
        if (!user.oauth_provider) {
            await prisma.user.update({
                where: { id: user.id },
                data: { oauth_provider: 'google', oauth_provider_id: profile.id, email_verified: true },
            })
        }
        // Import the Google profile photo only when the user has no photo yet,
        // so a photo they set themselves is never overwritten.
        if (!user.avatar_base64 && profile.picture) {
            const avatar = await fetchGoogleAvatarAsDataUri(profile.picture)
            if (avatar) {
                await prisma.user.update({ where: { id: user.id }, data: { avatar_base64: avatar } }).catch(() => {})
            }
        }
        // Returning ARCHIVED users within the grace period are restored to ACTIVE
        await prisma.user.updateMany({
            where: { id: user.id, status: 'ARCHIVED' },
            data: { status: 'ACTIVE', archived_at: null, inactivity_warning_sent_at: null, last_active: new Date() },
        }).catch(() => {})
        await prisma.user.update({ where: { id: user.id }, data: { last_active: new Date(), inactivity_warning_sent_at: null } }).catch(() => {})

        await logAuditEvent({
            event_type: 'LOGIN',
            entity: 'User',
            entity_id: user.id,
            triggered_by_user_id: user.id,
            summary: `User ${email} logged in via Google OAuth`,
        })

        // 4. Issue the same JWT shape as the normal login endpoint
        const sessionToken = randomUUID()
        await prisma.user.update({ where: { id: user.id }, data: { session_token: sessionToken } })
        const token = jwt.sign({ userId: user.id, email: user.email, sid: sessionToken }, JWT_SECRET, { expiresIn: TOKEN_EXPIRY })

        // 5. Redirect to native app scheme if state/query specifies mobile, or fallback to frontend success
        const isMobile = stateMobile || query.platform === 'android'
        if (isMobile) {
            return sendRedirect(event, `io.ionic.starter://google-auth-callback?oauth_token=${encodeURIComponent(token)}`)
        }

        // Web frontend redirect
        return sendRedirect(event, `${OAUTH_FRONTEND_SUCCESS}?oauth_token=${encodeURIComponent(token)}`)
    } catch (err) {
        console.error('Google OAuth callback error:', err)
        return sendRedirect(event, `${OAUTH_FRONTEND_FAILURE}?oauth_error=server_error`)
    }
})