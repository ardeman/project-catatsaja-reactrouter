// Turns what Gemini read (a receipt photo, or text someone typed) into
// finance entries. Pure logic, no app imports, so it can be tested on its
// own (tests/receipt.test.mjs): the caller passes the currency, its rate
// and how to pick a category.

type TReceiptLine = {
  description: string
  quantity: number
  // The price of one after that line's own discount. A whole-bill discount
  // is its own line with a negative amount (items stay at full price).
  amount: number
  // How much less the line costs than its printed price (a line discount,
  // or the absolute value on a whole-bill discount line).
  discount: number
}

type TReceipt = {
  merchant: string
  date: string
  currency: string
  items: {
    description: string
    // Clearer product name in the person's language, or "".
    name: string
    quantity: number
    unitPrice: number
    // A discount printed for this line, as a positive number for the line.
    discount: number
  }[]
  charges: { description: string; name: string; amount: number }[]
  discount: number
  total: number
}

// A clearer product name that differs from the printed text, if any.
const clearerName = (line: { description: string; name: string }) => {
  const name = line.name.trim()
  return name && name !== line.description.trim() ? name : undefined
}

// Whether Gemini offered a clearer product name that differs from what was
// printed, so the review can offer to use those names.
export const hasReceiptNames = (receipt: TReceipt) =>
  [...receipt.items, ...receipt.charges].some((line) => clearerName(line))

// A receipt whose line descriptions are the clearer product names when
// offered (printed text otherwise), for turning into entries.
export const receiptWithNames = (receipt: TReceipt): TReceipt => ({
  ...receipt,
  items: receipt.items.map((item) => ({
    ...item,
    description: clearerName(item) ?? item.description,
  })),
  charges: receipt.charges.map((charge) => ({
    ...charge,
    description: clearerName(charge) ?? charge.description,
  })),
})

type TCurrency = { code: string; symbol: string; maximumFractionDigits: number }

type TType = 'income' | 'expense'

type TEntry = {
  id: string
  date: string
  type: TType
  category: string
  description: string
  quantity: number
  amount: number
  currency: TCurrency
  rate: number
}

const round = (value: number, digits: number) => {
  const factor = 10 ** digits
  return Math.round(value * factor) / factor
}

const isPositive = (value: number) => Number.isFinite(value) && value > 0

const isRealDay = (date: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false
  const parsed = new Date(`${date}T00:00:00Z`)
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === date
  )
}

const daysBetween = (from: string, to: string) =>
  (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000

// Older than this, a receipt's date is worth a second look.
const OLD_AFTER_DAYS = 31

// A line Gemini listed as an item that is really a discount or saving
// (Thai "ส่วนลด", Meal Deal, voucher, and the like).
const DISCOUNT_LINE =
  /ส่วนลด|\bdiscounts?\b|\bdisc\.?\b|\bhemat\b|\bpotongan\b|\bpromo\b|\bvouchers?\b|\bsavings?\b|\bmeal\s*deal\b/i

// Buddhist Era → Gregorian (Thai receipts print BE years).
const fromBuddhistEra = (year: number) => year - 543

// YYYY-MM-DD with a Buddhist Era year fixed when Gemini left it as BE
// (25xx) or, on a Thai Baht receipt, as a two-digit BE year misread as
// 19YY or a future 20YY.
export const normalizeReceiptDate = (
  date: string,
  currency: string,
  today = new Date(),
) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return date
  const [yearText, month, day] = date.split('-', 3)
  let year = Number(yearText)
  if (year >= 2400 && year <= 2699) {
    year = fromBuddhistEra(year)
  } else if (currency.trim().toUpperCase() === 'THB') {
    if (year >= 1900 && year <= 1999) {
      // 69 on a Thai receipt → 2569 BE → 2026, misread as 1969.
      year = fromBuddhistEra(2500 + (year % 100))
    } else if (year >= 2000 && year <= 2099) {
      // Same abbreviated BE, misread as 20YY (69 → 2069).
      const asBe = fromBuddhistEra(2500 + (year % 100))
      const todayText = today.toISOString().slice(0, 10)
      const candidate = `${String(asBe).padStart(4, '0')}-${month}-${day}`
      if (date > todayText && candidate <= todayText) year = asBe
    }
  }
  const normalized = `${String(year).padStart(4, '0')}-${month}-${day}`
  return isRealDay(normalized) ? normalized : date
}

export type TReceiptDateIssue =
  'missing' | 'unreadable' | 'future' | 'swapped' | 'old'

// The date to use for a receipt (YYYY-MM-DD; dates are compared as text),
// and why it is worth checking, if it is. A future date that is a past one
// with day and month swapped (12/10 read as 10 December) is taken as that
// past date; other unusable dates become `today`.
export const receiptDate = (
  read: string,
  today: string,
): { date: string; issue?: TReceiptDateIssue } => {
  if (!read.trim()) return { date: today, issue: 'missing' }
  if (!isRealDay(read)) return { date: today, issue: 'unreadable' }
  if (read > today) {
    const [year, month, day] = read.split('-', 3)
    const swapped = `${year}-${day}-${month}`
    return isRealDay(swapped) && swapped <= today
      ? { date: swapped, issue: 'swapped' }
      : { date: today, issue: 'future' }
  }
  return daysBetween(read, today) > OLD_AFTER_DAYS
    ? { date: read, issue: 'old' }
    : { date: read }
}

