import {
  TFinanceCurrency,
  TFinanceEntry,
  TFinanceResponse,
  TReceipt,
} from '~/lib/types/finance'
import { TCurrency } from '~/lib/types/settings'
import { TEntryFilter } from '~/lib/utils/entry-filter'
import { TGroupBy } from '~/lib/utils/finance-analysis'

export type TAnalysisOptions = {
  // Only its period and dates are used.
  range: TEntryFilter
  // Unset until the person picks one: the grouping that suits the range.
  groupBy?: TGroupBy
}

export type TFormProperties = {
  finance?: TFinanceResponse
}

export type TEntryFormProperties = {
  onClose: () => void
  // The entry being edited; a new one when undefined.
  entry?: TFinanceEntry
  // A new entry's date (yyyy-mm-dd); today when undefined.
  date?: string
  book: TFinanceCurrency
  currencies: TCurrency[]
  // Past entries from every book, newest first, for category suggestions.
  history: TFinanceEntry[]
  onSave: (entry: TFinanceEntry) => void
  onDelete: (id: string) => void
  // Where the unsaved new entry is kept (lib/utils/drafts); none, no draft.
  draftKey?: string
  // An encrypted book: the draft is kept for this tab only.
  isPrivate?: boolean
  // The book's savings goals, to link an expense to.
  goals?: TGoalChoice[]
  // The book's accounts, to take money from or put it into.
  accounts?: TAccountChoice[]
  // Makes a new entry repeat each month; none, no "Repeat every month".
  onRepeat?: (entry: TFinanceEntry) => void
}

export type TQuickAddProperties = {
  book: TFinanceCurrency
  currencies: TCurrency[]
  // Past entries from every book, newest first, for category suggestions.
  history: TFinanceEntry[]
  onAdd: (entries: TFinanceEntry[]) => void
  // Quick add's unsaved text (lib/utils/drafts); none, no draft.
  draftKey?: string
  isPrivate?: boolean
  // The book's savings goals, to link the expenses to.
  goals?: TGoalChoice[]
  // The book's accounts, to take money from or put it into.
  accounts?: TAccountChoice[]
}

export type TReceiptReviewProperties = Pick<
  TQuickAddProperties,
  'book' | 'currencies' | 'history' | 'onAdd' | 'goals' | 'accounts'
> & {
  receipt: TReceipt
  onCancel: () => void
}

// One of the book's accounts an entry can be linked to, named for a list.
export type TAccountChoice = { id: string; name: string }

// A savings goal an expense can be linked to.
export type TGoalChoice = {
  id: string
  name: string
  // Done ones are offered only to an entry already linked to them.
  done: boolean
}
