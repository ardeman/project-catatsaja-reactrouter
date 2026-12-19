import { useTheme } from '~/lib/contexts/theme'
import { cn } from '~/lib/utils/shadcn'

import { TCardColumnsProperties } from './type'

// Two stacks of cards from xl up, each flowing on its own so a short card
// leaves no gap beside a tall one. Below xl the stacks dissolve (`contents`)
// into one list, and `order` keeps the cards in reading order.
export const CardColumns = (properties: TCardColumnsProperties) => {
  const { cards } = properties
  const { layoutFamily } = useTheme()
  const ordered = cards.map((card, index) => ({ ...card, order: index }))
  const isTiled = layoutFamily !== 'default'
  return (
    <div
      data-card-columns=""
      className={cn('grid items-start gap-6', !isTiled && 'xl:grid-cols-2')}
    >
      {([0, 1] as const).map((column) => (
        <div
          key={column}
          className={cn('contents', !isTiled && 'xl:grid xl:min-w-0 xl:gap-6')}
        >
          {ordered
            .filter((card) => card.column === column)
            .map((card) => (
              <div
                key={card.key}
                className="grid min-w-0 [&>*]:min-w-0"
                style={{ order: card.order }}
              >
                {card.node}
              </div>
            ))}
        </div>
      ))}
    </div>
  )
}
