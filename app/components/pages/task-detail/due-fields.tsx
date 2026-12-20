import { Calendar, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { DatePicker } from '~/components/base/date-picker'
import { TimePicker } from '~/components/base/time-picker'
import { Button } from '~/components/ui/button'
import { useUserData } from '~/lib/hooks/use-get-user'
import { TTaskItem } from '~/lib/types/task'
import { dateFormats, formatDateInput } from '~/lib/utils/date-input'
import { cn } from '~/lib/utils/shadcn'
import { dueTime, isDueDate, isTaskDue } from '~/lib/utils/task-due'

type TDueLabelProperties = {
  item: TTaskItem
  today: string
  now: string
}

export const DueLabel = (properties: TDueLabelProperties) => {
  const { item, today, now } = properties
  const { t, i18n } = useTranslation()
  const { data: userData } = useUserData()
  if (!isDueDate(item.due)) return
  const dateFormat =
    userData?.dateFormat && dateFormats.includes(userData.dateFormat)
      ? userData.dateFormat
      : 'DD-MM-YYYY'
  const overdue = isTaskDue(item, today, now)
  return (
    <span
      className={cn(
        'text-xs',
        overdue ? 'font-medium text-destructive' : 'text-muted-foreground',
        item.checked && 'text-muted-foreground',
      )}
    >
      {t(overdue ? 'tasks.form.overdue' : 'tasks.form.dueOn', {
        date: formatDateInput(item.due, dateFormat, i18n.language),
        time: dueTime(item),
      })}
    </span>
  )
}

type TDueFieldsProperties = {
  index: number
  due?: string
  onClear: () => void
}

export const DueFields = (properties: TDueFieldsProperties) => {
  const { index, due, onClear } = properties
  const { t } = useTranslation()
  return (
    <div className="flex w-full min-w-0 flex-wrap items-end gap-2">
      <div className="min-w-44 flex-1">
        <DatePicker
          name={`content.${index}.due`}
          label={t('tasks.form.due')}
        />
      </div>
      {isDueDate(due) && (
        <>
          <TimePicker
            name={`content.${index}.time`}
            label={t('tasks.form.dueTime')}
          />
          <Button
            variant="outline"
            size="icon"
            className="size-11 sm:size-8 [&_svg]:size-3.5"
            type="button"
            aria-label={t('tasks.form.clearDue')}
            title={t('tasks.form.clearDue')}
            onMouseDown={(event) => event.preventDefault()}
            onClick={onClear}
          >
            <X />
          </Button>
        </>
      )}
      {!isDueDate(due) && (
        <p className="flex items-center gap-1 pb-2 text-xs text-muted-foreground">
          <Calendar
            aria-hidden="true"
            className="size-3.5"
          />
          {t('tasks.form.dueHint')}
        </p>
      )}
    </div>
  )
}
