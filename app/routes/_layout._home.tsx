import { useSyncExternalStore } from 'react'
import { Outlet } from 'react-router'

import { BackButton } from '~/components/base/back-button'
import { LanguageSelector } from '~/components/base/language-selector'
import { AboutFooter } from '~/components/layouts/about-footer'
import { SplitPane } from '~/components/layouts/split-pane'
import { isSplitPane } from '~/lib/utils/split-view'

const neverChanges = () => () => {}

const Home = () => {
  // Read after hydration: these pages are drawn at build time.
  const isPane = useSyncExternalStore(neverChanges, isSplitPane, () => false)
  const page = (
    <main className="app-background relative flex min-h-dvh w-full flex-col items-center justify-center pt-(--top-inset)">
      <div className="glass-surface relative mx-4 mt-4 mb-3 w-[calc(100%-2rem)] max-w-2xl rounded-2xl border p-6 md:mt-8 md:p-8 [&_h1]:px-12">
        {/* Both corners line up with the first line of each page's title. */}
        <div className="absolute top-6 left-6 md:top-8 md:left-8">
          <BackButton />
        </div>
        <div className="absolute top-6 right-6 md:top-8 md:right-8">
          <LanguageSelector />
        </div>
        <Outlet />
      </div>
      {/* In a pane the account menu above has these links. */}
      {!isPane && <AboutFooter />}
    </main>
  )
  return isPane ? <SplitPane>{page}</SplitPane> : page
}

// Keeps the app's document (theme, language) when a page here fails.
export { ErrorPage as ErrorBoundary } from '~/components/pages/error'

export default Home
