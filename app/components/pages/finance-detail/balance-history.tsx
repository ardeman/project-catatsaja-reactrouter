import { Dispatch, SetStateAction } from 'react'
import { useTranslation } from 'react-i18next'

import { differenceClassName } from '~/components/base/difference'
import { Modal } from '~/components/base/modal'
import { useMoney } from '~/lib/hooks/use-money'
import { TFinanceAccount, TFinanceCurrency } from '~/lib/types/finance'
import { maximumBalanceRecords } from '~/lib/utils/account-entries'
import { cn } from '~/lib/utils/shadcn'

type TProperties = {
  open: boolean
  setOpen: Dispatch<SetStateAction<boolean>>
  accounts: TFinanceAccount[]
  accountId?: string
  book: TFinanceCurrency
}

// The changes of an account's balance, newest first: what caused each, when,
// and the balance after it.
export const BalanceHistory = (properties: TProperties) => {
  const { open, setOpen, accounts, accountId, book } = properties
  const { t, i18n } = useTranslation()
  const money = useMoney()
  const time = new Intl.DateTimeFormat(i18n.language, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
  const nameOf = (id?: string) => {
    const index = accounts.findIndex((account) => account.id === id)
    return index === -1
      ? t('finances.accounts.history.removedAccount')
      : accounts[index].name.trim() ||
          t('finances.accounts.move.unnamed', { number: index + 1 })
  }
  const history =
    accounts.find((account) => account.id === accountId)?.history ?? []

  return (
    <Modal
      open={open}
      setOpen={setOpen}
      title={t('finances.accounts.history.titleFor', {
        name: nameOf(accountId),
      })}
      description={t('finances.accounts.history.description', {
        count: maximumBalanceRecords,
      })}
    >
      {history.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted-foreground">
          {t('finances.accounts.history.empty')}
        </p>
      ) : (
        <ol
          data-balance-history
          className="grid divide-y rounded-lg border bg-muted/40 px-3 text-sm"
        >
          {history
            .toReversed()
            .map(
              (
                { at, change, balance, cause, description, category, account },
                index,
              ) => (
                <li
                  key={history.length - index}
                  className="flex items-start justify-between gap-3 py-2"
                >
                  <div className="min-w-0 wrap-anywhere">
                    <p>
                      {t(`finances.accounts.history.cause.${cause}`, {
                        name: nameOf(account),
                      })}
                      {(description || category) && (
                        <span className="text-muted-foreground">
                          {' · '}
                          {description ||
                            t(`finances.form.category.${category}.label`)}
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {time.format(at)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right tabular-nums">
                    <p
                      className={cn('font-medium', differenceClassName(change))}
                    >
                      {money(change, book, true)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      <span className="sr-only">
                        {t('finances.accounts.history.balance')}{' '}
                      </span>
                      {money(balance, book)}
                    </p>
                  </div>
                </li>
              ),
            )}
        </ol>
      )}
    </Modal>
  )
}
