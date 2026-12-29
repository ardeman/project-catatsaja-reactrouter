import { RefObject, useCallback, useEffect, useRef } from 'react'
import { useBlocker } from 'react-router'

import {
  sendSplitMessage,
  splitPath,
  splitSides,
  TSplitSide,
} from '~/lib/utils/split-view'

// How long leaving waits for panes that don't answer (a crashed page).
const PATIENCE = 5000

// Holds back leaving split view until each pane has closed its page and
// prepared its last save: the frames are gone right after.
export const useLeavePanes = (
  frames: RefObject<Record<TSplitSide, HTMLIFrameElement | null>>,
) => {
  const waiting = useRef(new Set<TSplitSide>())
  const ready = useRef(new Set<TSplitSide>())
  const hasStarted = useRef(false)
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      currentLocation.pathname === splitPath &&
      nextLocation.pathname !== splitPath,
  )
  const latestBlocker = useRef(blocker)

  const proceed = useCallback(() => {
    const { current } = latestBlocker
    if (current.state === 'blocked') current.proceed()
  }, [])

  useEffect(() => {
    latestBlocker.current = blocker
    if (blocker.state !== 'blocked' || hasStarted.current) return
    hasStarted.current = true
    for (const side of splitSides) {
      const target = frames.current[side]?.contentWindow
      // A pane still loading has nothing to save.
      if (!target || !ready.current.has(side)) continue
      waiting.current.add(side)
      sendSplitMessage(target, { kind: 'split-leave' })
    }
    if (waiting.current.size === 0) proceed()
    else setTimeout(proceed, PATIENCE)
  }, [blocker, frames, proceed])

  return {
    markReady: (side: TSplitSide) => {
      ready.current.add(side)
    },
    markLeft: (side: TSplitSide) => {
      waiting.current.delete(side)
      if (hasStarted.current && waiting.current.size === 0) proceed()
    },
    isLeaving: () => hasStarted.current,
  }
}
