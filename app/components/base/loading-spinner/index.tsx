import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'

import { appName } from '~/lib/constants/metadata'
import { getRandomIndex } from '~/lib/utils/parser'
import { cn } from '~/lib/utils/shadcn'

import { featureIconCount, icons } from './constant'
import { TProperties } from './type'

// Must match --animate-rotate in app/styles/tailwind.css.
const cycleMs = 3000
const firstIconStyleId = 'loading-icon-first'

// The HTML built ahead of time always holds the same markup, so the first
// icon (one of the feature icons) is picked here, before the first paint,
// and React carries it on.
const firstIconScript = `(() => {
  if (document.getElementById('${firstIconStyleId}')) return
  const index = Math.floor(Math.random() * ${featureIconCount})
  const style = document.createElement('style')
  style.id = '${firstIconStyleId}'
  style.dataset.index = index
  style.textContent = '[data-loading-icon]{display:none!important}[data-loading-icon="' + index + '"]{display:block!important}'
  document.head.append(style)
})()`

const noSubscribe = () => () => {}

const takeFirstIcon = () => {
  const style = document.querySelector<HTMLStyleElement>(`#${firstIconStyleId}`)
  if (!style) return Math.floor(Math.random() * icons.length)
  style.remove()
  const index = Number(style.dataset.index)
  return Number.isSafeInteger(index) && index >= 0 && index < icons.length
    ? index
    : 0
}

// Startup replaces the spinner several times. A slow device can leave a
// gap of more than a few milliseconds between those mounts. Keep one cycle
// across that gap, and start over once loading has ended.
const sessionGapMs = 2000

type TSession = {
  startedAt: number
  iconIndex: number
  cyclesApplied: number
  mounts: number
  resetTimer?: ReturnType<typeof setTimeout>
}

const loadingCycle: { session?: TSession } = {}

const prefersReducedMotion = () =>
  matchMedia('(prefers-reduced-motion: reduce)').matches

const animationElapsed = (animated: HTMLDivElement | null) => {
  const currentTime = animated?.getAnimations()[0]?.currentTime
  return typeof currentTime === 'number' ? currentTime : 0
}

const advanceIcon = (current: TSession, elapsed: number) => {
  const cycles = Math.floor(elapsed / cycleMs)
  while (current.cyclesApplied < cycles) {
    current.iconIndex = getRandomIndex({
      arrayLength: icons.length,
      currentIndex: current.iconIndex,
    })
    current.cyclesApplied += 1
  }
}

const startSession = (animated: HTMLDivElement | null) => {
  const session = loadingCycle.session
  if (session?.resetTimer !== undefined) {
    clearTimeout(session.resetTimer)
    session.resetTimer = undefined
  }
  if (session) return session

  // The HTML spinner may already be mid-cycle when React takes over.
  const elapsed = animationElapsed(animated)
  const current: TSession = {
    startedAt: performance.now() - elapsed,
    iconIndex: takeFirstIcon(),
    cyclesApplied: 0,
    mounts: 0,
  }
  loadingCycle.session = current
  return current
}

export const LoadingSpinner = (properties: TProperties) => {
  const { classname } = properties
  const { t } = useTranslation()
  const animatedReference = useRef<HTMLDivElement>(null)
  const [counter, setCounter] = useState(0)
  const isServerHtml = useSyncExternalStore(
    noSubscribe,
    () => false,
    () => true,
  )

  useLayoutEffect(() => {
    const animated = animatedReference.current
    const current = startSession(animated)
    current.mounts += 1

    const sync = () => {
      if (!prefersReducedMotion()) {
        const opacity = animated
          ? Number(getComputedStyle(animated).opacity)
          : 0
        // A busy frame can miss the boundary. Wait until the icon is hidden
        // again so the drawing never swaps while it is on screen.
        if (opacity < 0.08) {
          advanceIcon(current, performance.now() - current.startedAt)
        }
      }
      setCounter(current.iconIndex)
    }

    if (animated && !prefersReducedMotion()) {
      const elapsed = performance.now() - current.startedAt
      // Continue the swing instead of restarting it on every remount.
      animated.style.animationDelay = `${-(elapsed % cycleMs)}ms`
    }
    sync()

    let frame = 0
    const tick = () => {
      sync()
      frame = requestAnimationFrame(tick)
    }
    if (!prefersReducedMotion()) frame = requestAnimationFrame(tick)

    return () => {
      if (frame) cancelAnimationFrame(frame)
      current.mounts -= 1
      if (current.mounts > 0) return
      current.resetTimer = setTimeout(() => {
        if (loadingCycle.session === current && current.mounts === 0) {
          loadingCycle.session = undefined
        }
      }, sessionGapMs)
    }
  }, [])

  return (
    <div
      role="status"
      aria-label={t('loading')}
      className={cn(
        'app-background relative flex min-h-dvh items-center justify-center',
        classname,
      )}
    >
      {isServerHtml && (
        <script dangerouslySetInnerHTML={{ __html: firstIconScript }} />
      )}
      <div
        aria-hidden="true"
        className="absolute flex h-24 w-24 flex-col items-center justify-center"
      >
        <div
          ref={animatedReference}
          className="flex h-48 w-24 origin-bottom animate-rotate justify-center text-5xl motion-reduce:animate-none"
        >
          {icons.map((Icon, index) => (
            <Icon
              key={index}
              data-loading-icon={index}
              className={cn(index !== counter && 'hidden')}
            />
          ))}
        </div>
        <span className="absolute bottom-0 text-base font-semibold whitespace-nowrap">
          {appName}
        </span>
      </div>
    </div>
  )
}
