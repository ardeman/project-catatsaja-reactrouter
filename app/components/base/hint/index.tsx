import { Info } from 'lucide-react'
import { ReactNode, useState } from 'react'

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '~/components/base/tooltip'
import { Button } from '~/components/ui/button'

// A card's explanation, kept behind an info button so the card stays short.
// Hover and focus show it; a tap does too, because a tooltip alone stays
// closed on a touch screen.
export const Hint = ({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) => {
  const [open, setOpen] = useState(false)

  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip
        open={open}
        onOpenChange={setOpen}
      >
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-7 shrink-0 text-muted-foreground"
            aria-label={label}
            title={label}
            onClick={() => setOpen((value) => !value)}
          >
            <Info className="size-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent className="max-w-80 text-sm leading-snug">
          {children}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
