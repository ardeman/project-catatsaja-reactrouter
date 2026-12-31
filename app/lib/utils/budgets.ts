// A book's budgets: a limit per expense category or on all of the book's
// spending, all of them for each month, from payday to payday, or for the
// whole book, and what is left of each. Computed in the browser, in the
// book's currency; nothing is stored but the limits. No app imports, so
// `pnpm test:unit` can run it.

type TEntryLike = {
  date: string
  type: 'income' | 'expense'
  category: string
  quantity: number
  amount: number
  rate: number
}

export type TBudgetPeriod = 'month' | 'payday' | 'book'

type TBudget = {
  id: string
  category: string
  limit: number | null
  period?: TBudgetPeriod
}

export type TBudgetUsage = {
  id: string
  category: string
  period: TBudgetPeriod
  limit: number
  spent: number
  // Negative once spending goes over the limit.
  left: number
  share: number
}

export type TBudgetRange = {
  // Today, as YYYY-MM-DD. Needed for a payday period.
  today?: string
  // Day of the month, 1 to 31. Missing, a payday budget falls back to the
  // calendar month.
  payday?: number | null
}

export type TPaydayCycle = {
  start: string
  end: string
  next: string
  // Days from today through the day before the next payday, today included.
  daysLeft: number
}

// The category of the budget that limits all of the book's spending.
export const wholeBook = 'all'

// The month of a YYYY-MM-DD date, as YYYY-MM.
export const monthOf = (date: string) => date.slice(0, 7)

const addMonths = (month: string, count = 1) => {
  const [year, monthIndex] = month.split('-').map(Number)
  const date = new Date(Date.UTC(year, monthIndex - 1 + count, 1))
  return date.toISOString().slice(0, 7)
}

const daysIn = (month: string) => {
  const [year, monthIndex] = month.split('-').map(Number)
  return new Date(Date.UTC(year, monthIndex, 0)).getUTCDate()
}

const paydayIn = (month: string, payday: number) =>
  `${month}-${String(Math.min(payday, daysIn(month))).padStart(2, '0')}`

const addDays = (date: string, count: number) => {
  const value = new Date(`${date}T00:00:00Z`)
  value.setUTCDate(value.getUTCDate() + count)
  return value.toISOString().slice(0, 10)
}

const daysBetween = (from: string, to: string) =>
  Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
      86_400_000,
  )

// The payday cycle that contains today: from this payday (or the previous
// one) through the day before the next. A payday past a month's end falls
// on its last day. On payday itself a new cycle starts.
export const paydayCycle = (today: string, payday: number): TPaydayCycle => {
  const month = today.slice(0, 7)
  const thisPayday = paydayIn(month, payday)
  const isOnOrAfterPayday = today >= thisPayday
  const start = isOnOrAfterPayday
    ? thisPayday
    : paydayIn(addMonths(month, -1), payday)
  const next = isOnOrAfterPayday
    ? paydayIn(addMonths(month), payday)
    : thisPayday
  const end = addDays(next, -1)
  return { start, end, next, daysLeft: daysBetween(today, end) + 1 }
}

// What is left of a budget, spread over the days still in the cycle.
// Over budget, there is nothing left to spend a day.
export const dailyAllowance = (left: number, daysLeft: number) =>
  daysLeft > 0 ? Math.max(left, 0) / daysLeft : 0

const periods = new Set<TBudgetPeriod>(['month', 'payday', 'book'])

const isPeriod = (value: unknown): value is TBudgetPeriod =>
  typeof value === 'string' && periods.has(value as TBudgetPeriod)

// Limits arrive as typed text ("1500000") until saved as numbers; one left
// empty is saved as null. A category keeps the first budget that has it
// (two devices may have added one each at once). The period is one choice for
// all budgets, stored on each: the first budget's.
export const normalizeBudgets = <T extends TBudget>(budgets: T[] = []): T[] => {
  const seen = new Set<string>()
  const period = isPeriod(budgets[0]?.period) ? budgets[0].period : undefined
  return budgets
    .filter((budget) => {
      if (seen.has(budget.category)) return false
      seen.add(budget.category)
      return true
    })
    .map((budget) => {
      const text = String(budget.limit ?? '')
      const limit = Number(text)
      return {
        ...budget,
        ...(period && { period }),
        limit: text === '' || Number.isNaN(limit) ? null : limit,
      }
    })
}

// What each budget has spent and what is left: in a month (YYYY-MM), in the
// payday cycle that contains today, or since the book began. The most used
// first, after the one on all spending. Budgets without a limit above 0 are
// left out. A payday budget without a payday counts this month.
export const budgetUsage = (
  entries: TEntryLike[],
  budgets: TBudget[] = [],
  month: string,
  range: TBudgetRange = {},
): TBudgetUsage[] => {
  const cycle =
    range.today && range.payday
      ? paydayCycle(range.today, range.payday)
      : undefined
  // Per category, plus the whole book's, for the month, the payday cycle
  // and all time.
  const spent = {
    month: new Map<string, number>(),
    payday: new Map<string, number>(),
    book: new Map<string, number>(),
  }
  const add = (totals: Map<string, number>, key: string, total: number) =>
    totals.set(key, (totals.get(key) ?? 0) + total)
  for (const entry of entries) {
    if (entry.type !== 'expense') continue
    const total = entry.quantity * entry.amount * entry.rate
    add(spent.book, entry.category, total)
    add(spent.book, wholeBook, total)
    if (monthOf(entry.date) === month) {
      add(spent.month, entry.category, total)
      add(spent.month, wholeBook, total)
    }
    if (!cycle || entry.date < cycle.start || entry.date > cycle.end) continue
    add(spent.payday, entry.category, total)
    add(spent.payday, wholeBook, total)
  }
  return normalizeBudgets(budgets)
    .filter((budget) => (budget.limit ?? 0) > 0)
    .map((budget) => {
      const limit = budget.limit ?? 0
      const stored = budget.period ?? 'month'
      const period = stored === 'payday' && !cycle ? 'month' : stored
      const used = spent[period].get(budget.category) ?? 0
      return {
        id: budget.id,
        category: budget.category,
        period,
        limit,
        spent: used,
        left: limit - used,
        share: used / limit,
      }
    })
    .toSorted(
      (a, b) =>
        Number(b.category === wholeBook) - Number(a.category === wholeBook) ||
        b.share - a.share,
    )
}
