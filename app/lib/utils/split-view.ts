import { navPages, orderNavPages, TNavPage } from '~/lib/constants/navigation'

// Split view (`/split?first=…&second=…`) shows two pages of the app at once,
// each in a frame of its own. This is what the page and its frames share.

export const splitPath = '/split'

export const splitSides = ['first', 'second'] as const

export type TSplitSide = (typeof splitSides)[number]

export const otherSide = (side: TSplitSide): TSplitSide =>
  side === 'first' ? 'second' : 'first'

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

// The other pages a pane can show, from the account menu, with their name's
// key under `navigation`. The public pages (About, Changelog) aren't part of
// the app itself: split view opens them in a new tab.
const otherPages = {
  settings: 'settings',
  referral: 'referral',
  feedback: 'reportIssues',
  trash: 'trash',
  'find-account': 'admin',
  'manage-site': 'owner',
} as const

export const otherPageName = (path: string) => {
  const page = path.split(/[/?#]/, 2)[1]
  return Object.hasOwn(otherPages, page)
    ? otherPages[page as keyof typeof otherPages]
    : undefined
}

// Whether a pane may show this path; the address can hold anything.
export const isPanePath = (path: string) =>
  path.startsWith('/') && !!(pageOfPath(path) ?? otherPageName(path))

export const toPanePath = (path: string | null, fallback: TNavPage) =>
  path && isPanePath(path) ? path : `/${fallback}`

// The panes are stacked on a tall screen.
export const tallScreen = '(orientation: portrait)'

// The pane with the notifications and the account menu above it, in the
// screen's top right corner. What they link to opens there.
export const menuSide = (isTall: boolean): TSplitSide =>
  isTall ? 'first' : 'second'

// Given to a navigation that closes split view instead of opening its page
// in the menu's pane.
export const leaveSplit = { leaveSplit: true }

// The path to come back to: a new item is saved on leaving, so its empty
// form would only open once more.
export const withoutCreate = (path: string) =>
  path.replace(/\/create(?=$|[?#])/, '')

// The address that opens split view: the current page first and the
// person's start page beside it, or the next page in their menu when the
// start page is already first. Settings and the like go to the menu's pane.
export const splitLink = (
  pathname: string,
  startPage: TNavPage,
  isTall: boolean,
  order?: readonly string[],
) => {
  const current = withoutCreate(toPanePath(pathname, startPage))
  const other = [startPage, ...orderNavPages(order)].find(
    (page) => page !== pageOfPath(current),
  )
  const isCurrentFirst = !otherPageName(current) || menuSide(isTall) === 'first'
  const panes = isCurrentFirst
    ? { first: current, second: `/${other}` }
    : { first: `/${other}`, second: current }
  return `${splitPath}?${new URLSearchParams(panes)}`
}
