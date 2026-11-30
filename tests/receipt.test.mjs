// Tests for turning a receipt read by Gemini into finance entries:
//   pnpm test:unit
// Plain Node (it runs the TypeScript directly): no emulators, no browser.

import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import {
  hasReceiptNames,
  normalizeReceipt,
  normalizeReceiptDate,
  pickReceiptCategory,
  receiptDate,
  receiptDiscount,
  receiptLines,
  receiptMismatch,
  receiptToEntries,
  receiptTotal,
  receiptWithNames,
} from '../app/lib/utils/receipt.ts'

const idr = { code: 'IDR', symbol: 'Rp', maximumFractionDigits: 0 }
const usd = { code: 'USD', symbol: '$', maximumFractionDigits: 2 }

const receipt = (overrides = {}) => ({
  merchant: 'Indomaret',
  date: '2026-10-10',
  currency: 'IDR',
  items: [
    {
      description: 'Indomie Goreng',
      name: '',
      quantity: 5,
      unitPrice: 3500,
      discount: 0,
    },
    {
      description: 'Aqua 600ml',
      name: '',
      quantity: 1,
      unitPrice: 4000,
      discount: 0,
    },
  ],
  charges: [],
  discount: 0,
  total: 21_500,
  ...overrides,
})

const entriesFor = (read, mode, options = {}) => {
  let id = 0
  return receiptToEntries({
    receipt: read,
    mode,
    date: '2026-10-10',
    currency: idr,
    rate: 1,
    categoryFor: (description) =>
      ({ Indomaret: 'groceries', 'Indomie Goreng': 'fnb' })[description],
    fallbackCategory: 'otherExpenses',
    newId: () => `entry-${++id}`,
    ...options,
  })
}

describe('receipt date years', () => {
  test('converts a Buddhist Era year to Gregorian', () => {
    assert.equal(normalizeReceiptDate('2569-11-30', 'THB'), '2026-11-30')
    assert.equal(normalizeReceiptDate('2569-11-30', 'IDR'), '2026-11-30')
  })

  test('on Thai Baht receipts, fixes a two-digit BE year misread as 19YY', () => {
    // 30/11/69 on a 7-Eleven Thailand receipt → 2569 BE → 2026.
    assert.equal(normalizeReceiptDate('1969-11-30', 'THB'), '2026-11-30')
    assert.equal(normalizeReceiptDate('1969-11-30', 'IDR'), '1969-11-30')
  })

  test('on Thai Baht receipts, fixes a two-digit BE year misread as a future 20YY', () => {
    const today = new Date('2026-11-30T12:00:00Z')
    assert.equal(
      normalizeReceiptDate('2069-11-30', 'THB', today),
      '2026-11-30',
    )
    assert.equal(
      normalizeReceiptDate('2026-11-30', 'THB', today),
      '2026-11-30',
    )
  })
})

describe('pick receipt category', () => {
  const suggest =
    (table) =>
    (description) =>
      table[description]

  test('prefers the printed wording over a clearer English name', () => {
    // Clearer "rice" would look like household; printed Thai has no guess.
    assert.equal(
      pickReceiptCategory({
        printed: 'ข้าวผัดคะน้ากุ้ง',
        display: 'Fried rice with Chinese kale and shrimp',
        shopCategory: 'fnb',
        suggest: suggest({
          'Fried rice with Chinese kale and shrimp': {
            category: 'tools',
            confidence: 0.95,
          },
        }),
      }),
      'fnb',
    )
  })

  test('uses the printed guess when it is sure', () => {
    assert.equal(
      pickReceiptCategory({
        printed: 'Nasi goreng',
        display: 'Fried rice',
        shopCategory: 'groceries',
        suggest: suggest({
          'Nasi goreng': { category: 'fnb', confidence: 0.92 },
          'Fried rice': { category: 'tools', confidence: 0.95 },
        }),
      }),
      'fnb',
    )
  })

  test('a past exact match on the clearer name still wins', () => {
    assert.equal(
      pickReceiptCategory({
        printed: 'INDOMIE GRG',
        display: 'Indomie fried noodles',
        shopCategory: 'groceries',
        suggest: suggest({
          'Indomie fried noodles': { category: 'fnb', confidence: 1 },
        }),
      }),
      'fnb',
    )
  })
})

