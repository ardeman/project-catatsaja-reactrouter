import { useTranslation } from 'react-i18next'

import { useUserData } from '~/lib/hooks/use-get-user'
import { useMoney } from '~/lib/hooks/use-money'
import { TFinanceCurrency, TFinanceEntry } from '~/lib/types/finance'
import { hasAmountHistory } from '~/lib/utils/amount-history'
import { formatExpression } from '~/lib/utils/math-expression'
import {
  formatExchangeRate,
  getDefaultCurrencyFormat,
} from '~/lib/utils/parser'

type TProperties = Pick<TFinanceEntry, 'amounts'> & { book: TFinanceCurrency }

// The amounts an entry has had, newest first, each with the calculation
// typed for it and, in another currency than the book's, its rate. Nothing while there is only a plain first amount.
export const AmountHistory = ({ amounts = [], book }: TProperties) => {
  const { t, i18n } = useTranslation()
  const { data: userData } = useUserData()
  const money = useMoney()
  if (!hasAmountHistory(amounts)) return null

  const format = userData?.currencyFormat ?? getDefaultCurrencyFormat()
  const time = new Intl.DateTimeFormat(i18n.language, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
  return (
    <section
      aria-labelledby="finance-entry-amounts"
      className="grid gap-1"
    >
      <h3
        id="finance-entry-amounts"
        className="text-xs font-medium"
      >
        {t('finances.entry.amounts.label')}
      </h3>
      <ol className="grid divide-y rounded-lg border bg-muted/40 px-3 text-xs">
        {amounts
          .toReversed()
          .map(({ amount, currency, rate, expression, at }, index) => (
            <li
              key={amounts.length - index}
              className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-1.5"
            >
              <span className="min-w-0 wrap-anywhere tabular-nums">
                {expression && (
                  <span className="text-muted-foreground">
                    {formatExpression(
                      expression,
                      format.thousandSeparator,
                      format.decimalSeparator,
                    )}
                    {' = '}
                  </span>
                )}
                <span className="font-medium">{money(amount, currency)}</span>
                {rate !== undefined && (
                  <span className="text-muted-foreground">
                    {' · '}
                    {t('finances.entry.rateUsed', {
                      from: currency.code,
                      to: book.code,
                      rate: formatExchangeRate(rate, format),
                    })}
                  </span>
                )}
              </span>
              <span className="text-muted-foreground">
                {at === undefined
                  ? t('finances.entry.amounts.earlier')
                  : time.format(at)}
              </span>
            </li>
          ))}
      </ol>
    </section>
  )
}
