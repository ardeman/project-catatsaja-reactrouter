import { useMemo, useState } from 'react'
import { FormProvider, useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { Button } from '~/components/base/button'
import { CategoryIcon } from '~/components/base/category-icon'
import { DatePicker } from '~/components/base/date-picker'
import { Segmented } from '~/components/base/segmented'
import { Checkbox } from '~/components/ui/checkbox'
import { categoryKeywords } from '~/lib/constants/category-keywords'
import { financeCategories } from '~/lib/constants/finance'
import { useMoney } from '~/lib/hooks/use-money'
import { TReceiptMode, TReceiptNaming } from '~/lib/types/finance'
import { linkAccount } from '~/lib/utils/account-entries'
import { suggestCategory } from '~/lib/utils/category-classifier'
import {
  lastCategory,
  matchCurrency,
  newEntryId,
  suggestRate,
  today,
} from '~/lib/utils/finance'
import {
  hasReceiptNames,
  pickReceiptCategory,
  receiptDate,
  receiptDiscount,
  receiptLines,
  receiptMismatch,
  receiptToEntries,
  receiptTotal,
  receiptWithNames,
} from '~/lib/utils/receipt'
import { linkGoal } from '~/lib/utils/savings-goals'
import { cn } from '~/lib/utils/shadcn'

import { AccountPicker } from './account-picker'
import { GoalPicker } from './goal-picker'
import { TReceiptReviewProperties } from './type'

// Whether text is a YYYY-MM-DD date that can be shown as a day.
const isRealDayText = (text: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(text) &&
  !Number.isNaN(Date.parse(`${text}T00:00:00Z`))

// A receipt read by Gemini (`QuickAdd` scans it), turned into entries that
// the person checks before they are added.
export const ReceiptReview = (properties: TReceiptReviewProperties) => {
  const {
    book,
    currencies,
    history,
    receipt,
    onAdd,
    onCancel,
    goals = [],
    accounts = [],
  } = properties
  const { t, i18n } = useTranslation()
  const money = useMoney()
  // The savings goal the expenses are linked to.
  const [goal, setGoal] = useState<string>()
  // The account all of them are linked to.
  const [account, setAccount] = useState<string>()
  const [mode, setMode] = useState<TReceiptMode>(
    receipt.items.length > 1 ? 'items' : 'total',
  )
  const canUseNames = useMemo(() => hasReceiptNames(receipt), [receipt])
  // Clearer product names when Gemini offered any that differ from the print.
  const [naming, setNaming] = useState<TReceiptNaming>(
    canUseNames ? 'names' : 'printed',
  )
  // Lines left out when adding each item, by their place on the receipt.
  const [skipped, setSkipped] = useState<Set<number>>(new Set())
  // The date the entries get: the receipt's, which the person can change.
  const dateForm = useForm<{ date: string }>({
    defaultValues: { date: receiptDate(receipt.date, today()).date },
  })
  const date = useWatch({ control: dateForm.control, name: 'date' })
  // The date as read, and why it is worth checking, if it is.
  const readDate = useMemo(() => receiptDate(receipt.date, today()), [receipt])
  const named = useMemo(
    () => (naming === 'names' ? receiptWithNames(receipt) : receipt),
    [receipt, naming],
  )

  const { currency, isCurrencyUnknown } = useMemo(
    () => matchCurrency(receipt.currency, book, currencies),
    [receipt, book, currencies],
  )
  const fractionDigits = currency.maximumFractionDigits
  // Printed lines (before clearer names), in the same order as item entries.
  const printedLines = useMemo(
    () => receiptLines(receipt, fractionDigits),
    [receipt, fractionDigits],
  )
  const entries = useMemo(() => {
    const suggest = (description: string) =>
      suggestCategory({
        description,
        history,
        keywords: categoryKeywords,
        categories: financeCategories,
        type: 'expense',
      })
    const fallback = lastCategory('expense', history) ?? 'otherExpenses'
    const shopCategory =
      (receipt.merchant.trim() && suggest(receipt.merchant)?.category) ||
      fallback
    const built = receiptToEntries({
      receipt: named,
      mode,
      date,
      currency,
      rate: suggestRate(currency.code, book, currencies),
      categoryFor: (description) => suggest(description)?.category,
      fallbackCategory: fallback,
      newId: newEntryId,
    })
    if (mode === 'total') return built
    // Clearer names are for display; category prefers printed text and the
    // shop so English rewords don't steal the filing.
    return built.map((entry, index) => ({
      ...entry,
      category:
        entry.amount < 0
          ? shopCategory
          : pickReceiptCategory({
              printed: printedLines[index]?.description ?? '',
              display: entry.description,
              shopCategory,
              suggest,
            }),
    }))
  }, [
    named,
    mode,
    date,
    currency,
    book,
    currencies,
    history,
    receipt.merchant,
    printedLines,
  ])

  const total = receiptTotal(receipt, fractionDigits)
  const discount = receiptDiscount(receipt, fractionDigits)
  // Each item's discount, in the same order as the entries when adding
  // each item.
  const lineDiscounts = useMemo(
    () => printedLines.map((line) => line.discount),
    [printedLines],
  )
  const { lines: linesTotal, isMismatch: isOff } = receiptMismatch(
    receipt,
    fractionDigits,
  )
  // Only worth saying while every line is going to be added.
  const isMismatch = mode === 'items' && isOff && skipped.size === 0
  const chosen =
    mode === 'items'
      ? entries.filter((_, index) => !skipped.has(index))
      : entries
  // What the ticked items come to, rounded like the currency.
  const chosenTotal =
    Math.round(
      chosen.reduce((sum, entry) => sum + entry.quantity * entry.amount, 0) *
        10 ** fractionDigits,
    ) /
    10 ** fractionDigits

  const toggleLine = (index: number) =>
    setSkipped((current) => {
      const next = new Set(current)
      if (next.has(index)) next.delete(index)
      else next.add(index)
      return next
    })
  const formatDay = (day: string) =>
    new Intl.DateTimeFormat(i18n.language, {
      dateStyle: 'medium',
      timeZone: 'UTC',
    }).format(new Date(`${day}T00:00:00Z`))
  // Shown until the person picks a date themselves.
  const dateIssue =
    readDate.issue && date === readDate.date ? readDate.issue : undefined

  const handleAdd = () =>
    onAdd(chosen.map((entry) => linkAccount(linkGoal(entry, goal), account)))

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="receipt-review-title"
          className="text-base font-semibold"
        >
          {t('finances.receipt.review')}
        </h2>
        <Segmented
          label={t('finances.receipt.mode.label')}
          value={mode}
          options={[
            { value: 'total', label: t('finances.receipt.mode.total') },
            { value: 'items', label: t('finances.receipt.mode.items') },
          ]}
          onChange={setMode}
        />
      </div>
      <p className="text-sm text-muted-foreground">
        {[
          receipt.merchant.trim(),
          money(total, currency),
          discount > 0
            ? t('finances.receipt.discount', {
                amount: money(discount, currency),
              })
            : '',
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
      {canUseNames && (
        <Segmented
          label={t('finances.receipt.naming.label')}
          value={naming}
          options={[
            {
              value: 'names',
              label: t('finances.receipt.naming.names'),
            },
            {
              value: 'printed',
              label: t('finances.receipt.naming.printed'),
            },
          ]}
          onChange={setNaming}
        />
      )}
      <FormProvider {...dateForm}>
        <DatePicker
          name="date"
          label={t('finances.form.date.label')}
        />
      </FormProvider>
      {dateIssue && (
        <p
          role="status"
          className="text-xs text-muted-foreground"
        >
          {t(`finances.receipt.dateIssue.${dateIssue}`, {
            read: isRealDayText(receipt.date)
              ? formatDay(receipt.date)
              : receipt.date,
            date: formatDay(date),
          })}
        </p>
      )}
      {entries.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t('finances.receipt.noLines')}
        </p>
      ) : (
        <ul className="grid divide-y rounded-lg border">
          {entries.map((entry, index) => {
            const isSkipped = mode === 'items' && skipped.has(index)
            const lineDiscount =
              mode === 'items' ? (lineDiscounts[index] ?? 0) : 0
            // Under a clearer name, the printed wording so it can be checked
            // without flipping the toggle.
            const printed =
              naming === 'names' && mode === 'items'
                ? printedLines[index]?.description.trim()
                : undefined
            const printedSubtitle =
              printed && printed !== entry.description.trim()
                ? printed
                : undefined
            const lineTotal = entry.quantity * entry.amount
            const isSaving = lineTotal < 0
            const content = (
              <>
                <CategoryIcon
                  category={entry.category}
                  chip
                />
                <span className="grid min-w-0">
                  <span className="truncate text-sm font-medium">
                    {entry.description ||
                      t(
                        isSaving
                          ? 'finances.receipt.billDiscountLine'
                          : `finances.form.category.${entry.category}.label`,
                      )}
                  </span>
                  {printedSubtitle && (
                    <span className="truncate text-xs text-muted-foreground">
                      {printedSubtitle}
                    </span>
                  )}
                  {!isSaving && (entry.quantity !== 1 || lineDiscount > 0) && (
                    <span className="truncate text-xs text-muted-foreground">
                      {[
                        entry.quantity === 1
                          ? ''
                          : `${entry.quantity} × ${money(entry.amount, currency)}`,
                        lineDiscount > 0
                          ? t('finances.receipt.lineDiscount', {
                              amount: money(lineDiscount, currency),
                            })
                          : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  )}
                </span>
                <span
                  className={cn(
                    'text-sm font-medium tabular-nums',
                    isSaving ? 'text-income' : 'text-expense',
                  )}
                >
                  {money(lineTotal, currency, isSaving)}
                </span>
              </>
            )
            return (
              <li key={entry.id}>
                {mode === 'items' ? (
                  // Each item can be left out; the whole row toggles it.
                  <label
                    className={cn(
                      'grid cursor-pointer grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-3 px-3 py-2 hover:bg-muted/50',
                      isSkipped && 'opacity-50',
                    )}
                  >
                    <Checkbox
                      checked={!isSkipped}
                      onCheckedChange={() => toggleLine(index)}
                    />
                    {content}
                  </label>
                ) : (
                  <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-3 py-2">
                    {content}
                  </div>
                )}
              </li>
            )
          })}
          {mode === 'items' && (
            <li className="flex items-center justify-between gap-3 bg-muted/40 px-3 py-2 text-sm font-semibold">
              <span>
                {t('finances.receipt.chosenTotal', {
                  count: chosen.length,
                })}
              </span>
              <span
                className={cn(
                  'tabular-nums',
                  chosenTotal < 0 ? 'text-income' : 'text-expense',
                )}
              >
                {money(chosenTotal, currency, chosenTotal < 0)}
              </span>
            </li>
          )}
        </ul>
      )}
      {isMismatch && (
        <p className="text-xs text-muted-foreground">
          {t('finances.receipt.mismatch', {
            lines: money(linesTotal, currency),
            total: money(total, currency),
          })}
        </p>
      )}
      {isCurrencyUnknown && (
        <p className="text-xs text-muted-foreground">
          {t('finances.receipt.currencyUnknown', {
            code: receipt.currency.toUpperCase(),
            book: book.code,
          })}
        </p>
      )}
      <GoalPicker
        goals={goals}
        value={goal}
        onChange={setGoal}
      />
      <AccountPicker
        accounts={accounts}
        value={account}
        onChange={setAccount}
      />
      <p className="text-xs text-muted-foreground">
        {t('finances.receipt.check')}
      </p>
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          variant="outline"
          onClick={onCancel}
        >
          {t('form.cancel')}
        </Button>
        <Button
          onClick={handleAdd}
          disabled={chosen.length === 0}
        >
          {t('finances.receipt.add', { count: chosen.length })}
        </Button>
      </div>
    </>
  )
}
