// How the balances of a book's accounts (a wallet, a bank account) change, and
// the history each account keeps of it: entries linked to one (adding,
// changing or deleting them changes its balance too), money moved between two,
// and a balance typed by hand. The history is on the account itself, so it is
// encrypted, shared and undone with the balance. No app imports, so
// `pnpm test:unit` can run it.

type TEntryLike = {
  id: string
  type: 'income' | 'expense'
  category: string
  description: string
  quantity: number
  amount: number
  rate: number
  account?: string
}

type TBalanceRecord = {
  // Milliseconds.
  at: number
  change: number
  // The balance after it.
  balance: number
  cause:
    | 'added'
    | 'changed'
    | 'deleted'
    // The entry was linked to this account, or no longer is.
    | 'movedIn'
    | 'movedOut'
    // Money moved to or from the account `account`.
    | 'sent'
    | 'received'
    | 'typed'
  // The entry as it was then: its description, or its category without one.
  description?: string
  category?: string
  account?: string
}

type TAccountLike = {
  id: string
  balance: number | null
  history?: TBalanceRecord[]
}

// The newest ones are kept, so an account used often doesn't grow without end.
export const maximumBalanceRecords = 100
// Enough to recognise an entry by.
const maximumDescription = 80

// A balance in the book's smallest unit, so sums are exact. One not entered
// yet counts as 0; one being typed is text until saved, and an unfinished
// calculation counts as 0 too, as it is saved empty.
const toUnits = (balance: unknown, unit: number) =>
  Math.round((Number(balance) || 0) * unit)

// The account after a change of `change` units. No undefined fields:
// Firestore refuses them.
const changeBalance = <T extends TAccountLike>(
  account: T,
  change: number,
  unit: number,
  record: Omit<TBalanceRecord, 'change' | 'balance'>,
): T => {
  const balance = (toUnits(account.balance, unit) + change) / unit
  return {
    ...account,
    balance,
    history: [
      ...(account.history ?? []),
      { ...record, change: change / unit, balance },
    ].slice(-maximumBalanceRecords),
  }
}

const describe = ({ description, category }: TEntryLike) => {
  const text = description.trim()
  return text
    ? { description: [...text].slice(0, maximumDescription).join('') }
    : { category }
}

// The entry linked to `account`, or to none: an entry without one has no
// `account` key (Firestore refuses undefined).
export const linkAccount = <T extends object>(
  { account: _previous, ...entry }: T & { account?: string },
  account?: string,
) => (account ? { ...entry, account } : entry) as T & { account?: string }

// The accounts once `removed` entries are gone and `added` ones are in: a
// changed entry is both, as it was and as it is. Each entry counts rounded to
// the book's smallest unit, so taking it out gives back exactly what putting
// it in took. Accounts no entry touches, and links to an account since
// removed, are left alone.
export const applyToAccounts = <T extends TAccountLike>(
  accounts: T[] = [],
  {
    removed = [],
    added = [],
  }: { removed?: TEntryLike[]; added?: TEntryLike[] },
  fractionDigits: number,
  at = Date.now(),
): T[] => {
  const unit = 10 ** fractionDigits
  const worth = ({ type, quantity, amount, rate }: TEntryLike) => {
    const units = Math.round(quantity * amount * rate * unit)
    return type === 'income' ? units : -units
  }
  const before = new Map(removed.map((entry) => [entry.id, entry]))
  const after = new Map(added.map((entry) => [entry.id, entry]))
  const changes: {
    entry: TEntryLike
    change: number
    cause: TBalanceRecord['cause']
  }[] = []
  for (const entry of removed) {
    const next = after.get(entry.id)
    // Counted below, as one change.
    if (next && next.account === entry.account) continue
    const cause = next ? 'movedOut' : 'deleted'
    changes.push({ entry, change: -worth(entry), cause })
  }
  for (const entry of added) {
    const previous = before.get(entry.id)
    changes.push(
      previous && previous.account === entry.account
        ? { entry, change: worth(entry) - worth(previous), cause: 'changed' }
        : {
            entry,
            change: worth(entry),
            cause: previous ? 'movedIn' : 'added',
          },
    )
  }
  return accounts.map((account) => {
    let next = account
    for (const { entry, change, cause } of changes)
      if (change && entry.account === account.id)
        next = changeBalance(next, change, unit, {
          at,
          cause,
          ...describe(entry),
        })
    return next
  })
}

// The accounts after moving an amount from one to another.
export const moveBetweenAccounts = <T extends TAccountLike>(
  accounts: T[],
  { from, to, amount }: { from: string; to: string; amount: number },
  fractionDigits: number,
  at = Date.now(),
): T[] => {
  const unit = 10 ** fractionDigits
  const change = toUnits(amount, unit)
  if (!change) return accounts
  return accounts.map((account) => {
    if (account.id === from)
      return changeBalance(account, -change, unit, {
        at,
        cause: 'sent',
        account: to,
      })
    return account.id === to
      ? changeBalance(account, change, unit, {
          at,
          cause: 'received',
          account: from,
        })
      : account
  })
}

// The history of `account` once its balance is typed as `typed`. Called for
// every keystroke, so the history always fits the balance whenever it is
// saved or undone; `since` is the time of the record the same typing already
// made, which this one replaces. Typing the old balance back leaves none.
export const recordTyped = (
  account: TAccountLike,
  typed: string,
  fractionDigits: number,
  { at, since }: { at: number; since?: number },
): TBalanceRecord[] => {
  const unit = 10 ** fractionDigits
  const history = account.history ?? []
  const last = history.at(-1)
  const replaced =
    last?.cause === 'typed' && last.at === since ? last : undefined
  const kept = replaced ? history.slice(0, -1) : history
  const before = replaced
    ? toUnits(replaced.balance, unit) - toUnits(replaced.change, unit)
    : toUnits(account.balance, unit)
  const after = toUnits(typed, unit)
  if (after === before) return kept
  return [
    ...kept,
    {
      at,
      cause: 'typed' as const,
      change: (after - before) / unit,
      balance: after / unit,
    },
  ].slice(-maximumBalanceRecords)
}
