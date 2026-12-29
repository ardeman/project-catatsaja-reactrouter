import { ReactNode, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useEventListener } from 'usehooks-ts'

import { sendSplitMessage, TSplitMessage } from '~/lib/utils/split-view'
import { writesPrepared } from '~/lib/utils/write-guard'

// The app inside a pane of split view: tells the page around it what it
// shows, and opens or closes its page when asked.
export const SplitPane = ({ children }: { children: ReactNode }) => {
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const [isLeaving, setIsLeaving] = useState(false)

  useEffect(() => {
    sendSplitMessage(window.parent, {
      kind: 'split-path',
      path: pathname + search,
    })
  }, [pathname, search])

  // A pane has no bottom menu, so what floats above it (the add button,
  // calculators, toasts) moves down by the menu's height.
  useEffect(() => {
    const { style } = document.documentElement
    style.setProperty('--nav-bottom', '-3.75rem')
    return () => {
      style.removeProperty('--nav-bottom')
    }
  }, [])

  useEventListener('message', (event: MessageEvent<TSplitMessage>) => {
    if (event.source !== window.parent || event.origin !== location.origin)
      return
    if (event.data.kind === 'split-open') void navigate(event.data.path)
    else if (event.data.kind === 'split-leave') setIsLeaving(true)
  })

  // Removing a frame runs no clean-up in it, so its page is closed first,
  // which saves what was typed (`useAutosave`).
  useEffect(() => {
    if (!isLeaving) return
    void writesPrepared().then(() =>
      sendSplitMessage(window.parent, { kind: 'split-left' }),
    )
  }, [isLeaving])

  return isLeaving ? null : children
}
