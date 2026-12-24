import type { TErrorReport, TErrorSource } from '~/lib/types/error-report'

// Turns an error into a report that can't hold what someone wrote. An
// error's message is never read into it: messages can quote content (a JSON
// parse error shows the text it failed on). Only its kind, where in the
// app's own files it happened, and the page's pattern (never an item's id)
// are kept. No imports that need the browser, so the tests run it in Node.

const MAX_FRAMES = 12

// Expected without a connection or when someone leaves: nothing to fix.
const ignoredCodes = new Set([
  'unavailable',
  'cancelled',
  'functions/unavailable',
  'auth/network-request-failed',
  'installations/app-offline',
  'appCheck/fetch-network-error',
])

const knownSegments = new Set([
  'notes',
  'tasks',
  'finances',
  'health',
  'settings',
  'account',
  'currency',
  'create',
  'trash',
  'feedback',
  'referral',
  'find-account',
  'manage-site',
  'admin',
  'owner',
  'auth',
  'action',
  'sign-in',
  'sign-up',
  'forgot-password',
  'about',
  'help',
  'privacy',
  'terms',
  'changelog',
])

// "/notes/abc123" → "/notes/:id": anything that isn't one of the app's own
// words is hidden.
export const toPagePattern = (pathname: string) =>
  `/${pathname
    .split('/')
    .filter(Boolean)
    .slice(0, 4)
    .map((segment) => (knownSegments.has(segment) ? segment : ':id'))
    .join('/')}`

const nameOf = (error: unknown) => {
  const name = error instanceof Error ? error.name : ''
  return /^[A-Za-z]{1,40}$/.test(name) ? name : 'Error'
}

const codeOf = (error: unknown) => {
  if (typeof error !== 'object' || error === null) return
  const { code, status } = error as { code?: unknown; status?: unknown }
  if (typeof code === 'string' && /^[a-z][A-Za-z/-]{0,59}$/.test(code))
    return code
  // An error response of the router.
  if (typeof status === 'number') return `http/${status}`
  if (!(error instanceof Error)) return
  // The two messages worth telling apart, reduced to a fixed code.
  const react = /^Minified React error #(\d{1,4});/.exec(error.message)
  if (react) return `react/${react[1]}`
  if (
    /dynamically imported module|Importing a module script failed/.test(
      error.message,
    )
  )
    return 'app/file-not-loaded'
}

// "assets/note-detail-Ab12.js:1:2345" for each line of the stack that is one
// of the app's files; the rest (the message, extensions) is dropped.
const framesOf = (error: unknown, origin: string) => {
  if (!(error instanceof Error) || typeof error.stack !== 'string') return []
  const frames: string[] = []
  for (const line of error.stack.split('\n')) {
    const start = line.lastIndexOf(`${origin}/assets/`)
    if (start === -1) continue
    const frame = /^assets\/[\w.-]{1,100}\.js:\d{1,7}:\d{1,7}(?=\)?$)/.exec(
      line.slice(start + origin.length + 1).trim(),
    )
    if (frame) frames.push(frame[0])
    if (frames.length === MAX_FRAMES) break
  }
  return frames
}

// "Chrome 141, Android": enough to reproduce, too coarse to tell people apart.
export const toBrowser = (userAgent: string) => {
  const families: [string, RegExp][] = [
    ['Edge', /Edg(?:A|iOS)?\/(\d+)/],
    ['Samsung Internet', /SamsungBrowser\/(\d+)/],
    ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/],
    ['Chrome', /(?:Chrome|CriOS)\/(\d+)/],
    ['Safari', /Version\/(\d+).*Safari/],
  ]
  const systems: [string, RegExp][] = [
    ['Android', /Android/],
    ['iOS', /iPhone|iPad/],
    ['macOS', /Macintosh/],
    ['Windows', /Windows/],
    ['Linux', /Linux/],
  ]
  let browser = 'Other'
  for (const [name, pattern] of families) {
    const version = pattern.exec(userAgent)?.[1]
    if (!version) continue
    browser = `${name} ${version}`
    break
  }
  const system = systems.find(([, pattern]) => pattern.test(userAgent))?.[0]
  return `${browser}, ${system ?? 'Other'}`
}

// Undefined when there is nothing to act on: an expected failure, or an
// error outside the app's own files (a browser extension) that no page
// stopped for.
export const toErrorReport = (
  error: unknown,
  context: {
    source: TErrorSource
    pathname: string
    origin: string
    userAgent: string
    build: string
  },
): TErrorReport | undefined => {
  const code = codeOf(error)
  // Analytics fails for everyone with an ad blocker, and nothing depends on it.
  if (code && (ignoredCodes.has(code) || code.startsWith('analytics/'))) return
  const name = nameOf(error)
  if (name === 'AbortError') return
  const frames = framesOf(error, context.origin)
  if (context.source === 'background' && frames.length === 0) return
  return {
    source: context.source,
    name,
    ...(code && { code }),
    frames,
    page: toPagePattern(context.pathname),
    browser: toBrowser(context.userAgent),
    build: context.build,
  }
}
