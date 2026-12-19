const pad = (value: number) => String(value).padStart(2, '0')

const toValue = (hour: number, minute: number) => {
  if (
    !Number.isSafeInteger(hour) ||
    !Number.isSafeInteger(minute) ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  )
    return
  return `${pad(hour)}:${pad(minute)}`
}

export const formatTimeInput = (value: string) => {
  const match = /^(\d{2}):(\d{2})$/.exec(value)
  return match ? (toValue(Number(match[1]), Number(match[2])) ?? '') : ''
}

// Digits group as HH:MM. A first hour above 23 is one digit, so 905 is 9:05.
export const maskTimeInput = (value: string) => {
  const digits = value.replaceAll(/\D/g, '').slice(0, 4)
  if (digits.length <= 2) return digits
  return digits.length === 3 && Number(digits.slice(0, 2)) > 23
    ? `${digits[0]}:${digits.slice(1)}`
    : `${digits.slice(0, 2)}:${digits.slice(2)}`
}

export const parseTimeInput = (value: string): string | undefined => {
  if (!value) return ''
  const masked = maskTimeInput(value)
  const match = /^(\d{1,2}):(\d{2})$/.exec(masked)
  if (!match) return
  return toValue(Number(match[1]), Number(match[2]))
}
