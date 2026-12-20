import type { TTaskItem } from '~/lib/types/task'

// A due date is YYYY-MM-DD. The time is HH:MM; 09:00 when none was chosen.
export const defaultDueTime = '09:00'

const datePattern = /^\d{4}-\d{2}-\d{2}$/
const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/

export const isDueDate = (value: string | undefined): value is string =>
  !!value && datePattern.test(value)

export const dueTime = (item: Pick<TTaskItem, 'time'>) =>
  item.time && timePattern.test(item.time) ? item.time : defaultDueTime

// Milliseconds of the due moment, in this device's time zone.
export const dueAt = (item: Pick<TTaskItem, 'due' | 'time'>) =>
  isDueDate(item.due)
    ? new Date(`${item.due}T${dueTime(item)}:00`).getTime()
    : undefined

// Unchecked, with a due date, and that moment has come (or the day has
// passed). Shown in the bell and on the Tasks menu.
export const isTaskDue = (item: TTaskItem, today: string, now: string) =>
  !item.checked &&
  isDueDate(item.due) &&
  (item.due < today || (item.due === today && dueTime(item) <= now))

// Items as stored: empty ones are dropped, `level` is kept only on
// subtasks, and a due date keeps its time and a stable id for the reminder.
export const toStoredTaskContent = (content: TTaskItem[]) =>
  content
    .filter((item) => item.item.trim().length > 0)
    .map((item, index) => {
      const stored: TTaskItem = { checked: item.checked, item: item.item }
      if (item.level === 1 && index > 0) stored.level = 1
      if (item.id) stored.id = item.id
      if (isDueDate(item.due)) {
        stored.due = item.due
        stored.time = dueTime(item)
      }
      return stored
    })
