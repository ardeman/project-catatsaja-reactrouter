import { navPages, TNavPage } from '~/lib/constants/navigation'

// Split view (`/split?first=…&second=…`) shows two pages of the app at once,
// each in a frame of its own. This is what the page and its frames share.

export const splitPath = '/split'

export const splitSides = ['first', 'second'] as const

export type TSplitSide = (typeof splitSides)[number]

// The name of the frames, by which the app knows it runs inside one.
export const splitFrameName = 'split-pane'

export type TSplitMessage =
  // From a pane: the page it shows now, and that its page is closed with
  // everything typed kept.
  | { kind: 'split-path'; path: string }
  | { kind: 'split-left' }
  // From a pane: its page's title, for the browser tab.
  | { kind: 'split-title'; title: string }
  // To a pane: open this page, and close the page.
  | { kind: 'split-open'; path: string }
  | { kind: 'split-leave' }

export const isSplitPane = () =>
  typeof document !== 'undefined' &&
  window.name === splitFrameName &&
  frameElement !== null

export const sendSplitMessage = (target: Window, message: TSplitMessage) =>
  target.postMessage(message, location.origin)

export const pageOfPath = (path: string) =>
  navPages.find((page) => page === path.split(/[/?#]/, 2)[1])

// Only the main pages and their items open in a pane; the address can hold
// anything.
export const toPanePath = (path: string | null, fallback: TNavPage) =>
  path?.startsWith('/') && pageOfPath(path) ? path : `/${fallback}`

// The path to come back to: a new item is saved on leaving, so its empty
// form would only open once more.
export const withoutCreate = (path: string) =>
  path.replace(/\/create(?=$|[?#])/, '')

// The address that opens split view with the current page first.
export const splitLink = (pathname: string) => {
  const first = withoutCreate(toPanePath(pathname, 'notes'))
  const second = navPages.find((page) => page !== pageOfPath(first))
  return `${splitPath}?${new URLSearchParams({ first, second: `/${second}` })}`
}