// Its lines: purchased items (after each line's own discount only), then
// savings that aren't tied to one item (a negative unit price, or the
// bill's discount as its own negative line), then charges. Purchased
// prices stay as printed so 20+49+15+15 − 5 reads as 99 − 5 = 94.
export const receiptLines = (
  receipt: TReceipt,
  fractionDigits: number,
): TReceiptLine[] => {
  const purchases: TReceiptLine[] = []
  const savings: TReceiptLine[] = []
  for (const item of receipt.items) {
    const quantity = isPositive(item.quantity) ? item.quantity : 1
    const printed = round(quantity * item.unitPrice, fractionDigits)
    if (printed === 0 || !Number.isFinite(printed)) continue
    // A discount kept as its own line (negative price).
    if (printed < 0) {
      savings.push({
        description: item.description.trim(),
        quantity: 1,
        amount: printed,
        discount: -printed,
      })
      continue
    }
    const discount = isPositive(item.discount)
      ? Math.min(item.discount, printed)
      : 0
    const cost = round(printed - discount, fractionDigits)
    if (!isPositive(cost)) continue
    purchases.push({
      description: item.description.trim(),
      quantity,
      amount: round(cost / quantity, fractionDigits),
      discount: round(discount, fractionDigits),
    })
  }
  const subtotal = purchases.reduce(
    (sum, line) => sum + line.quantity * line.amount,
    0,
  )
  const billDiscount = isPositive(receipt.discount)
    ? Math.min(receipt.discount, subtotal)
    : 0
  if (billDiscount > 0) {
    savings.push({
      description: '',
      quantity: 1,
      amount: round(-billDiscount, fractionDigits),
      discount: round(billDiscount, fractionDigits),
    })
  }
  const charges = receipt.charges
    .filter((charge) => isPositive(charge.amount))
    .map((charge) => ({
      description: charge.description.trim(),
      quantity: 1,
      amount: round(charge.amount, fractionDigits),
      discount: 0,
    }))
  return [...purchases, ...savings, ...charges]
}

// All the discounts on the receipt: on its lines, negative-priced saving
// lines, and on the whole bill.
export const receiptDiscount = (receipt: TReceipt, fractionDigits: number) => {
  let sum = isPositive(receipt.discount) ? receipt.discount : 0
  for (const item of receipt.items) {
    const quantity = isPositive(item.quantity) ? item.quantity : 1
    const printed = quantity * item.unitPrice
    if (printed < 0) sum += -printed
    if (isPositive(item.discount)) sum += item.discount
  }
  return round(sum, fractionDigits)
}

// What the receipt adds up to: its printed total, or the sum of its lines
// when the total couldn't be read.
export const receiptTotal = (receipt: TReceipt, fractionDigits: number) =>
  round(
    isPositive(receipt.total)
      ? receipt.total
      : receiptLines(receipt, fractionDigits).reduce(
          (sum, line) => sum + line.quantity * line.amount,
          0,
        ),
    fractionDigits,
  )

// What the lines add up to, and whether that is too far from the total:
// a misread line, or a charge left out, worth a look before adding.
export const receiptMismatch = (receipt: TReceipt, fractionDigits: number) => {
  const lines = receiptLines(receipt, fractionDigits)
  const sum = round(
    lines.reduce((total, line) => total + line.quantity * line.amount, 0),
    fractionDigits,
  )
  const unit = 10 ** -fractionDigits
  const tolerance =
    unit / 2 +
    lines.reduce((total, line) => total + Math.abs(line.quantity), 0) * unit
  return {
    lines: sum,
    isMismatch:
      Math.abs(sum - receiptTotal(receipt, fractionDigits)) > tolerance,
  }
}

const itemPrinted = (item: TReceipt['items'][number]) => {
  const quantity = isPositive(item.quantity) ? item.quantity : 1
  return quantity * item.unitPrice
}

const itemLabel = (item: TReceipt['items'][number]) =>
  `${item.description} ${item.name}`

// Turns Gemini's misread discount lines (listed as positive purchases)
// into their own negative-priced saving lines when that makes the lines
// match the printed total — keeps the label, doesn't guess a product.
const reclassifyDiscountItems = (receipt: TReceipt): TReceipt => {
  if (!isPositive(receipt.total)) return receipt
  // Two decimals covers THB and similar; IDR whole amounts still match.
  const digits = 2
  if (!receiptMismatch(receipt, digits).isMismatch) return receipt
  const candidates = receipt.items.flatMap((item, index) =>
    DISCOUNT_LINE.test(itemLabel(item)) && isPositive(itemPrinted(item))
      ? [index]
      : [],
  )
  if (candidates.length === 0) return receipt
  const tryFlip = (indices: number[]) => {
    const flipped = new Set(indices)
    const next: TReceipt = {
      ...receipt,
      items: receipt.items.map((item, index) => {
        if (!flipped.has(index)) return item
        const value = Math.abs(itemPrinted(item))
        return {
          ...item,
          quantity: 1,
          unitPrice: -value,
          discount: 0,
        }
      }),
    }
    return receiptMismatch(next, digits).isMismatch ? undefined : next
  }
  for (const index of candidates) {
    const fixed = tryFlip([index])
    if (fixed) return fixed
  }
  return tryFlip(candidates) ?? receipt
}

