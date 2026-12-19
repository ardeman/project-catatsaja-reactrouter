import type { TWeekStart } from '~/lib/types/date'

export const weekStarts: TWeekStart[] = ['sunday', 'monday']

// Sunday or Monday for DayPicker. A missing or unknown choice follows the
// language: English calendars start on Sunday, Indonesian on Monday.
export const readWeekStart = (
  stored: unknown,
  language: string,
): TWeekStart => {
  if (stored === 'sunday' || stored === 'monday') return stored
  return language === 'id' ? 'monday' : 'sunday'
}

export const weekStartsOn = (start: TWeekStart): 0 | 1 =>
  start === 'monday' ? 1 : 0
