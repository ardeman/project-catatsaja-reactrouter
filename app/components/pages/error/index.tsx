import { RotateCw, TriangleAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Links, Meta, Scripts } from 'react-router'

import { Button } from '~/components/ui/button'
import { ThemeProvider } from '~/lib/contexts/theme'
import { useDocumentTitle } from '~/lib/hooks/use-document-title'

// Shown when a page stops working. It uses as little of the app as it can:
// whatever failed may be something the app shares. Both ways out load the
// page again instead of navigating inside the app that failed; "/" leads
// signed-in people to their start page (ThemeHead).
export const ErrorPage = () => {
  const { t } = useTranslation()
  useDocumentTitle(t('errorPage.title'))

  return (
    <main className="app-background flex min-h-dvh w-full flex-col items-center justify-center px-4 py-12">
      <div
        role="alert"
        className="glass-surface grid w-full max-w-md justify-items-center gap-6 rounded-2xl border p-6 text-center md:p-10"
      >
        <TriangleAlert
          aria-hidden="true"
          className="size-14 text-primary"
        />
        <div className="grid gap-2">
          <h1 className="text-2xl font-semibold text-balance">
            {t('errorPage.title')}
          </h1>
          <p className="text-balance text-muted-foreground">
            {t('errorPage.description')}
          </p>
        </div>
        <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:justify-center">
          <Button
            asChild
            variant="outline"
            className="glass-surface"
          >
            <a href="/">{t('errorPage.home')}</a>
          </Button>
          <Button
            className="glass-surface glass-primary gap-2 border"
            onClick={() => location.reload()}
          >
            <RotateCw className="size-4" />
            {t('errorPage.reload')}
          </Button>
        </div>
        <p className="text-xs text-balance text-muted-foreground">
          {t('errorPage.privacy')}
        </p>
      </div>
    </main>
  )
}

// For an error the root layout can't survive: it replaces the whole
// document, so it brings its own, and ThemeProvider puts the saved theme
// and text size back on it.
export const ErrorDocument = () => {
  const { i18n } = useTranslation()

  return (
    <html
      lang={i18n.language}
      dir={i18n.dir()}
      suppressHydrationWarning
    >
      <head>
        <meta charSet="utf-8" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover"
        />
        <Meta />
        <Links />
      </head>
      <body>
        <ThemeProvider>
          <ErrorPage />
        </ThemeProvider>
        <Scripts />
      </body>
    </html>
  )
}
