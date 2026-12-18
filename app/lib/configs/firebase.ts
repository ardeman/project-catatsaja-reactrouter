import { FirebaseApp, initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth, Auth } from 'firebase/auth'
import i18next from 'i18next'

import { startAppCheck } from '~/lib/configs/app-check'
import { environment } from '~/lib/utils/environment'

// Development against the local emulators: a `demo-` project id, which can
// never reach a real Firebase project.
export const useEmulators =
  import.meta.env.DEV && environment.VITE_USE_EMULATORS === 'true'

const firebaseConfig = {
  apiKey: environment.VITE_FIREBASE_API_KEY,
  authDomain: environment.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: useEmulators
    ? 'demo-catatsaja'
    : environment.VITE_FIREBASE_PROJECT_ID,
  storageBucket: environment.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: environment.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: environment.VITE_FIREBASE_APP_ID,
  measurementId: environment.VITE_FIREBASE_MEASUREMENT_ID,
}

// Initialize Firebase app and services
let firebase: FirebaseApp | null = null
let auth: Auth | null = null

// Ensure that Firebase is only initialized on the client side
if (typeof window !== 'undefined') {
  try {
    firebase = initializeApp(firebaseConfig)
    // Before Auth: restoring a session calls Authentication, which refuses
    // the request without an App Check token and signs the person out.
    if (!useEmulators) startAppCheck(firebase)
    auth = getAuth(firebase)
    // Firebase's emails (verification, password reset, email change) go out
    // in the app's language, not the console's template language.
    const syncAuthLanguage = (language?: string) => {
      if (auth && language) auth.languageCode = language
    }
    syncAuthLanguage(i18next.language)
    i18next.on('languageChanged', syncAuthLanguage)
    // On the host the page came from, so a phone on the same network can
    // test against this computer's emulators too.
    if (useEmulators)
      connectAuthEmulator(auth, `http://${location.hostname}:9099`, {
        disableWarnings: true,
      })

    // Async function to initialize Analytics if supported
    const initializeAnalytics = async () => {
      try {
        const { getAnalytics, isSupported } = await import('firebase/analytics')
        const supported = await isSupported()
        if (supported) {
          getAnalytics(firebase!)
        }
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error('Error initializing Firebase Analytics:', error)
      }
    }

    if (!useEmulators) void initializeAnalytics() // Call the async function
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Error initializing Firebase app:', error)
  }
}

export { auth, firebase }
