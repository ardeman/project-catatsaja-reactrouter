import {
  ArrowLeftRight,
  EllipsisVertical,
  GripVertical,
  History,
  Trash,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button } from '~/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu'

type TProperties = {
  name: string
  canMove: boolean
  canArrange: boolean
  // Read-only people only see the history.
  isReadOnly: boolean
  onHistory: () => void
  onMove: () => void
  onArrange: () => void
  onRemove: () => void
}

// The row's actions stay in this menu until Arrange turns the drag grips on.
export const AccountMenu = ({
  name,
  canMove,
  canArrange,
  isReadOnly,
  onHistory,
  onMove,
  onArrange,
  onRemove,
}: TProperties) => {
  const { t } = useTranslation()
  const label = t('finances.accounts.menu', { name })

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          // Narrower than the icon button, and pulled toward the card edge,
          // so the row keeps a little room without the dots sitting flush.
          className="-mr-3 -ml-1 h-8 w-6 shrink-0"
          aria-label={label}
          title={label}
        >
          <EllipsisVertical className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="glass-surface"
      >
        <DropdownMenuItem onSelect={onHistory}>
          <History className="size-4" />
          {t('finances.accounts.history.title')}
        </DropdownMenuItem>
        {canMove && (
          <DropdownMenuItem onSelect={onMove}>
            <ArrowLeftRight className="size-4" />
            {t('finances.accounts.move.title')}
          </DropdownMenuItem>
        )}
        {canArrange && (
          <DropdownMenuItem onSelect={onArrange}>
            <GripVertical className="size-4" />
            {t('finances.accounts.arrangeAction')}
          </DropdownMenuItem>
        )}
        {!isReadOnly && (
          <DropdownMenuItem
            className="text-destructive focus:text-destructive"
            onSelect={onRemove}
          >
            <Trash className="size-4" />
            {t('finances.accounts.remove')}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
