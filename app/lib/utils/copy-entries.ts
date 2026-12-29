// Copies of a book's entries for another book. No app imports, so
// `pnpm test:unit` can run it.

type TEntryLike = {
  id: string
  date: string
  currency: { code: string }
  rate: number
  goal?: string
  account?: string
  amounts?: unknown[]
}

type TCopyOptions = {
  // The currency of the book they go to.
  currency: string
  // Its units for 1 unit of the currency of the book they come from.
  bookRate: number
  // YYYY-MM-DD for every copy; left out, each keeps its own date.
  date?: string
  newId: () => string
}

// Each copy keeps what was paid, in its own currency, valued in the other
// book's currency. A savings goal and an account belong to the first book, so
// the links to them are left out, and so is the history of its amounts: the other book may be
// shared with other people.
export const copyEntries = <T extends TEntryLike>(
  entries: T[],
  { currency, bookRate, date, newId }: TCopyOptions,
): T[] =>
  entries.map((entry) => {
    const { goal: _goal, account: _account, amounts: _amounts, ...rest } = entry
    return {
      ...rest,
      id: newId(),
      date: date ?? entry.date,
      rate:
        entry.currency.code === currency
          ? 1
          : bookRate === 1
            ? entry.rate
            : Number((entry.rate * bookRate).toPrecision(8)),
    } as T
  })

// Whether copying needs the rate between the two books' currencies.
export const needsBookRate = (
  entries: Pick<TEntryLike, 'currency'>[],
  from: string,
  to: string,
) => from !== to && entries.some((entry) => entry.currency.code !== to)
