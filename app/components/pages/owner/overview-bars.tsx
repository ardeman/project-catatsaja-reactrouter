import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { TStaffOverviewMetric } from '~/lib/types/staff'
import { cn } from '~/lib/utils/shadcn'

export type TOverviewBar = {
  key: TStaffOverviewMetric
  label: string
  value: number | undefined
  color: string
}

const shown = (
  value: number | undefined,
  isLoading: boolean,
  format: (value: number) => string,
) => {
  if (isLoading) return '…'
  return typeof value === 'number' ? format(value) : '—'
}

export const OverviewStack = (properties: {
  label: string
  total: number | undefined
  bars: TOverviewBar[]
  isLoading: boolean
  headerKey?: TStaffOverviewMetric
  selectedKey?: TStaffOverviewMetric
  onSelect?: (key: TStaffOverviewMetric) => void
}) => {
  const { i18n } = useTranslation()
  const [hoveredKey, setHoveredKey] = useState<TStaffOverviewMetric>()
  const format = new Intl.NumberFormat(i18n.language).format
  const ready = properties.bars.every((bar) => typeof bar.value === 'number')
  const drawn = properties.bars.filter(
    (bar) => typeof bar.value === 'number' && bar.value > 0,
  )
  const isHeaderSelected =
    properties.headerKey !== undefined &&
    properties.selectedKey === properties.headerKey

  return (
    <div className="grid gap-2">
      <div className="flex items-baseline justify-between gap-3">
        {properties.headerKey && properties.onSelect ? (
          <button
            type="button"
            aria-pressed={isHeaderSelected}
            onClick={() => properties.onSelect?.(properties.headerKey!)}
            className={cn(
              '-mx-1.5 -my-0.5 flex w-[calc(100%+0.75rem)] cursor-pointer items-baseline justify-between gap-3 rounded-md px-1.5 py-0.5 transition-colors hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden',
              isHeaderSelected && 'bg-foreground/10 ring-1 ring-foreground/20',
            )}
          >
            <span className="text-sm font-medium">{properties.label}</span>
            <span className="text-sm font-semibold tabular-nums">
              {shown(properties.total, properties.isLoading, format)}
            </span>
          </button>
        ) : (
          <>
            <p className="text-sm font-medium">{properties.label}</p>
            <p className="text-sm font-semibold tabular-nums">
              {shown(properties.total, properties.isLoading, format)}
            </p>
          </>
        )}
      </div>
      <div
        role="group"
        aria-label={properties.bars
          .map(
            (bar) =>
              `${bar.label} ${shown(bar.value, properties.isLoading, format)}`,
          )
          .join('. ')}
        className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full bg-foreground/10"
        onPointerLeave={() => setHoveredKey(undefined)}
      >
        {!properties.isLoading &&
          ready &&
          drawn.map((bar) => {
            const isSelected = properties.selectedKey === bar.key
            return (
              <button
                key={bar.key}
                type="button"
                aria-label={`${bar.label} ${shown(bar.value, properties.isLoading, format)}`}
                aria-pressed={isSelected}
                className={cn(
                  'min-w-1 cursor-pointer transition-opacity duration-150 focus-visible:outline-2 focus-visible:outline-ring',
                  hoveredKey && hoveredKey !== bar.key && 'opacity-35',
                  isSelected && 'brightness-110',
                )}
                style={{
                  flexGrow: bar.value,
                  backgroundColor: bar.color,
                }}
                onPointerEnter={() => setHoveredKey(bar.key)}
                onFocus={() => setHoveredKey(bar.key)}
                onBlur={() => setHoveredKey(undefined)}
                onClick={() => properties.onSelect?.(bar.key)}
              />
            )
          })}
      </div>
      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
        {properties.bars.map((bar) => {
          const isHovered = hoveredKey === bar.key
          const isSelected = properties.selectedKey === bar.key
          return (
            <li key={bar.key}>
              <button
                type="button"
                aria-pressed={isSelected}
                onPointerEnter={() => setHoveredKey(bar.key)}
                onPointerLeave={() => setHoveredKey(undefined)}
                onFocus={() => setHoveredKey(bar.key)}
                onBlur={() => setHoveredKey(undefined)}
                onClick={() => properties.onSelect?.(bar.key)}
                className={cn(
                  '-mx-1.5 -my-0.5 flex cursor-pointer items-center gap-1.5 rounded-md px-1.5 py-0.5 transition-all duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden',
                  hoveredKey && !isHovered && 'opacity-45',
                  isSelected && 'bg-foreground/10 ring-1 ring-foreground/20',
                  isHovered && !isSelected && 'bg-foreground/5',
                )}
              >
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full"
                  style={{ backgroundColor: bar.color }}
                />
                <span className="text-muted-foreground">{bar.label}</span>
                <span className="font-semibold tabular-nums">
                  {shown(bar.value, properties.isLoading, format)}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
