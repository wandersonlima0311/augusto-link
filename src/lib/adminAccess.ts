export const ADMIN_DOMAIN = 'grupovorp.com';

const AUTHORIZED_ADMIN_EMAILS: ReadonlySet<string> = new Set([
  'wanderson@grupovorp.com',
  'pedro.castro@grupovorp.com',
  'pedro.anderson@grupovorp.com',
]);

// Access is limited to explicitly authorized, verified Google identities.
export function isAuthorizedGoogleAccount(
  email: unknown,
  verified: unknown,
  signInProvider: unknown
): boolean {
  return verified === true
    && signInProvider === 'google.com'
    && typeof email === 'string'
    && AUTHORIZED_ADMIN_EMAILS.has(email.toLowerCase());
}
