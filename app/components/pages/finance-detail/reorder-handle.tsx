import { GripVertical } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '~/components/ui/button'
import { cn } from '~/lib/utils/shadcn'

export type TAccountDrag = {
  source: number
  target: number
}

type TProperties = {
  index: number
  count: number
  name: string
  accountId: string
  onMove: (target: number) => void
  onPreview: (preview?: TAccountDrag) => void
}

// Drags an account to another place in the list. A short move starts the
// drag; arrow keys move it one place, for a keyboard.
export const ReorderHandle = ({
  index,
  count,
  name,
  accountId,
  onMove,
  onPreview,
}: TProperties) => {
  const { t } = useTranslation()
  const [active, setActive] = useState(false)
  const gesture = useRef<{
    x: number
    y: number
    ready: boolean
    target: number
  }>(undefined)
  const cancel = () => {
    gesture.current = undefined
    setActive(false)
    onPreview()
  }
  useEffect(
    () => () => {
      if (gesture.current?.ready) onPreview()
    },
    [onPreview],
  )

  const label = t('finances.accounts.arrange', { name })

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      data-account-handle={accountId}
      aria-label={label}
      title={label}
      className={cn(
        'size-8 shrink-0 touch-none text-muted-foreground select-none',
        active ? 'cursor-grabbing ring-2 ring-primary' : 'cursor-grab',
      )}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        const target =
          event.key === 'ArrowUp'
            ? index - 1
            : event.key === 'ArrowDown'
              ? index + 1
              : undefined
        if (target === undefined || target < 0 || target >= count) return
        event.preventDefault()
        onMove(target)
      }}
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0) return
        event.preventDefault()
        // preventDefault keeps the drag from selecting text, and also
        // keeps the button from taking focus. Focus it so the arrow keys
        // can move the account afterwards.
        event.currentTarget.focus()
        event.currentTarget.setPointerCapture(event.pointerId)
        gesture.current = {
          x: event.clientX,
          y: event.clientY,
          ready: false,
          target: index,
        }
      }}
      onPointerMove={(event) => {
        const current = gesture.current
        if (!current) return
        if (!current.ready) {
          if (
            Math.hypot(event.clientX - current.x, event.clientY - current.y) < 6
          )
            return
          current.ready = true
          setActive(true)
          onPreview({ source: index, target: index })
        }
        // The first element under the pointer can be an overlay that lets
        // clicks through; the row is the one that carries the index.
        const row = document
          .elementsFromPoint(event.clientX, event.clientY)
          .map((element) =>
            element.closest<HTMLElement>('[data-account-index]'),
          )
          .find(Boolean)
        if (!row) return
        const target = Number(row.dataset.accountIndex)
        if (!Number.isSafeInteger(target) || target === current.target) return
        current.target = target
        onPreview({ source: index, target })
      }}
      onPointerUp={() => {
        const current = gesture.current
        const target = current?.ready ? current.target : index
        cancel()
        if (target !== index) onMove(target)
      }}
      onPointerCancel={cancel}
      onLostPointerCapture={cancel}
    >
      <GripVertical className="size-4" />
    </Button>
  )
}
