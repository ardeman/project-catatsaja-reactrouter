import { Plus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { Trans, useTranslation } from 'react-i18next'

import { Difference, differenceClassName } from '~/components/base/difference'
import { Input } from '~/components/base/input'
import { Modal } from '~/components/base/modal'
import { NumberInput } from '~/components/base/number-input'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '~/components/base/tooltip'
import { Button } from '~/components/ui/button'
import { useHideAmounts } from '~/lib/hooks/use-hide-amounts'
import { useMoney } from '~/lib/hooks/use-money'
import { TFinanceCurrency, TFinanceForm } from '~/lib/types/finance'
import { moveBetweenAccounts, recordTyped } from '~/lib/utils/account-entries'
import { accountsDifference, sumAccounts } from '~/lib/utils/finance'
import { cn } from '~/lib/utils/shadcn'

import { AccountMenu } from './account-menu'
import { BalanceHistory } from './balance-history'
import { MoveMoney } from './move-money'
import { ReorderHandle, TAccountDrag } from './reorder-handle'

type TProperties = {
  book: TFinanceCurrency
  balance: number
  isReadOnly: boolean
}

// What the person actually holds, checked against the book's balance. Shown
// inside the summary card, below the book's totals.
export const Accounts = ({ book, balance, isReadOnly }: TProperties) => {
  const { t } = useTranslation()
  const money = useMoney()
  const [hidden] = useHideAmounts()
  const { control, getValues, setValue } = useFormContext<TFinanceForm>()
  // Rows are keyed by their own id, not by react-hook-form's field array
  // keys: those are regenerated whenever the saved book comes back, which
  // remounted the inputs while typing.
  const accounts = useWatch({ control, name: 'accounts' }) ?? []
  const [addedId, setAddedId] = useState<string>()
  const [isDifferenceHintOpen, setIsDifferenceHintOpen] = useState(false)
  const [isMoveOpen, setIsMoveOpen] = useState(false)
  // The account whose menu opened Move money, so that account is the source.
  const [moveFrom, setMoveFrom] = useState<string>()
  const [isHistoryOpen, setIsHistoryOpen] = useState(false)
  const [historyId, setHistoryId] = useState<string>()
  // The balance being typed, until its field is left: the time of its record
  // in the history, so the whole typing counts as one change.
  const typing = useRef<{ id: string; at: number }>(undefined)
  const [isArranging, setIsArranging] = useState(false)
  const [removing, setRemoving] = useState<{ id: string; name: string }>()
  const [dragPreview, setDragPreview] = useState<TAccountDrag>()
  const arrangeFocus = useRef<string>(undefined)
  const canArrange = !isReadOnly && accounts.length > 1
  const arranging = canArrange && isArranging
  useEffect(() => {
    if (!arranging) return
    const id = arrangeFocus.current
    arrangeFocus.current = undefined
    // The menu puts focus back on its button as it closes. Move it to the
    // grip after that, so the arrow keys can arrange straight away.
    const frame = id
      ? requestAnimationFrame(() =>
          document
            .querySelector<HTMLElement>(
              `[data-account-handle="${CSS.escape(id)}"]`,
            )
            ?.focus(),
        )
      : undefined
    const stop = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsArranging(false)
    }
    addEventListener('keydown', stop)
    return () => {
      if (frame !== undefined) cancelAnimationFrame(frame)
      removeEventListener('keydown', stop)
    }
  }, [arranging])

  if (isReadOnly && accounts.length === 0) return null

  const actual = sumAccounts(accounts)
  const difference = accountsDifference(
    accounts,
    balance,
    book.maximumFractionDigits,
  )

  const handleAdd = () => {
    const id = crypto.randomUUID()
    setAddedId(id)
    setValue(
      'accounts',
      [...(getValues('accounts') ?? []), { id, name: '', balance: null }],
      { shouldDirty: true },
    )
  }

  const handleType = (index: number, value: string) => {
    const account = getValues(`accounts.${index}`)
    if (!account) return
    const at = Date.now()
    const history = recordTyped(account, value, book.maximumFractionDigits, {
      at,
      since: typing.current?.id === account.id ? typing.current.at : undefined,
    })
    typing.current = { id: account.id, at }
    setValue(`accounts.${index}.history`, history, { shouldDirty: true })
  }

  const handleRemove = (id: string) => {
    const next = (getValues('accounts') ?? []).filter(
      (account) => account.id !== id,
    )
    setValue('accounts', next, { shouldDirty: true })
    if (next.length < 2) setIsArranging(false)
  }

  const handleMove = (from: number, to: number) => {
    const next = [...(getValues('accounts') ?? [])]
    if (
      from === to ||
      from < 0 ||
      to < 0 ||
      from >= next.length ||
      to >= next.length
    )
      return
    const [account] = next.splice(from, 1)
    next.splice(to, 0, account)
    setValue('accounts', next, { shouldDirty: true })
  }

  const drop =
    dragPreview && dragPreview.source !== dragPreview.target
      ? {
          index: dragPreview.target,
          side:
            dragPreview.source < dragPreview.target
              ? ('after' as const)
              : ('before' as const),
        }
      : undefined

  return (
    <TooltipProvider>
      <div className="grid grid-cols-1 gap-2 border-t pt-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs text-muted-foreground">
            {t('finances.accounts.title')}
          </h2>
          {!isReadOnly && (
            <div className="-my-1 -mr-2 flex items-center">
              {arranging && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsArranging(false)}
                >
                  {t('finances.accounts.arrangeDone')}
                </Button>
              )}
              <Tooltip
                // Explains the section until the first account is added.
                open={accounts.length > 0 ? false : undefined}
              >
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="gap-1"
                    onClick={handleAdd}
                  >
                    <Plus className="size-3.5" />
                    {t('finances.accounts.add')}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{t('finances.accounts.hint')}</TooltipContent>
              </Tooltip>
            </div>
          )}
        </div>

        {accounts.length > 0 && (
          <>
            <ul
              className="grid min-w-0 gap-1.5"
              onBlur={() => {
                typing.current = undefined
              }}
            >
              {accounts.map((account, index) => {
                const isDragging = dragPreview?.source === index
                const dropSide = drop?.index === index ? drop.side : undefined
                return (
                  <li
                    key={account.id}
                    data-account-index={index}
                    data-account-dragging={isDragging || undefined}
                    data-account-drop={dropSide}
                    className={cn(
                      'motion-enter relative grid min-w-0 items-start gap-1.5 [&_input]:h-8 [&_input]:min-w-0 [&_input]:text-sm [&>*]:min-w-0',
                      arranging
                        ? 'grid-cols-[auto_minmax(0,3fr)_minmax(0,2fr)] xl:grid-cols-[auto_minmax(0,1.35fr)_minmax(6.25rem,0.65fr)]'
                        : 'grid-cols-[minmax(0,3fr)_minmax(0,2fr)_auto] xl:grid-cols-[minmax(0,1.35fr)_minmax(6.25rem,0.65fr)_auto]',
                      isDragging && 'opacity-50',
                      dropSide && 'bg-primary/5',
                    )}
                  >
                    {dropSide && (
                      <span
                        aria-hidden="true"
                        data-account-drop-marker
                        className={cn(
                          'pointer-events-none absolute inset-x-0 z-10 h-0.5 rounded-full bg-primary before:absolute before:-top-0.5 before:left-0 before:size-1.5 before:rounded-full before:bg-primary',
                          dropSide === 'before' ? '-top-0.5' : '-bottom-0.5',
                        )}
                      />
                    )}
                    {arranging && (
                      <ReorderHandle
                        index={index}
                        count={accounts.length}
                        accountId={account.id}
                        name={
                          account.name ||
                          t('finances.accounts.move.unnamed', {
                            number: index + 1,
                          })
                        }
                        onMove={(target) => handleMove(index, target)}
                        onPreview={setDragPreview}
                      />
                    )}
                    <Input<TFinanceForm>
                      name={`accounts.${index}.name`}
                      label={t('finances.accounts.name.label')}
                      labelClassName="sr-only"
                      // The hidden label must not push the input down.
                      className="[&>:not([hidden])~:not([hidden])]:mt-0"
                      placeholder={t('finances.accounts.name.placeholder')}
                      readOnly={isReadOnly}
                      autoComplete="off"
                      autoFocus={account.id === addedId} // eslint-disable-line jsx-a11y/no-autofocus -- the row just added
                    />
                    {hidden ? (
                      // Editing needs the real number; show amounts again
                      // to type a new balance.
                      <p
                        className="flex h-8 items-center justify-end px-3 text-sm tabular-nums"
                        aria-label={t('finances.accounts.balance.label')}
                      >
                        {money(Number(account.balance) || 0, book)}
                      </p>
                    ) : (
                      <NumberInput
                        name={`accounts.${index}.balance`}
                        allowMath
                        fractionDigits={book.maximumFractionDigits}
                        accessibleLabel={t('finances.accounts.balance.label')}
                        placeholder="0"
                        disabled={isReadOnly}
                        onType={(value) => handleType(index, value)}
                        className="[&_input]:text-right [&_input]:tabular-nums"
                      />
                    )}
                    {!arranging && (
                      <AccountMenu
                        name={
                          account.name ||
                          t('finances.accounts.move.unnamed', {
                            number: index + 1,
                          })
                        }
                        canMove={!isReadOnly && accounts.length > 1}
                        canArrange={canArrange}
                        isReadOnly={isReadOnly}
                        onHistory={() => {
                          setHistoryId(account.id)
                          setIsHistoryOpen(true)
                        }}
                        onMove={() => {
                          setMoveFrom(account.id)
                          setIsMoveOpen(true)
                        }}
                        onArrange={() => {
                          arrangeFocus.current = account.id
                          setIsArranging(true)
                        }}
                        onRemove={() =>
                          setRemoving({
                            id: account.id,
                            name:
                              account.name ||
                              t('finances.accounts.move.unnamed', {
                                number: index + 1,
                              }),
                          })
                        }
                      />
                    )}
                  </li>
                )
              })}
            </ul>

            {/* The same columns as the rows above (without the remove
              button), so totals line up under the balances. Amounts stay
              on one line; their column widens only when one doesn't fit
              (large text on a phone). In the narrow side column of wide
              screens, the name gets more of the width than the balance. */}
            <dl
              className={cn(
                'grid min-w-0 grid-cols-[minmax(0,3fr)_minmax(max-content,2fr)] items-center gap-x-1.5 gap-y-1 xl:grid-cols-[minmax(0,1.35fr)_minmax(max-content,0.65fr)]',
                // Line up with the name and balance columns, past the grip
                // while arranging and past the account menu otherwise.
                arranging && 'pl-9.5',
                !arranging && 'pr-3.5',
              )}
            >
              <dt className="text-xs text-muted-foreground">
                {t('finances.accounts.total')}
              </dt>
              <dd className="pr-[calc(--spacing(3)+1px)] text-right text-sm font-medium whitespace-nowrap tabular-nums">
                {money(actual, book)}
              </dd>
              <dt className="text-xs text-muted-foreground">
                {t('finances.accounts.difference')}
              </dt>
              <dd
                className={cn(
                  'pr-[calc(--spacing(3)+1px)] text-right text-sm font-medium whitespace-nowrap tabular-nums',
                  differenceClassName(difference),
                )}
              >
                <Tooltip
                  open={isDifferenceHintOpen}
                  onOpenChange={setIsDifferenceHintOpen}
                >
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      className="cursor-help text-right underline decoration-dotted underline-offset-4"
                      // Opens on tap as well as on hover and focus.
                      onClick={(event) => {
                        event.preventDefault()
                        setIsDifferenceHintOpen(true)
                      }}
                    >
                      <Difference
                        difference={difference}
                        book={book}
                      />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>
                    {difference === 0
                      ? t('finances.accounts.match')
                      : t(
                          difference > 0
                            ? 'finances.accounts.more'
                            : 'finances.accounts.less',
                        )}
                  </TooltipContent>
                </Tooltip>
              </dd>
            </dl>
          </>
        )}
      </div>
      <BalanceHistory
        open={isHistoryOpen}
        setOpen={setIsHistoryOpen}
        accounts={accounts}
        accountId={historyId}
        book={book}
      />
      {!isReadOnly && (
        <Modal
          open={removing !== undefined}
          setOpen={(next) => {
            const isOpen =
              typeof next === 'function' ? next(removing !== undefined) : next
            if (!isOpen) setRemoving(undefined)
          }}
          title={
            <Trans
              i18nKey="form.delete"
              values={{ item: removing?.name }}
              components={{ span: <span className="text-primary" /> }}
            />
          }
          handleConfirm={() => {
            if (removing) handleRemove(removing.id)
            setRemoving(undefined)
          }}
          confirmLabel={t('finances.accounts.remove')}
          variant="destructive"
        >
          {removing?.name}
        </Modal>
      )}
      {!isReadOnly && (
        <MoveMoney
          open={isMoveOpen}
          setOpen={setIsMoveOpen}
          accounts={accounts}
          fromId={moveFrom}
          book={book}
          onMove={(transfer) =>
            setValue(
              'accounts',
              moveBetweenAccounts(
                getValues('accounts') ?? [],
                transfer,
                book.maximumFractionDigits,
              ),
              { shouldDirty: true },
            )
          }
        />
      )}
    </TooltipProvider>
  )
}
