export const protectedPages = new Set([
  '/notes',
  '/tasks',
  '/finances',
  '/health',
  '/settings',
  '/split',
  '/find-account',
  '/manage-site',
  // Old staff paths, redirected to the ones above.
  '/admin',
  '/owner',
])

export const authPages = new Set(['/', '/auth'])

// Opened from account emails, also by someone signed in (verifying or
// changing their email), so it isn't left for the start page like the rest
// of `/auth`.
export const authActionPage = '/auth/action'

// Pages that don't depend on the signed-in user, so they render without
// waiting for Firebase Auth (the landing page is also rendered at build time).
export const publicPages = new Set([
  '/',
  '/about',
  '/help',
  '/privacy',
  '/terms',
  '/changelog',
])