describe('normalize receipt', () => {
  test('turns a discount listed as a purchase into its own saving line', () => {
    // As Gemini read a 7-Eleven Thailand Meal Deal: the ส่วนลด line came
    // back as a +5 item (104 vs 94). It stays a separate line at −5.
    const fixed = normalizeReceipt(
      receipt({
        merchant: 'CP ALL, 7-Eleven',
        date: '1969-11-30',
        currency: 'THB',
        items: [
          {
            description: 'อาหารสไตล์ญี่ปุ่น',
            name: 'Japanese seaweed salad',
            quantity: 1,
            unitPrice: 20,
            discount: 0,
          },
          {
            description: 'ข้าวผัดคะน้ากุ้ง',
            name: 'Fried rice with Chinese kale and shrimp',
            quantity: 1,
            unitPrice: 49,
            discount: 0,
          },
          {
            description: 'ข้าวขาวหุงสุก (อิ่มคุ้ม)',
            name: 'Cooked white rice',
            quantity: 1,
            unitPrice: 15,
            discount: 0,
          },
          {
            description: 'H น้ำแร่เซเว่นซีเลค',
            name: '7-Select mineral water',
            quantity: 1,
            unitPrice: 15,
            discount: 0,
          },
          {
            description: 'ส่วนลด Meal Deal +10',
            name: 'Meal Deal discount',
            quantity: 1,
            unitPrice: 5,
            discount: 0,
          },
        ],
        discount: 0,
        total: 94,
      }),
    )
    assert.equal(fixed.date, '2026-11-30')
    assert.equal(fixed.discount, 0)
    assert.equal(fixed.items.length, 5)
    const saving = fixed.items.find((item) =>
      /ส่วนลด|Meal Deal/i.test(item.description),
    )
    assert.equal(saving?.unitPrice, -5)
    const lines = receiptLines(fixed, 2)
    assert.deepEqual(
      lines.map((line) => [line.description, line.amount]),
      [
        ['อาหารสไตล์ญี่ปุ่น', 20],
        ['ข้าวผัดคะน้ากุ้ง', 49],
        ['ข้าวขาวหุงสุก (อิ่มคุ้ม)', 15],
        ['H น้ำแร่เซเว่นซีเลค', 15],
        ['ส่วนลด Meal Deal +10', -5],
      ],
    )
    assert.equal(
      lines.reduce((sum, line) => sum + line.quantity * line.amount, 0),
      94,
    )
    assert.equal(receiptMismatch(fixed, 2).isMismatch, false)
  })

  test('leaves items alone when the lines already match the total', () => {
    const read = receipt({
      items: [
        {
          description: 'Discount chips',
          name: '',
          quantity: 1,
          unitPrice: 10,
          discount: 0,
        },
      ],
      total: 10,
    })
    assert.deepEqual(normalizeReceipt(read).items, read.items)
    assert.equal(normalizeReceipt(read).discount, 0)
  })
})

