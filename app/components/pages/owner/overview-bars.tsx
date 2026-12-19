import { useTranslation } from 'react-i18next'

export type TOverviewBar = {
  key: string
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
}) => {
  const { i18n } = useTranslation()
  const format = new Intl.NumberFormat(i18n.language).format
  const ready = properties.bars.every((bar) => typeof bar.value === 'number')
  const drawn = properties.bars.filter(
    (bar) => typeof bar.value === 'number' && bar.value > 0,
  )

  return (
    <div className="grid gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm font-medium">{properties.label}</p>
        <p className="text-sm font-semibold tabular-nums">
          {shown(properties.total, properties.isLoading, format)}
        </p>
      </div>
      <div
        role="img"
        aria-label={properties.bars
          .map(
            (bar) =>
              `${bar.label} ${shown(bar.value, properties.isLoading, format)}`,
          )
          .join('. ')}
        className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full bg-foreground/10"
      >
        {!properties.isLoading &&
          ready &&
          drawn.map((bar) => (
            <span
              key={bar.key}
              aria-hidden="true"
              className="min-w-1"
              style={{
                flexGrow: bar.value,
                backgroundColor: bar.color,
              }}
            />
          ))}
      </div>
      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
        {properties.bars.map((bar) => (
          <li
            key={bar.key}
            className="flex items-center gap-1.5"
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
          </li>
        ))}
      </ul>
    </div>
  )
}
