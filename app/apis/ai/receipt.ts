import { checkAiUse, recordAiUse } from '~/apis/ai/usage'
import { firebase } from '~/lib/configs/firebase'
import { geminiModel } from '~/lib/constants/ai'
import { TReceipt } from '~/lib/types/finance'
import { normalizeReceipt } from '~/lib/utils/receipt'
import { receiptSchema } from '~/lib/validations/finance'

const languageName = (language: string) =>
  language.startsWith('id') ? 'Indonesian' : 'English'

const instructions = (
  language: string,
) => `Read this shopping receipt or bill and return its contents.
- merchant: the shop or business name as printed, or "" if none.
- date: the purchase date as YYYY-MM-DD, or "" if none can be read. Use the date of the purchase, not an expiry, voucher or "valid until" date. Numeric dates on Indonesian receipts are day first: 11/10/2026, 11-10-26 and 11.10.2026 are all 11 October 2026 (2026-10-11); only read month first when the receipt is clearly from the US. A two-digit year is 20YY, except on Thai receipts (฿, THB, 7-Eleven Thailand, CP ALL, Thai script): those use the Buddhist Era — a year 25xx is BE (subtract 543: 2569 → 2026), and a two-digit year is BE abbreviated (30/11/69 → 2026-11-30), never 1969 or 2069. Month names may be Indonesian: Jan, Feb, Mar, Apr, Mei, Jun, Jul, Agu or Agt, Sep, Okt, Nov, Des.
- currency: the ISO 4217 code of the amounts (for example IDR, USD, SGD, THB), or "" if it can't be told. "Rp" is IDR; "฿" is THB.
- items: every purchased line. description as printed (expand obvious abbreviations). name: a short, clear product name in ${languageName(language)} that someone would write in a spending list — reword cryptic receipt codes into a proper product name (for example "INDOMIE GRG" → ${language.startsWith('id') ? '"Indomie goreng"' : '"Indomie fried noodles"'}, "SUSU UHT 1L" → ${language.startsWith('id') ? '"Susu UHT 1 L"' : '"UHT milk 1 L"'}, "AQUA 600ML" → "Aqua 600 ml"); translate when the printed wording is in another language; keep brand names; include size when it matters. If the printed description is already a clear product name in ${languageName(language)}, set name to "". quantity, unitPrice: the printed price of one before any discount, and discount: the discount printed for that line as a positive number for the whole line (0 if none). A discount, promotion or saving line printed right under an item (for example "HEMAT", "DISC", "POTONGAN", "PROMO", "VOUCHER", Thai "ส่วนลด" followed by an amount, or a negative amount) belongs to that item: put it in that item's discount, not in the bill's. It is the item printed directly above the discount line, never the one printed after it: in "SUSU 1 21900 21,900 / VOUCHER (2,000) / ROTI 1 23900 23,900" the 2000 is SUSU's discount and ROTI has none. Never list a discount or saving as its own item with a positive price.
- charges: tax, service charge, delivery, packaging, tips and other additions to the whole bill, each with its amount. description as printed; name: the same kind of clear ${languageName(language)} label as for items, or "" when unchanged.
- discount: a discount on the whole bill that isn't printed under a particular item (a voucher or member discount on the subtotal, rounding down), as a positive number, or 0. A Meal Deal / อิ่มคุ้ม / combo saving that isn't clearly under one product also goes here — never as a purchased item. Never count the same discount both on an item and here.
- total: the amount paid, or 0 if it can't be read.
Write amounts as plain numbers in the currency's units: "Rp 25.000" is 25000, "$3.50" is 3.5, "฿ 94" is 94. Use 0 or "" for anything you can't read; never guess. If the image is not a receipt, return no items and 0 total.`

// Reads a receipt photo with Gemini (Firebase AI Logic, behind App Check).
// The photo goes to Google only when the person asks; nothing is stored.
// Loaded on demand, so the AI SDK isn't in the app's main bundle.
export const readReceipt = async (
  image: {
    mimeType: string
    data: string
  },
  // The person's UI language (`en` / `id`), so product names match it.
  language: string,
): Promise<TReceipt> => {
  if (!firebase) {
    throw new Error('Firebase is not initialized.')
  }
  const { getAI, getGenerativeModel, AgentPlatformBackend, Schema } =
    await import('firebase/ai')
  const ai = getAI(firebase, { backend: new AgentPlatformBackend() })
  const itemSchema = Schema.object({
    properties: {
      description: Schema.string(),
      name: Schema.string(),
      quantity: Schema.number(),
      unitPrice: Schema.number(),
      discount: Schema.number(),
    },
  })
  const chargeSchema = Schema.object({
    properties: {
      description: Schema.string(),
      name: Schema.string(),
      amount: Schema.number(),
    },
  })
  const model = getGenerativeModel(ai, {
    model: geminiModel,
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: Schema.object({
        properties: {
          merchant: Schema.string(),
          date: Schema.string(),
          currency: Schema.string(),
          items: Schema.array({ items: itemSchema }),
          charges: Schema.array({ items: chargeSchema }),
          discount: Schema.number(),
          total: Schema.number(),
        },
      }),
    },
  })
  await checkAiUse('receipt')
  const result = await model.generateContent([
    instructions(language),
    { type: 'inlineData', inlineData: image },
  ])
  recordAiUse('receipt')
  let parsed
  try {
    parsed = receiptSchema.safeParse(JSON.parse(result.response.text()))
  } catch {
    throw new Error('receipt/unreadable')
  }
  if (!parsed.success) throw new Error('receipt/unreadable')
  return normalizeReceipt(parsed.data)
}
