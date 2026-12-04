// Shared strict email format validation.
//
// The KNOWN_TLDS regex is the same one used on the Registration page
// (RegisterPage.vue). The DOMAIN ALLOWLIST (gmail/outlook/hotmail/yahoo)
// applies ONLY to registration — email-change flows accept any domain
// (corporate, university, etc.) as long as the format is valid.

export const KNOWN_TLDS =
	'com|org|net|edu|gov|mil|int|info|biz|name|pro|' +
	'app|dev|io|ai|co|me|tv|cc|online|store|' +
	'us|uk|ca|au|de|fr|jp|cn|br|in|mx|ph|sg|nz|za|' +
	'ng|ke|pk|bd|id|my|th|vn|' +
	'es|it|nl|pl|se|no|fi|dk|be|ch|at|ru|tr|' +
	'sa|ae|eg|il|ar|cl|pe|ve'

/** Strict format regex — registration and email-change flows. */
export const STRICT_EMAIL_RE = new RegExp(
	`^[^\\s@]+@[^\\s@]+(\\.[^\\s@]+)*\\.(${KNOWN_TLDS})$`,
	'i',
)

export const EMAIL_MAX_LENGTH = 50
export const EMAIL_LOCAL_MAX_LENGTH = 30

/** Registration-only domain allowlist. */
export const ALLOWED_DOMAINS = ['gmail.com', 'outlook.com', 'hotmail.com', 'yahoo.com']

export function isAllowedEmailDomain(emailStr: string): boolean {
	if (!emailStr || !emailStr.includes('@')) return false
	const domain = emailStr.split('@').pop()?.toLowerCase()
	return domain ? ALLOWED_DOMAINS.includes(domain) : false
}

/**
 * Strict email format validation for email-change flows:
 * TLD regex + total length <= 50 + local part <= 30 + domain allowlist.
 * (Same as registration — only gmail/outlook/hotmail/yahoo accepted.)
 */
export function isValidChangeEmail(emailStr: string): boolean {
	if (!emailStr) return false
	if (emailStr.length > EMAIL_MAX_LENGTH) return false
	const localPart = emailStr.split('@')[0] ?? ''
	if (localPart.length > EMAIL_LOCAL_MAX_LENGTH) return false
	return STRICT_EMAIL_RE.test(emailStr) && isAllowedEmailDomain(emailStr)
}

/**
 * Registration validation: same rules — strict format + domain allowlist.
 */
export function isValidRegistrationEmail(emailStr: string): boolean {
	return isValidChangeEmail(emailStr)
}
