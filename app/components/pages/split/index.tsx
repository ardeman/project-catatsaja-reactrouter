import { Fragment, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router'
import { useEventListener, useMediaQuery } from 'usehooks-ts'

import { useDocumentTitle } from '~/lib/hooks/use-document-title'
import { cn } from '~/lib/utils/shadcn'
import {
  pageOfPath,
  sendSplitMessage,
  splitFrameName,
  TSplitMessage,
  splitSides,
  toPanePath,
  TSplitSide,
  withoutCreate,
} from '~/lib/utils/split-view'

import { Divider } from './divider'
import { PaneBar } from './pane-bar'
import { useLeavePanes } from './use-leave-panes'
import { useSplitRatio } from './use-split-ratio'

// Two pages of the app at once: side by side on a wide screen, one above the
// other on a tall one. Each is a frame, so it has an address, scrolling and
// screen width of its own, as every page expects (docs/decisions.md).
export const SplitPage = () => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParameters, setSearchParameters] = useSearchParams()
  const isTall = useMediaQuery('(orientation: portrait)')
  const container = useRef<HTMLDivElement>(null)
  const frames = useRef<Record<TSplitSide, HTMLIFrameElement | null>>({
    first: null,
    second: null,
  })
  const [paths, setPaths] = useState(() => ({
    first: toPanePath(searchParameters.get('first'), 'notes'),
    second: toPanePath(searchParameters.get('second'), 'tasks'),
  }))
  // The newest paths, for two panes reporting before the next render.
  const latestPaths = useRef(paths)
  // A frame's address is set once; from then on the pane moves by itself.
  const [sources] = useState(paths)
  const [ratio, setRatio] = useSplitRatio()
  const [isDragging, setIsDragging] = useState(false)
  const { markReady, markLeft, isLeaving } = useLeavePanes(frames)
  const [titles, setTitles] = useState<Partial<Record<TSplitSide, string>>>({})
  // "Trip plan | Tasks"; a pane still loading goes by its page's name.
  useDocumentTitle(
    splitSides
      .map(
        (side) =>
          titles[side] ?? t(`navigation.${pageOfPath(paths[side]) ?? 'notes'}`),
      )
      .join(' | '),
  )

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
    if (isLeaving() || !pageOfPath(path) || latestPaths.current[side] === path)
      return
    latestPaths.current = { ...latestPaths.current, [side]: path }
    setPaths(latestPaths.current)
    // Kept in the address, so a reload or a shared link shows the same.
    setSearchParameters(latestPaths.current, { replace: true })
  })

  const open = (side: TSplitSide, path: string) => {
    const target = frames.current[side]?.contentWindow
    if (target) sendSplitMessage(target, { kind: 'split-open', path })
  }

  const close = (side: TSplitSide) =>
    navigate(withoutCreate(paths[side === 'first' ? 'second' : 'first']))

  return (
    <div
      ref={container}
      className={cn(
        'flex h-[calc(100dvh-var(--top-inset)-env(safe-area-inset-bottom))] w-full md:h-dvh',
        isTall ? 'flex-col' : 'flex-row',
      )}
    >
      {splitSides.map((side) => (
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
            aria-label={t(`split.${side}`)}
            className="flex min-h-0 min-w-0 basis-0 flex-col"
            style={{ flexGrow: side === 'first' ? ratio : 100 - ratio }}
          >
            <PaneBar
              path={paths[side]}
              isCorner={side === (isTall ? 'first' : 'second')}
              hasSearchShortcut={side === 'first'}
              onOpen={(path) => open(side, path)}
              onClose={() => close(side)}
            />
            <iframe
              ref={(element) => {
                frames.current[side] = element
              }}
              name={splitFrameName}
              title={t(`split.${side}`)}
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
      ))}
    </div>
  )
}
