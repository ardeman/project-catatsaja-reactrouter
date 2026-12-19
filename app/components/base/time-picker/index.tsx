import { Clock } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useFormContext } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { Button } from '~/components/ui/button'
import {
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '~/components/ui/form'
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
  PopoverTrigger,
} from '~/components/ui/popover'
import { cn } from '~/lib/utils/shadcn'
import { parseTimeInput } from '~/lib/utils/time-input'

import { TimeInput } from './time-input'

type TProperties = {
  // Holds a time as HH:MM.
  name: string
  label?: string
  // Keeps the label as the field's name without showing it.
  hideLabel?: boolean
  required?: boolean
  defaultOpen?: boolean
}

const hours = Array.from({ length: 24 }, (_, hour) =>
  String(hour).padStart(2, '0'),
)
const minutes = Array.from({ length: 60 }, (_, minute) =>
  String(minute).padStart(2, '0'),
)

const nowValue = () => {
  const date = new Date()
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

const TimeColumn = ({
  label,
  options,
  selected,
  onChoose,
}: {
  label: string
  options: string[]
  selected: string
  onChoose: (value: string) => void
}) => {
  const selectedButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    selectedButton.current?.scrollIntoView({ block: 'nearest' })
  }, [selected])
  return (
    <div
      role="listbox"
      aria-label={label}
      className="h-56 w-16 overflow-y-auto overscroll-contain p-1"
    >
      {options.map((option) => {
        const isSelected = option === selected
        return (
          <button
            key={option}
            ref={isSelected ? selectedButton : undefined}
            type="button"
            role="option"
            aria-selected={isSelected}
            className={cn(
              'flex h-8 w-full items-center justify-center rounded-md text-sm hover:bg-accent',
              isSelected && 'bg-accent font-medium',
            )}
            onClick={() => onChoose(option)}
          >
            {option}
          </button>
        )
      })}
    </div>
  )
}

export const TimePicker = (properties: TProperties) => {
  const { name, label, hideLabel, required, defaultOpen = false } = properties
  const { control } = useFormContext()
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(defaultOpen)
  const [selection, setSelection] = useState(0)
  // Opened from the text field: focus stays there so typing still works.
  const [isFromInput, setIsFromInput] = useState(false)
  const anchor = useRef<HTMLDivElement>(null)

  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => {
        const value = (field.value as string) || ''
        const validValue = parseTimeInput(value) === value ? value : ''
        const hour = validValue.slice(0, 2)
        const minute = validValue.slice(3, 5)
        const choose = (next: string, shouldClose: boolean) => {
          field.onChange(next)
          setSelection((current) => current + 1)
          if (shouldClose) setIsOpen(false)
        }
        return (
          <FormItem className="min-w-0 [&>:not([hidden])~:not([hidden])]:mt-1">
            {label && !hideLabel && (
              <FormLabel>
                {label} {required && <sup className="text-destructive">*</sup>}
              </FormLabel>
            )}
            <Popover
              open={isOpen}
              onOpenChange={(open) => {
                setIsFromInput(false)
                setIsOpen(open)
              }}
            >
              <PopoverAnchor asChild>
                <div
                  ref={anchor}
                  className="relative"
                >
                  <TimeInput
                    key={selection}
                    value={value}
                    name={name}
                    label={label ?? t('timePicker.choose')}
                    required={required}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    onFocus={() => {
                      if (isOpen) return
                      setIsFromInput(true)
                      setIsOpen(true)
                    }}
                    inputRef={field.ref}
                  />
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute top-0 right-0 h-full w-9"
                      aria-label={t('timePicker.open')}
                      title={t('timePicker.open')}
                    >
                      <Clock className="size-4 text-muted-foreground" />
                    </Button>
                  </PopoverTrigger>
                </div>
              </PopoverAnchor>
              <PopoverContent
                className="glass-surface w-auto p-0"
                align="start"
                onOpenAutoFocus={(event) => {
                  if (isFromInput) event.preventDefault()
                }}
                onCloseAutoFocus={(event) => {
                  if (isFromInput) event.preventDefault()
                }}
                // Clicking or focusing the field keeps the picker open.
                onInteractOutside={(event) => {
                  if (
                    event.target instanceof Node &&
                    anchor.current?.contains(event.target)
                  )
                    event.preventDefault()
                }}
              >
                <div className="flex divide-x">
                  <TimeColumn
                    label={t('timePicker.hour')}
                    options={hours}
                    selected={hour}
                    onChoose={(nextHour) =>
                      choose(`${nextHour}:${minute || '00'}`, false)
                    }
                  />
                  <TimeColumn
                    label={t('timePicker.minute')}
                    options={minutes}
                    selected={minute}
                    onChoose={(nextMinute) =>
                      choose(`${hour || '00'}:${nextMinute}`, true)
                    }
                  />
                </div>
                <div className="border-t p-3">
                  <Button
                    type="button"
                    variant="secondary"
                    className="h-8 w-full"
                    onClick={() => choose(nowValue(), true)}
                  >
                    {t('timePicker.now')}
                  </Button>
                </div>
              </PopoverContent>
            </Popover>
            <FormMessage />
          </FormItem>
        )
      }}
    />
  )
}
