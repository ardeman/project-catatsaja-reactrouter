import i18next, { use as i18nextUse } from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import {
  PropsWithChildren,
  startTransition,
  StrictMode,
  useEffect,
} from 'react'
import { hydrateRoot } from 'react-dom/client'
import { I18nextProvider, initReactI18next } from 'react-i18next'
import { HydratedRouter } from 'react-router/dom'

import { listenForInstallPrompt } from './lib/hooks/use-install-app'
import { listenForErrors, reportError } from './lib/utils/report-error'
import i18n from './localization/i18n'
import { resources } from './localization/resource'

const LANGUAGE_COOKIE = 'i18next'

const readLanguageCookie = () =>
  document.cookie
    .split(';')
    .map((cookie) => cookie.trim().split('='))
    .find(([name]) => name === LANGUAGE_COOKIE)?.[1]

// Switches to the saved language once hydration is done.
const SavedLanguage = (
  properties: PropsWithChildren<{ language?: string }>,
) => {
  const { language, children } = properties
  useEffect(() => {
    if (language && language !== i18next.language) {
      void i18next.changeLanguage(language)
    }
  }, [language])
  return children
}

listenForErrors()
listenForInstallPrompt()

// Offline start and the full install experience; production builds only, so
// development always loads fresh files.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const register = () => void navigator.serviceWorker.register('/sw.js')
  // This script is loaded dynamically, often after the page's load event.
  if (document.readyState === 'complete') register()
  else addEventListener('load', register, { once: true })
}

async function hydrate() {
  // Public pages and the startup loading screen contain build-time text.
  // Hydrate in the HTML language, then apply the person's saved language.
  const savedLanguage = readLanguageCookie()
  const pageLanguage = document.documentElement.lang || undefined

  await i18nextUse(initReactI18next) // Tell i18next to use the react-i18next plugin
    .use(LanguageDetector) // Setup a client-side language detector
    .init({
      ...i18n, // spread the configuration
      resources,
      ...(pageLanguage && { lng: pageLanguage }),
      detection: {
        // The language the person chose (saved in a cookie), else the page's
        // `<html lang>`.
        order: ['cookie', 'htmlTag'],
        caches: ['cookie'],
        lookupCookie: 'i18next',
        cookieMinutes: 60 * 24 * 365, // 1 year
      },
    })

  startTransition(() => {
    hydrateRoot(
      document,
      <I18nextProvider i18n={i18next}>
        <StrictMode>
          <SavedLanguage language={savedLanguage}>
            <HydratedRouter
              onError={(error) => void reportError(error, 'page')}
            />
          </SavedLanguage>
        </StrictMode>
      </I18nextProvider>,
    )
  })
}

if (typeof requestIdleCallback === 'function') {
  requestIdleCallback(hydrate)
} else {
  // Safari doesn't support requestIdleCallback
  // https://caniuse.com/requestidlecallback
  setTimeout(hydrate, 1)
}
