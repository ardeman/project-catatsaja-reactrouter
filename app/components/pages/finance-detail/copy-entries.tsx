import { zodResolver } from '@hookform/resolvers/zod'
import { Dispatch, SetStateAction, useEffect } from 'react'
import { FormProvider, useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { Button } from '~/components/base/button'
import { DatePicker } from '~/components/base/date-picker'
import { Modal } from '~/components/base/modal'
import { NumberInput } from '~/components/base/number-input'
import { Segmented } from '~/components/base/segmented'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/base/select'
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '~/components/ui/form'
import { useCopyEntries } from '~/lib/hooks/use-copy-entries'
import { useUserData } from '~/lib/hooks/use-get-user'
import {
  TCopyEntries,
  TCopyEntriesForm,
  TFinanceCurrency,
  TFinanceEntry,
  TFinanceResponse,
} from '~/lib/types/finance'
import { TCurrency } from '~/lib/types/settings'
import { copyEntries, needsBookRate } from '~/lib/utils/copy-entries'
import { newEntryId, suggestRate, today } from '~/lib/utils/finance'
import { copyEntriesSchema } from '~/lib/validations/finance'

type TProperties = {
  open: boolean
  setOpen: Dispatch<SetStateAction<boolean>>
  entries: TFinanceEntry[]
  // The currency of the book they come from, and its id.
  book: TFinanceCurrency
  bookId?: string
  books: TFinanceResponse[]
  currencies: TCurrency[]
  onCopied: () => void
}

// Copies the selected entries to another book the person can edit, on their
// own dates, today or a chosen date.
export const CopyEntries = (properties: TProperties) => {
  const { open, setOpen, entries, book, bookId, books, currencies, onCopied } =
    properties
  const { t } = useTranslation(['common', 'zod'])
  const { data: userData } = useUserData()
  const { mutate, isPending } = useCopyEntries()
  const uid = userData?.uid ?? ''
  const targets = books.filter(
    (item) =>
      item.id !== bookId &&
      !item.isArchived &&
      (item.owner === uid || item.permissions?.write.includes(uid)),
  )

  // Empty when the person has no rate for one of the currencies, so they
  // enter it rather than copying at a wrong one.
  const rateTo = (target?: TFinanceResponse) => {
    if (!target || !needsBookRate(entries, book.code, target.currency.code))
      return '1'
    const isKnown = [book.code, target.currency.code].every((code) =>
      currencies.some((currency) => currency.code === code && currency.rate),
    )
    return isKnown
      ? String(suggestRate(book.code, target.currency, currencies))
      : ''
  }
  const defaults = (): TCopyEntriesForm => {
    const only = targets.length === 1 ? targets[0] : undefined
    return {
      book: only?.id ?? '',
      dateMode: 'original',
      date: today(),
      rate: rateTo(only),
    }
  }
  const formMethods = useForm<TCopyEntriesForm, unknown, TCopyEntries>({
    resolver: zodResolver(copyEntriesSchema(t)),
    defaultValues: defaults(),
  })
  const { control, handleSubmit, reset, setValue, clearErrors } = formMethods
  const [targetId, dateMode] = useWatch({ control, name: ['book', 'dateMode'] })
  const target = targets.find((item) => item.id === targetId)

  useEffect(() => {
    if (open) reset(defaults())
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only when opened: the books change as they are saved elsewhere
  }, [open, reset])

  const onSubmit = handleSubmit(async (copy) => {
    if (!target || isPending) return
    const isCopied = await mutate(
      target,
      copyEntries(entries, {
        currency: target.currency.code,
        bookRate: copy.rate,
        date: { original: undefined, today: today(), custom: copy.date }[
          copy.dateMode
        ],
        newId: newEntryId,
      }),
    )
    if (!isCopied) return
    setOpen(false)
    onCopied()
  })

  return (
    <Modal
      open={open}
      setOpen={setOpen}
      title={t('finances.copyEntries.title')}
      description={t('finances.copyEntries.description', {
        count: entries.length,
      })}
    >
      {targets.length === 0 ? (
        <p className="text-sm">{t('finances.copyEntries.empty')}</p>
      ) : (
        <FormProvider {...formMethods}>
          <form
            onSubmit={(event) => {
              // Don't submit the book form underneath.
              event.stopPropagation()
              void onSubmit(event)
            }}
            className="grid gap-4"
          >
            <FormField
              control={control}
              name="book"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('finances.copyEntries.book')}</FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={(id) => {
                      field.onChange(id)
                      setValue(
                        'rate',
                        rateTo(targets.find((item) => item.id === id)),
                      )
                      clearErrors()
                    }}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue
                          placeholder={t('finances.copyEntries.choose')}
                        />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {targets.map((item) => (
                        <SelectItem
                          key={item.id}
                          value={item.id}
                        >
                          {item.title || t('finances.untitled')}
                          <span className="ms-2 text-muted-foreground">
                            {item.currency.code}
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            {target &&
              needsBookRate(entries, book.code, target.currency.code) && (
                <NumberInput
                  name="rate"
                  label={t('finances.form.rate.label', {
                    from: book.code,
                    to: target.currency.code,
                  })}
                  hint={t('finances.form.rate.hint')}
                  allowMath
                  required
                  className="[&_input]:tabular-nums"
                />
              )}
            <div className="grid gap-2">
              <span className="text-sm font-medium">
                {t('finances.copyEntries.date')}
              </span>
              <Segmented
                label={t('finances.copyEntries.date')}
                value={dateMode}
                options={(['original', 'today', 'custom'] as const).map(
                  (value) => ({
                    value,
                    label: t(`finances.copyEntries.${value}`),
                  }),
                )}
                onChange={(value) => setValue('dateMode', value)}
              />
            </div>
            {dateMode === 'custom' && (
              <DatePicker
                name="date"
                label={t('finances.form.date.label')}
                required
              />
            )}
            <div className="flex justify-end gap-2 pt-2">
              <div className="hidden sm:block">
                <Button
                  variant="outline"
                  onClick={() => setOpen(false)}
                >
                  {t('form.cancel')}
                </Button>
              </div>
              <Button
                type="submit"
                disabled={isPending}
                isLoading={isPending}
              >
                {t('finances.copyEntries.submit')}
              </Button>
            </div>
          </form>
        </FormProvider>
      )}
    </Modal>
  )
}
