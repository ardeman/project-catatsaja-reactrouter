import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { FormControl } from '~/components/ui/form'
import { Input } from '~/components/ui/input'
import {
  formatTimeInput,
  maskTimeInput,
  parseTimeInput,
} from '~/lib/utils/time-input'

type TProperties = {
  value: string
  label: string
  name?: string
  required?: boolean
  onChange: (value: string) => void
  onBlur: () => void
  // Focusing or clicking the field (opens the time picker).
  onFocus?: () => void
  inputRef: (input: HTMLInputElement | null) => void
}

// Keep incomplete typing local; only a real time or an explicit clear reach
// the form. Native validity prevents submitting an unfinished or invalid time.
export const TimeInput = ({
  value,
  label,
  name,
  required,
  onChange,
  onBlur,
  onFocus,
  inputRef,
}: TProperties) => {
  const { t } = useTranslation()
  const [text, setText] = useState(() => formatTimeInput(value))
  const lastValue = useRef(value)
  const [invalid, setInvalid] = useState(false)
  useEffect(() => {
    if (value === lastValue.current) return

    setText(formatTimeInput(value))
    setInvalid(false)
    lastValue.current = value
  }, [value])
  const error = t('timePicker.invalid')
  return (
    <FormControl>
      <Input
        ref={(input) => {
          inputRef(input)
          input?.setCustomValidity(
            parseTimeInput(text) === undefined ? error : '',
          )
        }}
        value={text}
        name={name}
        aria-label={label}
        aria-invalid={invalid || undefined}
        placeholder="HH:MM"
        required={required}
        inputMode="numeric"
        autoComplete="off"
        className="h-9 min-w-0 pr-10"
        onChange={(event) => {
          const next = maskTimeInput(event.target.value)
          setText(next)
          setInvalid(false)
          const parsed = parseTimeInput(next)
          event.target.setCustomValidity(parsed === undefined ? error : '')
          if (parsed === undefined) {
            return
          }

          lastValue.current = parsed
          onChange(parsed)
        }}
        onBlur={() => {
          setInvalid(parseTimeInput(text) === undefined)
          onBlur()
        }}
        onFocus={onFocus}
        onClick={onFocus}
        onInvalid={() => setInvalid(true)}
        title={invalid ? error : 'HH:MM'}
      />
    </FormControl>
  )
}
