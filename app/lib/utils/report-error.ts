import type { TErrorSource } from '~/lib/types/error-report'
import { environment } from '~/lib/utils/environment'
import { toErrorReport } from '~/lib/utils/error-report'

// A page that fails over and over must not send a report each time.
const MAX_REPORTS = 5
const sent = new Set<string>()

// Reports an error from a production build. It must never throw or show
// anything: the person already has a problem.
export const reportError = async (error: unknown, source: TErrorSource) => {
  if (!import.meta.env.PROD) return
  try {
    const report = toErrorReport(error, {
      source,
      pathname: location.pathname,
      origin: location.origin,
      userAgent: navigator.userAgent,
      build: environment.VITE_BUILD_ID,
    })
    if (!report) return
    // The same error can arrive twice, from the router and the window.
    const key = [report.name, report.code, ...report.frames].join(' ')
    if (sent.has(key) || sent.size >= MAX_REPORTS) return
    sent.add(key)
    // Loaded only now, so pages without errors don't download it.
    const { sendErrorReport } = await import('~/apis/error-report')
    await sendErrorReport(report)
  } catch {
    // Offline, or refused: the report is dropped.
  }
}

export const listenForErrors = () => {
  addEventListener('error', (event) => {
    void reportError(event.error, 'background')
  })
  addEventListener('unhandledrejection', (event) => {
    void reportError(event.reason, 'background')
  })
}
