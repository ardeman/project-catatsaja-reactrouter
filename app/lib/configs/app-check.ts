import type { FirebaseApp } from 'firebase/app'
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
} from 'firebase/app-check'

import { environment } from '~/lib/utils/environment'

// App Check: only this app (on its own domain) may call the services it is
// enforced for in the console (Authentication, Cloud Firestore and AI Logic).
// It starts from `firebase.ts` before Auth, so restoring a session on reload
// sends the token with `accounts:lookup`. Without that, Authentication
// refuses the request and the person is signed out. Development uses the
// registered token from .env, or prints a browser-specific one to register
// in Firebase.
export const startAppCheck = (firebase: FirebaseApp) => {
  const appCheckSiteKey = environment.VITE_APP_CHECK_SITE_KEY
  if (!appCheckSiteKey) return
  try {
    if (import.meta.env.DEV)
      Object.assign(globalThis, {
        FIREBASE_APPCHECK_DEBUG_TOKEN:
          environment.VITE_APP_CHECK_DEBUG_TOKEN || true,
      })
    initializeAppCheck(firebase, {
      provider: new ReCaptchaEnterpriseProvider(appCheckSiteKey),
      isTokenAutoRefreshEnabled: true,
    })
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Error initializing App Check:', error)
  }
}
