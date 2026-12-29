// Entries linked to one of a book's accounts (a wallet, a bank account):
// adding, changing or deleting one changes that account's balance with it.
// No app imports, so `pnpm test:unit` can run it.

type TEntryLike = {
  type: 'income' | 'expense'
  quantity: number
  amount: number
  rate: number
  account?: string
}

type TAccountLike = { id: string; balance: number | null }

// The entry linked to `account`, or to none: an entry without one has no
// `account` key (Firestore refuses undefined).
export const linkAccount = <T extends object>(
  { account: _previous, ...entry }: T & { account?: string },
  account?: string,
) => (account ? { ...entry, account } : entry) as T & { account?: string }

// The accounts once `removed` entries are gone and `added` ones are in: a
// changed entry is both, as it was and as it is. Each entry counts rounded to
// the book's smallest unit, so taking it out gives back exactly what putting
// it in took. A balance not entered yet counts as 0; accounts no entry
// touches, and links to an account since removed, are left alone.
export const applyToAccounts = <T extends TAccountLike>(
  accounts: T[] = [],
  {
    removed = [],
    added = [],
  }: { removed?: TEntryLike[]; added?: TEntryLike[] },
  fractionDigits: number,
): T[] => {
  const unit = 10 ** fractionDigits
  const changes = new Map<string, number>()
  const count = (entries: TEntryLike[], direction: 1 | -1) => {
    for (const { account, type, quantity, amount, rate } of entries) {
      if (!account) continue
      const units = Math.round(quantity * amount * rate * unit)
      const signed = type === 'income' ? units : -units
      changes.set(account, (changes.get(account) ?? 0) + direction * signed)
    }
  }
  count(removed, -1)
  count(added, 1)
  return accounts.map((account) => {
    const change = changes.get(account.id)
    if (!change) return account
    // A balance being typed is text until saved.
    const units = Math.round((Number(account.balance) || 0) * unit)
    return { ...account, balance: (units + change) / unit }
  })
}