// Fixes what Gemini often misreads before the review: Buddhist Era dates
// and discount lines listed as purchased items.
export const normalizeReceipt = (receipt: TReceipt): TReceipt =>
  reclassifyDiscountItems({
    ...receipt,
    date: normalizeReceiptDate(receipt.date, receipt.currency),
  })

type TCategoryGuess = { category: string; confidence: number }

// Category for one receipt line: prefer what was printed and the shop,
// so clearer English names (display) don't file "rice" as household or
// "water" as a utility bill. A past exact match still wins.
export const pickReceiptCategory = ({
  printed,
  display,
  shopCategory,
  suggest,
}: {
  printed: string
  display: string
  shopCategory: string
  suggest: (description: string) => TCategoryGuess | undefined
}): string => {
  const printedText = printed.trim()
  const displayText = display.trim()
  const fromPrinted = printedText ? suggest(printedText) : undefined
  if (fromPrinted?.confidence === 1) return fromPrinted.category
  const fromDisplay =
    displayText && displayText !== printedText
      ? suggest(displayText)
      : undefined
  if (fromDisplay?.confidence === 1) return fromDisplay.category
  if (
    fromPrinted &&
    fromDisplay &&
    fromPrinted.category === fromDisplay.category
  )
    return fromPrinted.category
  if (fromPrinted && fromPrinted.confidence >= 0.9) return fromPrinted.category
  if (fromPrinted) return fromPrinted.category
  // No printed signal: keep the shop unless the clearer name agrees with it.
  return fromDisplay && fromDisplay.category === shopCategory
    ? fromDisplay.category
    : shopCategory
}

// Expense entries for a receipt: one for its total (described by the
// shop's name), or one per line. A line's category comes from its own
// description, else from the shop's name, else `fallbackCategory`.
export const receiptToEntries = ({
  receipt,
  mode,
  date,
  currency,
  rate,
  categoryFor,
  fallbackCategory,
  newId,
}: {
  receipt: TReceipt
  mode: 'total' | 'items'
  date: string
  currency: TCurrency
  rate: number
  categoryFor: (description: string) => string | undefined
  fallbackCategory: string
  newId: () => string
}): TEntry[] => {
  const merchant = receipt.merchant.trim()
  const shopCategory = (merchant && categoryFor(merchant)) || fallbackCategory
  const lines =
    mode === 'total'
      ? [
          {
            description: merchant,
            quantity: 1,
            amount: receiptTotal(receipt, currency.maximumFractionDigits),
          },
        ].filter((line) => isPositive(line.amount))
      : receiptLines(receipt, currency.maximumFractionDigits)
  return lines.map((line) => ({
    id: newId(),
    date,
    type: 'expense',
    // A saving line (whole-bill discount) follows the shop, not words like
    // "Discount" or "Meal Deal". Purchases use their own description.
    category:
      mode === 'total' || line.amount < 0
        ? shopCategory
        : (line.description && categoryFor(line.description)) || shopCategory,
    description: line.description,
    quantity: line.quantity,
    amount: line.amount,
    currency,
    rate,
  }))
}

type TTyped = {
  entries: {
    description: string
    type: TType
    quantity: number
    unitPrice: number
    date: string
  }[]
}

// Entries from typed text, one per thing paid or received, with each
// entry's date checked like a receipt's (`receiptDate`) and why it is worth
// a look, if it is. Entries without a positive price are left out.
export const typedToEntries = ({
  typed,
  today,
  currency,
  rate,
  categoryFor,
  fallbackCategory,
  newId,
}: {
  typed: TTyped
  today: string
  currency: TCurrency
  rate: number
  categoryFor: (description: string, type: TType) => string | undefined
  fallbackCategory: (type: TType) => string
  newId: () => string
}): { entry: TEntry; dateIssue?: TReceiptDateIssue }[] =>
  typed.entries
    .filter(
      (item) =>
        isPositive(item.unitPrice) &&
        (item.type === 'income' || item.type === 'expense'),
    )
    .map((item) => {
      const description = item.description.trim()
      const { date, issue } = receiptDate(item.date, today)
      return {
        entry: {
          id: newId(),
          date,
          type: item.type,
          category:
            (description && categoryFor(description, item.type)) ||
            fallbackCategory(item.type),
          description,
          quantity: isPositive(item.quantity) ? item.quantity : 1,
          amount: round(item.unitPrice, currency.maximumFractionDigits),
          currency,
          rate,
        },
        // A missing day just means today when typing.
        dateIssue: issue === 'missing' ? undefined : issue,
      }
    })
