import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '~/components/base/button'
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '~/components/base/card'
import { ChoiceCards } from '~/components/base/choice-cards'
import { Hint } from '~/components/base/hint'
import { useUserData } from '~/lib/hooks/use-get-user'
import { useUpdateDateFormat } from '~/lib/hooks/use-update-date-format'
import { TDateFormat, TWeekStart } from '~/lib/types/date'
import { dateFormats, formatDateInput } from '~/lib/utils/date-input'
import { readWeekStart, weekStarts } from '~/lib/utils/week-start'

// 4 Jan 2026 is a Sunday, so the next day is Monday.
const weekDay = { sunday: new Date(2026, 0, 4), monday: new Date(2026, 0, 5) }

export const DateFormat = () => {
  const { t, i18n } = useTranslation()
  const { data } = useUserData()
  const storedFormat = data?.dateFormat ?? 'DD-MM-YYYY'
  const storedWeek = readWeekStart(data?.weekStartsOn, i18n.language)
  const [format, setFormat] = useState<TDateFormat>(storedFormat)
  // Until a day is saved, the choice follows the language. A pick stays
  // until Save, even if the language changes first.
  const [pickedWeek, setPickedWeek] = useState<TWeekStart>()
  const weekStart = pickedWeek ?? storedWeek
  const { mutate, isPending } = useUpdateDateFormat()
  const weekday = new Intl.DateTimeFormat(i18n.language, { weekday: 'long' })
  const isFormatChanged = format !== storedFormat
  const isWeekChanged = weekStart !== storedWeek
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-1">
          {t('settings.dateFormat.title')}
          <Hint
            label={t('actions.about', {
              name: t('settings.dateFormat.title'),
            })}
          >
            {t('settings.dateFormat.description')}
          </Hint>
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        <ChoiceCards
          label={t('settings.dateFormat.format')}
          value={format}
          onChange={setFormat}
          disabled={isPending}
          className="grid-cols-2 sm:grid-cols-3"
          options={dateFormats.map((value) => ({
            value,
            label: value,
            visual: (
              <span className="font-mono text-sm">
                {formatDateInput('2026-10-14', value, i18n.language)}
              </span>
            ),
          }))}
        />
        <ChoiceCards
          label={t('settings.dateFormat.weekStart')}
          value={weekStart}
          onChange={setPickedWeek}
          disabled={isPending}
          options={weekStarts.map((value) => ({
            value,
            label: weekday.format(weekDay[value]),
          }))}
        />
      </CardContent>
      <CardFooter>
        <Button
          type="button"
          isLoading={isPending}
          disabled={isPending || (!isFormatChanged && !isWeekChanged)}
          onClick={() =>
            void mutate({
              ...(isFormatChanged && { dateFormat: format }),
              ...(isWeekChanged && { weekStartsOn: weekStart }),
              changed:
                isFormatChanged && isWeekChanged
                  ? 'both'
                  : isWeekChanged
                    ? 'week'
                    : 'format',
            })
          }
        >
          {t('form.save')}
        </Button>
      </CardFooter>
    </Card>
  )
}
