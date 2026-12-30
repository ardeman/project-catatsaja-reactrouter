import { KeyboardEvent, PointerEvent, RefObject } from 'react'
import { useTranslation } from 'react-i18next'

import { cn } from '~/lib/utils/shadcn'

import { maxRatio, minRatio, snapRatio } from './use-split-ratio'

type TDividerProperties = {
  container: RefObject<HTMLDivElement | null>
  isTall: boolean
  ratio: number
  onChange: (ratio: number) => void
  onDragging: (isDragging: boolean) => void
}

const STEP = 5

// The line between the panes: dragged, or moved with the arrow keys.
export const Divider = (properties: TDividerProperties) => {
  const { container, isTall, ratio, onChange, onDragging } = properties
  const { t } = useTranslation()

  const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    onDragging(true)
  }

  const handlePointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const box = container.current?.getBoundingClientRect()
    if (!box || !event.currentTarget.hasPointerCapture(event.pointerId)) return
    const size = isTall ? box.height : box.width
    const position = isTall ? event.clientY - box.top : event.clientX - box.left
    onChange(snapRatio((100 * position) / size, size))
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const isBack = event.key === (isTall ? 'ArrowUp' : 'ArrowLeft')
    const isForward = event.key === (isTall ? 'ArrowDown' : 'ArrowRight')
    if (!isBack && !isForward) return
    event.preventDefault()
    onChange(ratio + (isBack ? -STEP : STEP))
  }

  return (
    <button
      type="button"
      // A separator that can be focused is a control (WAI-ARIA window splitter).
      // eslint-disable-next-line jsx-a11y/no-interactive-element-to-noninteractive-role
      role="separator"
      aria-label={t('split.resize')}
      title={t('split.resize')}
      aria-orientation={isTall ? 'horizontal' : 'vertical'}
      aria-valuenow={Math.round(ratio)}
      aria-valuemin={minRatio}
      aria-valuemax={maxRatio}
      className={cn(
        'group flex shrink-0 touch-none items-center justify-center bg-border/60 transition-colors hover:bg-border focus-visible:bg-ring focus-visible:outline-hidden',
        isTall ? 'h-3 w-full cursor-row-resize' : 'w-2 cursor-col-resize',
      )}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onLostPointerCapture={() => onDragging(false)}
      onKeyDown={handleKeyDown}
    >
      <span
        aria-hidden="true"
        className={cn(
          'rounded-full bg-muted-foreground/60',
          isTall ? 'h-1 w-10' : 'h-10 w-1',
        )}
      />
    </button>
  )
}