describe('receipt dates', () => {
  const today = '2026-10-12'

  test('keeps a recent past date', () => {
    assert.deepEqual(receiptDate('2026-10-01', today), { date: '2026-10-01' })
    assert.deepEqual(receiptDate(today, today), { date: today })
  })

  test('uses today for a missing date, and says so', () => {
    assert.deepEqual(receiptDate('', today), { date: today, issue: 'missing' })
  })

  test('uses today for a date that isn’t a real day', () => {
    for (const read of ['10/01/2026', '2026-02-30', '2026-13-01'])
      assert.deepEqual(receiptDate(read, today), {
        date: today,
        issue: 'unreadable',
      })
  })

  test('swaps day and month back when that makes a future date past', () => {
    // 11/10/2026 (11 October) read month first as 10 November.
    assert.deepEqual(receiptDate('2026-11-10', today), {
      date: '2026-10-11',
      issue: 'swapped',
    })
  })

  test('uses today for a future date that swapping doesn’t fix', () => {
    assert.deepEqual(receiptDate('2026-12-25', today), {
      date: today,
      issue: 'future',
    })
    assert.deepEqual(receiptDate('2027-01-05', today), {
      date: today,
      issue: 'future',
    })
  })

  test('keeps an old date, flagged to check', () => {
    assert.deepEqual(receiptDate('2026-08-17', today), {
      date: '2026-08-17',
      issue: 'old',
    })
    assert.deepEqual(receiptDate('2026-09-11', today), { date: '2026-09-11' })
  })
})

describe('receipt lines', () => {
  test('lists items, then charges, leaving out lines without a price', () => {
    const lines = receiptLines(
      receipt({
        items: [
          {
            description: 'Nasi goreng',
            quantity: 2,
            unitPrice: 25_000,
            discount: 0,
          },
          {
            description: 'Free sambal',
            quantity: 1,
            unitPrice: 0,
            discount: 0,
          },
        ],
        charges: [
          { description: 'PB1 10%', amount: 5000 },
          { description: 'Service', amount: 0 },
        ],
      }),
      0,
    )
    assert.deepEqual(lines, [
      { description: 'Nasi goreng', quantity: 2, amount: 25_000, discount: 0 },
      { description: 'PB1 10%', quantity: 1, amount: 5000, discount: 0 },
    ])
  })

  test('keeps item prices and lists a whole-bill discount as its own line', () => {
    // 30 + 2×5 = 40, then −4 → 36.
    const lines = receiptLines(
      receipt({
        items: [
          { description: 'Shirt', quantity: 1, unitPrice: 30, discount: 0 },
          { description: 'Socks', quantity: 2, unitPrice: 5, discount: 0 },
        ],
        discount: 4,
        total: 36,
      }),
      2,
    )
    assert.deepEqual(
      lines.map((line) => [line.description, line.quantity, line.amount]),
      [
        ['Shirt', 1, 30],
        ['Socks', 2, 5],
        ['', 1, -4],
      ],
    )
  })

  test('takes a line’s own discount off that line only', () => {
    // As printed by Indomaret: "HEMAT SUSU -4.000" under the milk.
    const lines = receiptLines(
      receipt({
        items: [
          { description: 'Indomie', quantity: 5, unitPrice: 3500, discount: 0 },
          { description: 'Aqua', quantity: 1, unitPrice: 4000, discount: 0 },
          {
            description: 'Susu UHT',
            quantity: 2,
            unitPrice: 19_900,
            discount: 4000,
          },
        ],
        total: 57_300,
      }),
      0,
    )
    assert.deepEqual(
      lines.map((line) => [line.quantity, line.amount, line.discount]),
      [
        [5, 3500, 0],
        [1, 4000, 0],
        [2, 17_900, 4000],
      ],
    )
  })

  test('applies a line discount on its item, then a bill discount as its own line', () => {
    const lines = receiptLines(
      receipt({
        items: [
          { description: 'Shirt', quantity: 1, unitPrice: 40, discount: 10 },
          { description: 'Socks', quantity: 2, unitPrice: 5, discount: 0 },
        ],
        discount: 4,
        total: 36,
      }),
      2,
    )
    // Shirt 30 after its own 10 off; socks 10; bill −4 → 36.
    assert.deepEqual(
      lines.map((line) => [line.description, line.amount, line.discount]),
      [
        ['Shirt', 30, 10],
        ['Socks', 5, 0],
        ['', -4, 4],
      ],
    )
  })

  test('a line discount can’t make a line cost less than nothing', () => {
    const lines = receiptLines(
      receipt({
        items: [
          {
            description: 'Free gift',
            quantity: 1,
            unitPrice: 5000,
            discount: 9000,
          },
          { description: 'Kopi', quantity: 1, unitPrice: 18_000, discount: 0 },
        ],
      }),
      0,
    )
    assert.deepEqual(
      lines.map((line) => line.description),
      ['Kopi'],
    )
  })

  test('treats a missing quantity as one', () => {
    const [line] = receiptLines(
      receipt({
        items: [
          { description: 'Kopi', quantity: 0, unitPrice: 18_000, discount: 0 },
        ],
      }),
      0,
    )
    assert.equal(line.quantity, 1)
  })

  test('rounds to the currency’s decimals', () => {
    const [line] = receiptLines(
      receipt({
        items: [
          { description: 'Gas', quantity: 1, unitPrice: 12.345, discount: 0 },
        ],
      }),
      2,
    )
    assert.equal(line.amount, 12.35)
  })
})

