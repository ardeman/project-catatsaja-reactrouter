import { X } from 'lucide-react'
import { PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'

import { ChartTooltip } from '~/components/base/chart-tooltip'
import { LoadingSpinner } from '~/components/base/loading-spinner'
import { Button } from '~/components/ui/button'
import { useChartCursor } from '~/lib/hooks/use-chart-cursor'
import { useElementWidth } from '~/lib/hooks/use-element-width'
import { cn } from '~/lib/utils/shadcn'

type TOverviewChartPoint = {
  date: string
  value: number
}

type TProperties = {
  label: string
  color: string
  points: TOverviewChartPoint[]
  isLoading: boolean
  onClose: () => void
}

const PLOT_HEIGHT = 128
const TOP = 10
const AXIS_BAND = 22
const LEFT = 32
const RIGHT = 8

const integerTicks = (maxValue: number) => {
  const max = Math.max(maxValue, 1)
  const rough = max / 4
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = Math.max(
    1,
    [1, 2, 5, 10]
      .map((factor) => Math.ceil(factor * power))
      .find((candidate) => candidate >= rough) ?? Math.ceil(10 * power),
  )
  const top = Math.ceil(max / step) * step
  const ticks: number[] = []
  for (let tick = 0; tick <= top; tick += step) ticks.push(tick)
  return ticks
}

export const OverviewHistoryChart = ({
  label,
  color,
  points,
  isLoading,
  onClose,
}: TProperties) => {
  const { t, i18n } = useTranslation()
  const { reference, width } = useElementWidth<HTMLDivElement>()
  const { index, setIndex, focusProps } = useChartCursor(points.length)
  const format = new Intl.NumberFormat(i18n.language).format
  let total = 0
  let max = 0
  for (const point of points) {
    total += point.value
    if (point.value > max) max = point.value
  }
  const ticks = integerTicks(max)
  const top = ticks.at(-1) ?? 1
  const plotWidth = Math.max(width - LEFT - RIGHT, 0)
  const slot = points.length > 0 ? plotWidth / points.length : 0
  const barWidth = Math.max(Math.min(slot * 0.68, 12), 2)
  const y = (value: number) => TOP + ((top - value) / (top || 1)) * PLOT_HEIGHT
  const xCenter = (position: number) => LEFT + (position + 0.5) * slot
  const height = TOP + PLOT_HEIGHT + AXIS_BAND

  const shortDate = new Intl.DateTimeFormat(i18n.language, {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })
  const longDate = new Intl.DateTimeFormat(i18n.language, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })

  const active = index === undefined ? undefined : points[index]
  const labelled =
    points.length > 0
      ? [
          ...new Set(
            [0, 1, 2, 3].map((step) =>
              Math.round((step / 3) * (points.length - 1)),
            ),
          ),
        ]
      : []

  const handlePointer = (event: PointerEvent<SVGRectElement>) => {
    if (points.length === 0 || slot <= 0) return
    const box = event.currentTarget.getBoundingClientRect()
    const pointer = event.clientX - box.left
    const nearest = Math.min(
      Math.max(Math.floor(pointer / slot), 0),
      points.length - 1,
    )
    setIndex(nearest)
  }

  return (
    <div className="grid gap-3 rounded-xl border border-border/60 bg-foreground/[0.03] p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="grid gap-0.5">
          <p className="flex items-center gap-1.5 text-sm font-medium">
            <span
              aria-hidden="true"
              className="size-2 rounded-full"
              style={{ backgroundColor: color }}
            />
            <span>{label}</span>
            <span className="font-semibold tabular-nums">
              {isLoading ? '…' : format(total)}
            </span>
          </p>
          <p className="text-xs text-muted-foreground">
            {t('staff.overview.last30Days')}
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-7"
          aria-label={t('actions.close')}
          title={t('actions.close')}
          onClick={onClose}
        >
          <X />
        </Button>
      </div>

      {isLoading ? (
        <div className="flex h-40 items-center justify-center">
          <LoadingSpinner />
        </div>
      ) : (
        <div
          ref={reference}
          className="relative"
        >
          {width > 0 && points.length > 0 && (
            <svg
              width={width}
              height={height}
              role="img"
              aria-label={`${label} — ${t('staff.overview.last30Days')}`}
              className="block touch-pan-y outline-none select-none [-webkit-touch-callout:none] focus-visible:rounded-md focus-visible:ring-2 focus-visible:ring-ring"
              {...focusProps}
            >
              {ticks.map((tick) => {
                const lineY = y(tick)
                return (
                  <g key={tick}>
                    <line
                      x1={LEFT}
                      x2={width - RIGHT}
                      y1={lineY}
                      y2={lineY}
                      className="stroke-border"
                      strokeWidth={1}
                    />
                    <text
                      x={LEFT - 6}
                      y={lineY}
                      dy="0.32em"
                      textAnchor="end"
                      className="fill-muted-foreground text-[10px] tabular-nums"
                    >
                      {format(tick)}
                    </text>
                  </g>
                )
              })}

              {points.map((point, position) => {
                const barHeight =
                  point.value > 0
                    ? Math.max(TOP + PLOT_HEIGHT - y(point.value), 2)
                    : 0
                const barY = TOP + PLOT_HEIGHT - barHeight
                const barX = xCenter(position) - barWidth / 2
                const isActive = index === position
                return (
                  <rect
                    key={point.date}
                    x={barX}
                    y={barY}
                    width={barWidth}
                    height={barHeight}
                    rx={Math.min(2, barWidth / 2)}
                    style={{ fill: color }}
                    className={cn(
                      'transition-opacity duration-150',
                      index !== undefined && !isActive && 'opacity-35',
                    )}
                  />
                )
              })}

              {active && index !== undefined && (
                <line
                  x1={xCenter(index)}
                  x2={xCenter(index)}
                  y1={TOP}
                  y2={TOP + PLOT_HEIGHT}
                  className="stroke-foreground/25"
                  strokeWidth={1}
                  strokeDasharray="2 2"
                />
              )}

              {labelled.map((position, order) => (
                <text
                  key={points[position].date}
                  x={xCenter(position)}
                  y={TOP + PLOT_HEIGHT + 16}
                  textAnchor={
                    order === 0
                      ? 'start'
                      : order === labelled.length - 1
                        ? 'end'
                        : 'middle'
                  }
                  className="fill-muted-foreground text-[10px]"
                >
                  {shortDate.format(
                    Date.parse(`${points[position].date}T00:00:00Z`),
                  )}
                </text>
              ))}

              <rect
                x={LEFT}
                y={TOP}
                width={plotWidth}
                height={PLOT_HEIGHT}
                fill="transparent"
                onPointerMove={handlePointer}
                onPointerDown={handlePointer}
              />
            </svg>
          )}
          {active && index !== undefined && (
            <ChartTooltip
              title={longDate.format(Date.parse(`${active.date}T00:00:00Z`))}
              rows={[
                {
                  label,
                  value: format(active.value),
                  color,
                },
              ]}
              x={xCenter(index)}
              width={width}
            />
          )}
        </div>
      )}
    </div>
  )
}
