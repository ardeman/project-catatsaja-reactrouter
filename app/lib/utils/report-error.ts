import type { TErrorReport, TErrorSource } from '~/lib/types/error-report'
import { environment } from '~/lib/utils/environment'
import { toErrorReport } from '~/lib/utils/error-report'

// A page that fails over and over must not send a report each time.
const MAX_REPORTS = 5
// Tries per report, so one the server keeps refusing doesn't stay forever.
const MAX_TRIES = 4
// How long a page that starts well has before old reports are sent.
const START_DELAY = 5000
const storageKey = 'error-reports'

type TWaiting = { report: TErrorReport; tries: number }

const sent = new Set<string>()

// Reports wait in this browser until the server has them. A crash that
// replaces the whole document also removes the widget App Check gets its
// token with, so that report is refused; it goes out on the next load.
const readWaiting = (): TWaiting[] => {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    return Array.isArray(saved) ? (saved as TWaiting[]) : []
  } catch {
    return []
  }
}

const saveWaiting = (waiting: TWaiting[]) => {
  try {
    if (waiting.length > 0)
      localStorage.setItem(
        storageKey,
        JSON.stringify(waiting.slice(-MAX_REPORTS)),
      )
    else localStorage.removeItem(storageKey)
  } catch {
    // Storage blocked: only this page's try counts.
  }
}

const state = { isSending: false }

const sendWaiting = async () => {
  if (state.isSending || !navigator.onLine) return
  state.isSending = true
  try {
    const waiting = readWaiting()
    if (waiting.length === 0) return
    // Loaded only now, so pages without errors don't download it.
    const { sendErrorReport } = await import('~/apis/error-report')
    for (const { report } of waiting) {
      const isSame = (other: TWaiting) =>
        JSON.stringify(other.report) === JSON.stringify(report)
      let isDone = false
      try {
        await sendErrorReport(report)
        isDone = true
      } catch {
        // Kept for the next load, until its tries run out.
      }
      // Read again: another error may have been added meanwhile.
      saveWaiting(
        readWaiting().flatMap((other) => {
          if (!isSame(other)) return other
          const tries = other.tries + 1
          return isDone || tries >= MAX_TRIES ? [] : { ...other, tries }
        }),
      )
    }
  } catch {
    // The sending code didn't load: tried again on the next load.
  } finally {
    state.isSending = false
  }
}

// Reports an error from a production build. It must never throw or show
// anything: the person already has a problem.
export const reportError = (error: unknown, source: TErrorSource) => {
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
    saveWaiting([...readWaiting(), { report, tries: 0 }])
    void sendWaiting()
  } catch {
    // Nothing to do about an error that can't be described.
  }
}

export const listenForErrors = () => {
  addEventListener('error', (event) => {
    reportError(event.error, 'background')
  })
  addEventListener('unhandledrejection', (event) => {
    reportError(event.reason, 'background')
  })
  if (import.meta.env.PROD) setTimeout(() => void sendWaiting(), START_DELAY)
}
