import {
  MouseEvent,
  PointerEvent,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate } from 'react-router'

import { navs } from '~/lib/constants/navigation'
import { useGetDueBills } from '~/lib/hooks/use-get-due-bills'
import { useGetDueReminders } from '~/lib/hooks/use-get-due-reminders'
import { useGetDueTasks } from '~/lib/hooks/use-get-due-tasks'
import { useUserData } from '~/lib/hooks/use-get-user'
import { cn } from '~/lib/utils/shadcn'
import { splitPath } from '~/lib/utils/split-view'

import { sideItemClassName } from './constant'
import { TProperties } from './type'

// Movement before a press on the pill counts as a swipe, not a tap.
const SWIPE_THRESHOLD = 6

type TBox = { left: number; width: number }

export const Navigation = (properties: TProperties) => {
  const {
    className,
    variant = 'side',
    isCollapsed = false,
    trailing,
  } = properties
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const { data: userData } = useUserData()
  const isBottom = variant === 'bottom'
  // Each pane of split view has these pages above it.
  const items = pathname === splitPath ? [] : navs(t, userData?.navOrder)
  const { count: dueCount } = useGetDueReminders()
  const { count: dueTaskCount } = useGetDueTasks()
  const { count: dueBillCount } = useGetDueBills()
  const activeIndex = items.findIndex(
    (nav) => pathname.split('/', 2)[1] === nav.href.split('/', 2)[1],
  )

  // The phone pill: a highlight that slides to the current page, and that
  // follows a finger dragged across the pill (opening the page it is
  // released on), like the iOS tab bar.
  const navReference = useRef<HTMLElement>(null)
  const itemReferences = useRef<(HTMLAnchorElement | null)[]>([])
  const [boxes, setBoxes] = useState<TBox[]>([])
  const press = useRef<{ x: number; y: number; isSwipe: boolean }>(undefined)
  const wasSwipe = useRef(false)
  const [drag, setDrag] = useState<{ x: number; index: number }>()

  // Positions inside the pill (its padding box, where the highlight is
  // placed), so they don't depend on where the pill sits on screen.
  const measure = useCallback(() => {
    setBoxes(
      itemReferences.current.map((item) => ({
        left: item?.offsetLeft ?? 0,
        width: item?.offsetWidth ?? 0,
      })),
    )
  }, [])

  useLayoutEffect(() => {
    if (!isBottom || !navReference.current) return
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(navReference.current)
    return () => observer.disconnect()
  }, [isBottom, measure, items.length])

  const indexAt = (x: number) => {
    let nearest = 0
    for (const [index, box] of boxes.entries()) {
      const center = box.left + box.width / 2
      const best = boxes[nearest]
      if (Math.abs(x - center) < Math.abs(x - (best.left + best.width / 2)))
        nearest = index
    }
    return nearest
  }

  const handlePointerDown = (event: PointerEvent<HTMLElement>) => {
    // A swipe released outside a link leaves no click to swallow.
    wasSwipe.current = false
    press.current = { x: event.clientX, y: event.clientY, isSwipe: false }
  }

  const handlePointerMove = (event: PointerEvent<HTMLElement>) => {
    const current = press.current
    const nav = navReference.current
    if (!current || !nav) return
    if (!current.isSwipe) {
      const dx = Math.abs(event.clientX - current.x)
      const dy = Math.abs(event.clientY - current.y)
      // Mostly up or down, such as pulling the page: not a swipe along the
      // tabs, which would jump to whichever tab the finger drifted over.
      if (dy >= SWIPE_THRESHOLD && dy > dx) {
        press.current = undefined
        return
      }
      if (dx < SWIPE_THRESHOLD) return
      current.isSwipe = true
      nav.setPointerCapture(event.pointerId)
      measure()
    }
    const x = event.clientX - nav.getBoundingClientRect().left - nav.clientLeft
    const index = indexAt(x)
    if (index !== drag?.index) navigator.vibrate?.(8)
    setDrag({ x, index })
  }

  const handlePointerUp = () => {
    const current = press.current
    press.current = undefined
    if (!drag || !current?.isSwipe) return
    wasSwipe.current = true
    setDrag(undefined)
    if (drag.index !== activeIndex) navigate(items[drag.index].href)
  }

  const handlePointerCancel = () => {
    press.current = undefined
    setDrag(undefined)
  }

  // A swipe ends over a link; it must not also open it as a tap.
  const handleClickCapture = (event: MouseEvent<HTMLElement>) => {
    if (!wasSwipe.current) return
    wasSwipe.current = false
    event.preventDefault()
    event.stopPropagation()
  }

  const highlighted = drag?.index ?? activeIndex
  const activeBox = boxes[activeIndex]
  const width = boxes[0]?.width ?? 0
  const lastBox = boxes.at(-1)
  const indicator = drag
    ? {
        left: Math.min(
          Math.max(drag.x - width / 2, boxes[0]?.left ?? 0),
          (lastBox?.left ?? 0) + (lastBox?.width ?? 0) - width,
        ),
        width,
      }
    : activeBox

  return (
    <nav
      ref={navReference}
      aria-label={t('navigation.menu')}
      data-variant={variant}
      className={cn(
        // Ctrl/Cmd+click (open in a new tab) must not select the links' text.
        'gap-6 text-lg font-medium select-none',
        // No link menu on a long press (iOS callout, Android context menu):
        // holding the pill starts a swipe.
        isBottom && 'relative touch-none [-webkit-touch-callout:none]',
        className,
      )}
      {...(isBottom && {
        onPointerDown: handlePointerDown,
        onPointerMove: handlePointerMove,
        onPointerUp: handlePointerUp,
        onPointerCancel: handlePointerCancel,
        onClickCapture: handleClickCapture,
        onContextMenu: (event: MouseEvent<HTMLElement>) =>
          event.preventDefault(),
      })}
    >
      {isBottom && indicator && indicator.width > 0 && (
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute inset-y-1 left-0 rounded-full bg-primary/15',
            drag
              ? 'scale-105 bg-primary/25 ring-1 ring-primary/30 backdrop-blur-md'
              : 'motion-safe:transition-[translate,scale,width] motion-safe:duration-300 motion-safe:ease-out',
          )}
          style={{
            width: indicator.width,
            // `translate`, not `transform`: CSS scales a transform's
            // offset along with the box while it is enlarged.
            translate: `${indicator.left}px 0`,
          }}
        />
      )}
      {items.map((nav, index) => {
        const isActive = index === activeIndex
        const Icon = nav.icon
        return (
          <Link
            key={nav.href}
            ref={(element) => {
              itemReferences.current[index] = element
            }}
            to={nav.href}
            aria-current={isActive ? 'page' : undefined}
            draggable={false}
            // The folded side menu shows only icons.
            title={isCollapsed ? nav.name : undefined}
            className={
              isBottom
                ? cn(
                    'relative flex h-14 min-w-0 flex-1 basis-0 flex-col items-center justify-center gap-0.5 rounded-full text-[0.625rem] tracking-tight whitespace-nowrap transition-colors [-webkit-touch-callout:none] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden',
                    index === highlighted
                      ? 'text-foreground'
                      : 'text-muted-foreground',
                  )
                : sideItemClassName(isActive, isCollapsed)
            }
          >
            {Icon && (
              <span className="relative">
                <Icon
                  aria-hidden="true"
                  className={cn('size-4', isBottom && 'size-5')}
                />
                {((nav.href === '/health' && dueCount > 0) ||
                  (nav.href === '/tasks' && dueTaskCount > 0) ||
                  (nav.href === '/finances' && dueBillCount > 0)) && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-1 -right-1.5 size-2 rounded-full bg-destructive ring-2 ring-background"
                  />
                )}
              </span>
            )}
            {isBottom ? (
              <span className="max-w-full truncate">{nav.name}</span>
            ) : (
              <span className={cn(isCollapsed && 'sr-only')}>{nav.name}</span>
            )}
            {nav.href === '/health' && dueCount > 0 && (
              <span className="sr-only">
                {t('health.reminders.dueCount', { count: dueCount })}
              </span>
            )}
            {nav.href === '/tasks' && dueTaskCount > 0 && (
              <span className="sr-only">
                {t('tasks.due.dueCount', { count: dueTaskCount })}
              </span>
            )}
            {nav.href === '/finances' && dueBillCount > 0 && (
              <span className="sr-only">
                {t('finances.recurring.dueCount', { count: dueBillCount })}
              </span>
            )}
          </Link>
        )
      })}
      {trailing}
    </nav>
  )
}
