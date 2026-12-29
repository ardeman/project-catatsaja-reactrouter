// The amounts an entry has had: the first one, each change after it, with the
// calculations typed for it and the rate of a foreign one, if any. Kept on the
// entry itself, so it is encrypted, shared and undone with it. No app imports, so `pnpm test:unit`
// can run it.

type TCurrencyLike = {
  code: string
  symbol: string
  maximumFractionDigits: number
}

type TAmountRecord = {
  amount: number
  currency: TCurrencyLike
  // Book-currency units for 1 unit of `currency`; only on an amount in
  // another currency than the book's.
  rate?: number
  // As math-expression reads it ("10000+11900"), without anyone's separators.
  expression?: string
  // The same, for the rate.
  rateExpression?: string
  // The calculation typed for a foreign entry's total in the book's currency,
  // which its amount was worked out from.
  totalExpression?: string
  // Milliseconds; missing on an amount from before histories were kept.
  at?: number
}

type TCalculations = Pick<
  TAmountRecord,
  'expression' | 'rateExpression' | 'totalExpression'
>

type TEntryLike = {
  amount: number
  currency: TCurrencyLike
  rate: number
  amounts?: TAmountRecord[]
}

// The first amount and the newest ones are kept, so an entry changed often
// doesn't grow without end.
export const maximumAmounts = 20

type TAmount = Pick<TAmountRecord, 'amount' | 'currency' | 'rate'>

const isSameAmount = (a: TAmount, b: TAmount) =>
  a.amount === b.amount &&
  a.currency.code === b.currency.code &&
  a.rate === b.rate

// An entry's amount as the history keeps it. No undefined fields: Firestore
// refuses them.
const toAmount = (
  { amount, currency, rate }: TEntryLike,
  book: Pick<TCurrencyLike, 'code'>,
): TAmount => ({
  amount,
  currency,
  ...(currency.code !== book.code && { rate }),
})

// An entry's amounts (oldest first) once it is saved with `next`, in a book
// in the currency `book`. Unchanged when the amount, its rate and its
// calculations are all as before.
export const recordAmount = (
  previous: TEntryLike | undefined,
  next: Omit<TEntryLike, 'amounts'> & TCalculations & { at: number },
  book: Pick<TCurrencyLike, 'code'>,
): TAmountRecord[] | undefined => {
  const { expression, rateExpression, totalExpression, at } = next
  const amount = toAmount(next, book)
  const replaced = previous && toAmount(previous, book)
  const past = [...(previous?.amounts ?? [])]
  const last = past.at(-1)
  if (
    replaced &&
    isSameAmount(replaced, amount) &&
    (!expression || expression === last?.expression) &&
    (!rateExpression || rateExpression === last?.rateExpression) &&
    (!totalExpression || totalExpression === last?.totalExpression)
  )
    return previous.amounts
  // The amount being replaced, when it isn't in the history yet (an entry
  // from before histories, a receipt or a recurring entry).
  if (replaced && (!last || !isSameAmount(last, replaced))) past.push(replaced)
  const amounts = [
    ...past,
    {
      ...amount,
      at,
      ...(expression && { expression }),
      ...(rateExpression && { rateExpression }),
      ...(totalExpression && { totalExpression }),
    },
  ]
  return amounts.length > maximumAmounts
    ? [amounts[0], ...amounts.slice(1 - maximumAmounts)]
    : amounts
}

// Whether the history says more than the entry's own amount does.
export const hasAmountHistory = (amounts: TAmountRecord[] = []) =>
  amounts.length > 1 ||
  amounts.some(
    ({ expression, rateExpression, totalExpression }) =>
      expression || rateExpression || totalExpression,
  )
