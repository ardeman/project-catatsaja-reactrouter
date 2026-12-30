import { Fragment, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router'
import { useEventListener, useMediaQuery } from 'usehooks-ts'

import { navPages, readStartPage } from '~/lib/constants/navigation'
import { useDocumentTitle } from '~/lib/hooks/use-document-title'
import { cn } from '~/lib/utils/shadcn'
import {
  isPanePath,
  leaveSplit,
  menuSide,
  otherPageName,
  otherSide,
  pageOfPath,
  sendSplitMessage,
  splitFrameName,
  TSplitMessage,
  splitSides,
  tallScreen,
  toPanePath,
  TSplitSide,
  withoutCreate,
} from '~/lib/utils/split-view'

import { Divider } from './divider'
import { PaneBar } from './pane-bar'
import { slidePanes } from './slide-panes'
import { useLeavePanes } from './use-leave-panes'
import { useSplitRatio } from './use-split-ratio'

// Two pages of the app at once: side by side on a wide screen, one above the
// other on a tall one. Each is a frame, so it has an address, scrolling and
// screen width of its own, as every page expects (docs/decisions.md).
//
// A frame loads again when it is moved in the document, losing what is typed
// in it. So swapping the panes only changes the order they are drawn in: the
// frames, and the state kept for each, stay under the side they started on,
// and `sideOf` tells where a frame is now (and which frame is at a side).
export const SplitPage = () => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParameters, setSearchParameters] = useSearchParams()
  const isTall = useMediaQuery(tallScreen)
  const container = useRef<HTMLDivElement>(null)
  const frames = useRef<Record<TSplitSide, HTMLIFrameElement | null>>({
    first: null,
    second: null,
  })
  const [paths, setPaths] = useState(() => {
    const startPage = readStartPage()
    const other = navPages.find((page) => page !== startPage) ?? 'tasks'
    return {
      first: toPanePath(searchParameters.get('first'), startPage),
      second: toPanePath(searchParameters.get('second'), other),
    }
  })
  // The newest paths, for two panes reporting before the next render.
  const latestPaths = useRef(paths)
  // A frame's address is set once; from then on the pane moves by itself.
  const [sources] = useState(paths)
  const [ratio, setRatio] = useSplitRatio()
  const [isDragging, setIsDragging] = useState(false)
  const [isSwapped, setIsSwapped] = useState(false)
  const swapButton = useRef<HTMLButtonElement>(null)
  const sideOf = (side: TSplitSide) => (isSwapped ? otherSide(side) : side)
  const open = (side: TSplitSide, path: string) => {
    const target = frames.current[side]?.contentWindow
    if (target) sendSplitMessage(target, { kind: 'split-open', path })
  }

  // What the menu links to opens in the pane under it.
  const { markReady, markLeft, isLeaving } = useLeavePanes(frames, (path) =>
    open(sideOf(menuSide(isTall)), path),
  )
  const [titles, setTitles] = useState<Partial<Record<TSplitSide, string>>>({})
  // "Trip plan | Tasks"; a pane still loading goes by its page's name.
  useDocumentTitle(
    splitSides
      .map((position) => {
        const side = sideOf(position)
        // Not every other page reports a title, so these go by their name.
        const other = otherPageName(paths[side])
        return other
          ? t(`navigation.${other}`)
          : (titles[side] ??
              t(`navigation.${pageOfPath(paths[side]) ?? 'notes'}`))
      })
      .join(' | '),
  )

  // Kept in the address, so a reload or a shared link shows the same.
  const keepInAddress = (hasSwapped: boolean) => {
    const { first, second } = latestPaths.current
    setSearchParameters(
      hasSwapped ? { first: second, second: first } : { first, second },
      { replace: true },
    )
  }

  useEventListener('message', (event: MessageEvent<TSplitMessage>) => {
    if (event.origin !== location.origin) return
    const side = splitSides.find(
      (name) => frames.current[name]?.contentWindow === event.source,
    )
    if (!side) return
    if (event.data.kind === 'split-left') markLeft(side)
    else if (event.data.kind === 'split-title') {
      const { title } = event.data
      setTitles((current) => ({ ...current, [side]: title }))
      return
    }
    if (event.data.kind !== 'split-path') return
    markReady(side)
    const { path } = event.data
    if (isLeaving() || !isPanePath(path) || latestPaths.current[side] === path)
      return
    latestPaths.current = { ...latestPaths.current, [side]: path }
    setPaths(latestPaths.current)
    keepInAddress(isSwapped)
  })

  const swap = () => {
    if (isLeaving()) return
    // Each pane keeps its size. Drawn at once, because the button is now in
    // the other pane's bar and the keyboard focus has to follow it.
    slidePanes(container.current, () =>
      flushSync(() => {
        setIsSwapped(!isSwapped)
        setRatio(100 - ratio)
      }),
    )
    swapButton.current?.focus()
    keepInAddress(!isSwapped)
  }

  const close = (side: TSplitSide) =>
    navigate(withoutCreate(paths[otherSide(side)]), {
      state: leaveSplit,
    })

  return (
    <div
      ref={container}
      className={cn(
        // Tab goes through the panes as they are drawn, where supported.
        'flex h-[calc(100dvh-var(--top-inset)-env(safe-area-inset-bottom))] w-full [reading-flow:flex-visual] md:h-dvh',
        isTall ? 'flex-col' : 'flex-row',
      )}
    >
      {splitSides.map((side) => {
        const position = sideOf(side)
        const isCorner = position === menuSide(isTall)
        return (
          <Fragment key={side}>
            {side === 'second' && (
              <Divider
                container={container}
                isTall={isTall}
                ratio={ratio}
                onChange={setRatio}
                onDragging={setIsDragging}
              />
            )}
            <section
              aria-label={t(`split.${position}`)}
              className={cn(
                // A short transition, so the line glides to where it catches.
                'flex min-h-0 min-w-0 basis-0 flex-col transition-[flex-grow] duration-100 ease-out motion-reduce:transition-none',
                // The divider between them has order 0.
                position === 'first' ? '-order-1' : 'order-1',
              )}
              style={{ flexGrow: position === 'first' ? ratio : 100 - ratio }}
            >
              <PaneBar
                path={paths[side]}
                isCorner={isCorner}
                isTall={isTall}
                swapRef={swapButton}
                hasSearchShortcut={position === 'first'}
                onOpen={(path) => open(side, path)}
                onSwap={swap}
                onClose={() => close(side)}
              />
              <iframe
                ref={(element) => {
                  frames.current[side] = element
                }}
                name={splitFrameName}
                title={t(`split.${position}`)}
                src={sources[side]}
                allow="clipboard-read; clipboard-write; microphone; camera; publickey-credentials-get"
                className={cn(
                  'min-h-0 w-full flex-1 border-0',
                  // Or the frame takes the pointer from the divider.
                  isDragging && 'pointer-events-none',
                )}
              />
            </section>
          </Fragment>
        )
      })}
    </div>
  )
}