describe('receipt discount', () => {
  test('adds up the lines’ discounts and the bill’s', () => {
    const read = receipt({
      items: [
        { description: 'Susu', quantity: 2, unitPrice: 19_900, discount: 4000 },
        { description: 'Roti', quantity: 1, unitPrice: 15_000, discount: 1500 },
      ],
      discount: 2000,
    })
    assert.equal(receiptDiscount(read, 0), 7500)
  })
})

describe('receipt total', () => {
  test('is the printed total', () => {
    assert.equal(receiptTotal(receipt(), 0), 21_500)
  })

  test('adds up the lines when the total couldn’t be read', () => {
    assert.equal(receiptTotal(receipt({ total: 0 }), 0), 21_500)
  })
})

describe('lines against the total', () => {
  test('a whole-bill discount line makes the items add up to the total', () => {
    // 5×3500 + 4000 + 2×19900 = 61_300, then −4000 → 57_300.
    const lines = receiptLines(
      receipt({
        items: [
          { description: 'Indomie', quantity: 5, unitPrice: 3500, discount: 0 },
          { description: 'Aqua', quantity: 1, unitPrice: 4000, discount: 0 },
          {
            description: 'Susu UHT',
            quantity: 2,
            unitPrice: 19_900,
            discount: 0,
          },
        ],
        discount: 4000,
        total: 57_300,
      }),
      0,
    )
    assert.deepEqual(
      lines.map((line) => [line.quantity, line.amount]),
      [
        [5, 3500],
        [1, 4000],
        [2, 19_900],
        [1, -4000],
      ],
    )
  })

  test('a whole-bill discount is no mismatch', () => {
    // As Gemini read a real-looking receipt: the line discount on the milk
    // came back as a discount on the whole bill.
    const read = receipt({
      items: [
        { description: 'Indomie', quantity: 5, unitPrice: 3500, discount: 0 },
        { description: 'Aqua', quantity: 1, unitPrice: 4000, discount: 0 },
        {
          description: 'Susu UHT',
          quantity: 2,
          unitPrice: 19_900,
          discount: 0,
        },
      ],
      discount: 4000,
      total: 57_300,
    })
    const { lines, isMismatch } = receiptMismatch(read, 0)
    assert.equal(lines, 57_300)
    assert.equal(isMismatch, false)
  })

  test('a missing line is a mismatch', () => {
    const { lines, isMismatch } = receiptMismatch(receipt({ total: 30_000 }), 0)
    assert.equal(lines, 21_500)
    assert.equal(isMismatch, true)
  })
})

