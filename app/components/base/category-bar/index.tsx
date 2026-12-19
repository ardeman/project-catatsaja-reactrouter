import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { CategoryIcon } from '~/components/base/category-icon'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '~/components/base/tooltip'
import { categoryColor } from '~/lib/constants/finance'
import { formatShare } from '~/lib/utils/finance-analysis'
import { cn } from '~/lib/utils/shadcn'

type TProperties = {
  // Expense totals by category, largest first ("rest" for the folded
  // smaller ones, shown neutral).
  segments: { category: string; total: number }[]
  formatAmount: (total: number) => string
}

// The segment under the pointer, or the nearest one when the pointer is
// in a gap or on a slice too thin to land on exactly.
const nearestCategory = (bar: HTMLElement, clientX: number) => {
  const spans = bar.querySelectorAll<HTMLElement>('[data-category]')
  let nearest: string | undefined
  let nearestDistance = Infinity
  for (const span of spans) {
    const category = span.dataset.category
    if (!category) continue
    const { left, right } = span.getBoundingClientRect()
    if (clientX >= left && clientX <= right) return category
    const distance = clientX < left ? left - clientX : clientX - right
    if (distance >= nearestDistance) continue
    nearestDistance = distance
    nearest = category
  }
  return nearest
}

// A book's spending by category at a glance: one thin bar, each segment in
// its category's colour, with a surface gap between them. Pointing anywhere
// on the bar shows every category's name, amount and share, and marks the
// one nearest the pointer, because a small segment is hard to hover on its
// own and the bar itself has no legend. A summary of the entries listed
// beside it, so the bar stays hidden from screen readers.
export const CategoryBar = ({ segments, formatAmount }: TProperties) => {
  const { t, i18n } = useTranslation()
  const percent = new Intl.NumberFormat(i18n.language, {
    style: 'percent',
    maximumFractionDigits: 0,
  })
  const bar = useRef<HTMLDivElement>(null)
  const [highlighted, setHighlighted] = useState<string>()
  if (segments.length === 0) return null
  const sum = segments.reduce((total, segment) => total + segment.total, 0)

  const point = (clientX: number) => {
    if (!bar.current) return
    setHighlighted(nearestCategory(bar.current, clientX))
  }

  return (
    <div
      aria-hidden="true"
      className="grid gap-1"
    >
      <p className="text-xs text-muted-foreground">
        {t('finances.summary.byCategory')}
      </p>
      <TooltipProvider delayDuration={0}>
        <Tooltip
          open={highlighted !== undefined}
          disableHoverableContent
        >
          <TooltipTrigger asChild>
            {/* Taller than the 8px bar, so the pointer can find it. */}
            <div
              className="-my-2 py-2"
              onPointerEnter={(event) => {
                if (event.pointerType === 'mouse') point(event.clientX)
              }}
              onPointerMove={(event) => {
                if (event.pointerType === 'mouse') point(event.clientX)
              }}
              onPointerLeave={(event) => {
                if (event.pointerType === 'mouse') setHighlighted(undefined)
              }}
            >
              <div
                ref={bar}
                className="flex h-2 gap-0.5 overflow-hidden rounded-full"
              >
                {segments.map(({ category, total }) => (
                  <span
                    key={category}
                    data-category={category}
                    className={cn(
                      'min-w-1 transition-opacity',
                      highlighted !== undefined &&
                        highlighted !== category &&
                        'opacity-30',
                    )}
                    style={{
                      flexGrow: total,
                      backgroundColor: categoryColor(category),
                    }}
                  />
                ))}
              </div>
            </div>
          </TooltipTrigger>
          <TooltipContent className="grid max-w-72 gap-1.5">
            {segments.map(({ category, total }) => {
              const label = t(
                category === 'rest'
                  ? 'finances.analysis.categories.rest'
                  : `finances.form.category.${category}.label`,
              )
              const share = sum > 0 ? total / sum : 0
              return (
                <span
                  key={category}
                  className={cn(
                    'grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2',
                    highlighted !== undefined &&
                      highlighted !== category &&
                      'opacity-50',
                  )}
                >
                  <CategoryIcon category={category} />
                  <span className="truncate">{label}</span>
                  <span className="tabular-nums">
                    {formatAmount(total)} · {formatShare(percent, share)}
                  </span>
                </span>
              )
            })}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  )
}
