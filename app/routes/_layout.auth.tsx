import { Outlet } from 'react-router'

import { AboutFooter } from '~/components/layouts/about-footer'
import { MaintenanceGate } from '~/components/layouts/maintenance-gate'

const Auth = () => {
  return (
    <main className="app-background relative flex min-h-dvh flex-col items-center justify-start pt-(--top-inset) md:justify-center [&_.text-destructive]:text-destructive-text">
      <MaintenanceGate>
        <div className="flex w-full justify-center px-4 pt-4 pb-3 md:px-6 md:pt-8">
          <Outlet />
        </div>
      </MaintenanceGate>
      <AboutFooter />
    </main>
  )
}

// Keeps the app's document (theme, language) when a page here fails.
export { ErrorPage as ErrorBoundary } from '~/components/pages/error'

export default Auth