describe('clearer product names', () => {
  test('is false when every name is empty or the same as printed', () => {
    assert.equal(hasReceiptNames(receipt()), false)
    assert.equal(
      hasReceiptNames(
        receipt({
          items: [
            {
              description: 'Aqua 600ml',
              name: 'Aqua 600ml',
              quantity: 1,
              unitPrice: 4000,
              discount: 0,
            },
          ],
        }),
      ),
      false,
    )
  })

  test('is true when any line has a different product name', () => {
    assert.equal(
      hasReceiptNames(
        receipt({
          items: [
            {
              description: 'SUSU UHT 1L',
              name: 'UHT milk 1 L',
              quantity: 1,
              unitPrice: 19_900,
              discount: 0,
            },
          ],
        }),
      ),
      true,
    )
  })

  test('swaps in clearer names for entries, leaving the rest as printed', () => {
    const named = receiptWithNames(
      receipt({
        items: [
          {
            description: 'INDOMIE GORENG',
            name: 'Indomie fried noodles',
            quantity: 5,
            unitPrice: 3500,
            discount: 0,
          },
          {
            description: 'AQUA 600ML',
            name: '',
            quantity: 1,
            unitPrice: 4000,
            discount: 0,
          },
        ],
        charges: [
          { description: 'PB1', name: 'VAT 10%', amount: 1000 },
        ],
      }),
    )
    assert.deepEqual(
      named.items.map((item) => item.description),
      ['Indomie fried noodles', 'AQUA 600ML'],
    )
    assert.equal(named.charges[0].description, 'VAT 10%')
  })
})

describe('entries from a receipt', () => {
  test('one entry for the total, named and filed by the shop', () => {
    const entries = entriesFor(receipt(), 'total')
    assert.equal(entries.length, 1)
    assert.deepEqual(entries[0], {
      id: 'entry-1',
      date: '2026-10-10',
      type: 'expense',
      category: 'groceries',
      description: 'Indomaret',
      quantity: 1,
      amount: 21_500,
      currency: idr,
      rate: 1,
    })
  })

  test('one entry per item, filed by the item, else by the shop', () => {
    const entries = entriesFor(receipt(), 'items')
    assert.deepEqual(
      entries.map(({ description, quantity, amount, category }) => ({
        description,
        quantity,
        amount,
        category,
      })),
      [
        {
          description: 'Indomie Goreng',
          quantity: 5,
          amount: 3500,
          category: 'fnb',
        },
        {
          description: 'Aqua 600ml',
          quantity: 1,
          amount: 4000,
          category: 'groceries',
        },
      ],
    )
  })

  test('a whole-bill discount line is filed like the shop, not by its label', () => {
    const entries = entriesFor(
      receipt({
        items: [
          {
            description: 'Indomie Goreng',
            name: '',
            quantity: 1,
            unitPrice: 3500,
            discount: 0,
          },
        ],
        discount: 500,
        total: 3000,
      }),
      'items',
    )
    assert.deepEqual(
      entries.map(({ description, amount, category }) => ({
        description,
        amount,
        category,
      })),
      [
        { description: 'Indomie Goreng', amount: 3500, category: 'fnb' },
        // Empty label; still the shop's category, not a guess from "Discount".
        { description: '', amount: -500, category: 'groceries' },
      ],
    )
  })

  test('uses the fallback category for an unknown shop', () => {
    const [entry] = entriesFor(receipt({ merchant: 'Toko Baru' }), 'total')
    assert.equal(entry.category, 'otherExpenses')
  })

  test('keeps the currency and rate it is given', () => {
    const [entry] = entriesFor(receipt({ total: 12.5 }), 'total', {
      currency: usd,
      rate: 16_250,
    })
    assert.equal(entry.amount, 12.5)
    assert.deepEqual(entry.currency, usd)
    assert.equal(entry.rate, 16_250)
  })

  test('adds nothing for a receipt without amounts', () => {
    const empty = receipt({ items: [], total: 0 })
    assert.deepEqual(entriesFor(empty, 'total'), [])
    assert.deepEqual(entriesFor(empty, 'items'), [])
  })
})
