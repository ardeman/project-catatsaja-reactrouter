// End-to-end tests of the AI features (receipt scanning, quick add, note
// and task list helpers, dictation, taking back consent), health reminders,
// medicines and their push schedules, on the local emulators:
//   pnpm test:e2e
// Gemini is replaced by fixed answers (nothing reaches Google, and runs cost
// nothing); what is tested is everything around it: the notice, checking
// and choosing before adding, what is stored, and that it stays encrypted.
// One account; each scenario builds on the one before, so they run in order.

import assert from 'node:assert/strict'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, before, describe, test } from 'node:test'

import {
  APP,
  createNote,
  dbGet,
  dbList,
  dbListWhen,
  dbPatch,
  filePushKey,
  launch,
  newDevice,
  openSealed,
  resetEmulators,
  setUpEncryption,
  signInAndUnlock,
  signUp,
  startApp,
  stopApp,
  uidOf,
} from './helpers.mjs'

const RINA = 'rina@example.com'

// Gemini's answers, by what each feature asks it.
const answers = [
  [
    'Read this shopping receipt',
    {
      merchant: 'INDOMARET',
      // Read month first: the app takes it back as 11 October.
      date: '2026-11-10',
      currency: 'IDR',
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
          name: 'Aqua 600 ml',
          quantity: 1,
          unitPrice: 4000,
          discount: 0,
        },
        {
          description: 'SUSU UHT 1L',
          name: 'UHT milk 1 L',
          quantity: 2,
          unitPrice: 19_900,
          discount: 4000,
        },
      ],
      charges: [],
      discount: 0,
      total: 57_300,
    },
  ],
  [
    'Turn this note of money',
    {
      currency: '',
      entries: [
        {
          description: 'Makan siang',
          type: 'expense',
          quantity: 1,
          unitPrice: 45_000,
          date: '',
        },
        {
          description: 'Gaji',
          type: 'income',
          quantity: 1,
          unitPrice: 8_000_000,
          date: '',
        },
      ],
    },
  ],
  [
    'Analyse this note',
    'Let me calculate.\nANALYSIS:\n**Analysis**\n\n- 2x + 6 = 14, so **x = 4**',
  ],
  [
    'Tidy up this note',
    { title: 'Shopping', markdown: 'Buy milk and bread.', items: [] },
  ],
  // Before plain dictation, whose prompt starts the same.
  [
    'Transcribe this voice recording as a to-do list',
    { text: 'Buy stamps\nPost the letter' },
  ],
  ['Transcribe this voice recording', { text: 'Call the dentist on Monday.' }],
  ['Read all the text in this photo', { text: '## Recipe\n\n2 cups of flour' }],
  // Plain text, unlike the others, with whether the page was opened.
  [
    'Open this link and turn the page into a tidy note',
    'TITLE: Fried rice\n\n### Steps\n\nFry the rice for 5 minutes.',
  ],
  [
    'Open this link and turn the page into a task list',
    'TITLE: Fried rice\nBuy 2 eggs\nCook the rice',
  ],
  [
    'Read this photo as a to-do or shopping list',
    { text: 'Buy eggs\nBuy sugar' },
  ],
  [
    'Break down the open items of this task list',
    { title: '', items: ['Pick a date', 'Book the venue'] },
  ],
  [
    'Turn this pasted text into a task list',
    { title: 'Moving house', items: ['Pack the books', 'Book a van'] },
  ],
  [
    'Translate this task list',
    {
      title: 'Persiapan pesta',
      items: ['Pilih tanggal', 'Pesan tempat', 'Kirim undangan'],
    },
  ],
  [
    'Turn this note into a checklist',
    { title: 'Shopping list', markdown: '', items: ['Buy milk', 'Buy bread'] },
  ],
]

// Answers Gemini's requests for a device; counts them.
const fakeGemini = async (context) => {
  const calls = []
  await context.route(
    '**/firebasevertexai.googleapis.com/**',
    async (route) => {
      const body = route.request().postData() ?? ''
      const [prompt, answer] = answers.find(([key]) => body.includes(key)) ?? []
      calls.push(prompt ?? 'unknown')
      // Tidying answers after a moment, so the test can see the waiting
      // message the note helpers show.
      if (prompt === 'Tidy up this note')
        await new Promise((resolve) => setTimeout(resolve, 500))
      return route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({
          candidates: [
            {
              index: 0,
              finishReason: 'STOP',
              content: {
                role: 'model',
                parts: [
                  {
                    text:
                      typeof answer === 'string'
                        ? answer
                        : JSON.stringify(answer ?? {}),
                  },
                ],
              },
              ...(typeof answer === 'string' && {
                urlContextMetadata: {
                  urlMetadata: [
                    {
                      urlRetrievalStatus: body.includes('private.example.com')
                        ? 'URL_RETRIEVAL_STATUS_ERROR'
                        : 'URL_RETRIEVAL_STATUS_SUCCESS',
                    },
                  ],
                },
              }),
            },
          ],
        }),
      })
    },
  )
  return calls
}

let server
let browser
let device
let calls
let receiptPhoto
let bookUrl
let healthUrl

before(async () => {
  server = await startApp()
  // Chrome's fake microphone (a beep) for dictation, allowed without asking.
  browser = await launch({
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
    ],
  })
  // A first visit to each kind of page: the dev server prepares its
  // dependencies on first use and reloads, which mustn't happen mid-test.
  await resetEmulators()
  const warmUp = await newDevice(browser)
  await fakeGemini(warmUp.context)
  await signUp(warmUp.page, 'Warm-up', 'warm-up@example.com')
  await warmUp.page.getByText('Protect your data').waitFor({ timeout: 60_000 })
  for (const page of [
    '/finances/create',
    '/notes/create',
    '/tasks/create',
    '/health/create',
    '/health',
    '/settings/account',
  ]) {
    await warmUp.page.goto(`${APP}${page}`)
    await warmUp.page.waitForTimeout(2000)
  }
  await warmUp.context.close()
  await resetEmulators()
  device = await newDevice(browser)
  calls = await fakeGemini(device.context)
  // A photo to choose (its content doesn't matter: Gemini is fake).
  const directory = await mkdtemp(path.join(tmpdir(), 'catatsaja-e2e-'))
  receiptPhoto = path.join(directory, 'receipt.jpg')
  const photo = await device.page.screenshot({ type: 'jpeg' })
  await writeFile(receiptPhoto, photo)
})

after(async () => {
  await browser?.close()
  stopApp(server)
})

const shows = (page, text) =>
  page.getByText(text).first().waitFor({ timeout: 30_000 })

describe('AI features and reminders', () => {
  test('a receipt is scanned after the notice, checked and added in part', async () => {
    const { page } = device
    await signUp(page, 'Rina', RINA)
    await page.getByText('Protect your data').waitFor({ timeout: 60_000 })
    await setUpEncryption(page, 'rina passphrase 1')
    await page.waitForURL(/\/notes/, { timeout: 30_000 })

    await page.goto(`${APP}/finances/create`)
    await page.locator('textarea[name=title]').fill('Belanja')
    await page.getByRole('button', { name: 'Save' }).click()
    await page.waitForURL(/\/finances\/(?!create)/, { timeout: 30_000 })
    bookUrl = page.url()

    // A day before the receipt's misread date, so that date is in the future
    // and taken back as 11 October whatever day the tests run.
    await page.clock.setFixedTime(new Date('2026-10-20T12:00:00'))

    // The first time: the notice, then the file picker from its button.
    assert.equal(
      await page.getByRole('button', { name: 'Scan receipt' }).count(),
      0,
    )
    await page.getByRole('button', { name: 'AI', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Scan receipt' }).click()
    await shows(page, 'Use AI?')
    const chooser = page.waitForEvent('filechooser')
    await page.getByRole('button', { name: 'Continue' }).click()
    await (await chooser).setFiles(receiptPhoto)
    await shows(page, 'Check the receipt')
    const uid = await uidOf(RINA)
    assert.equal((await dbGet(`users/${uid}`)).aiConsent?.booleanValue, true)

    // Clearer product names are offered first, with the printed wording under
    // each. The line discount stays on its item; the misread date is swapped
    // back and said so; the total follows what is ticked.
    await shows(page, 'Clearer names')
    await shows(page, 'Indomie fried noodles')
    await shows(page, 'INDOMIE GORENG')
    await shows(page, 'UHT milk 1 L')
    await shows(page, 'SUSU UHT 1L')
    await page.getByRole('button', { name: 'As on receipt' }).click()
    await shows(page, 'AQUA 600ML')
    assert.equal(await page.getByText('Aqua 600 ml').count(), 0)
    await page.getByRole('button', { name: 'Clearer names' }).click()
    await shows(page, 'Discount Rp4,000')
    await shows(page, '2 × Rp17,900 · Rp4,000 off')
    await shows(page, /day and month swapped/)
    await page.getByText('Aqua 600 ml').click()
    await shows(page, 'Total of 2 items')
    await shows(page, 'Rp53,300')
    await page.getByRole('button', { name: 'Add 2 entries' }).click()
    await shows(page, 'Sunday, October 11, 2026')
    assert.equal(await page.getByText('Aqua 600 ml').count(), 0)
    await page.waitForTimeout(4000)
    // Back to the real time for the tests that follow.
    await page.clock.setSystemTime(new Date())

    // Stored encrypted, like any other entry.
    const book = await dbGet(`finances/${bookUrl.split('/').pop()}`)
    assert.ok(book.encrypted && !book.content, 'the book is encrypted')
  })

  test('quick add reads typed text into entries to check', async () => {
    const { page } = device
    await page.getByRole('button', { name: 'AI', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Type entries' }).click()
    await page.locator('textarea[name=text]').fill('makan siang 45rb, gaji 8jt')
    await page.getByRole('button', { name: 'Read', exact: true }).click()
    await shows(page, 'Makan siang')
    await page.getByText('Gaji').click() // leave the salary out
    await page.getByRole('button', { name: 'Add 1 entry' }).click()
    await shows(page, 'Makan siang')
    assert.equal(await page.getByText('Gaji').count(), 0)
    assert.deepEqual(calls, [
      'Read this shopping receipt',
      'Turn this note of money',
    ])
  })

  test('an entry deleted on another device stays deleted', async () => {
    // This device added "Makan siang" above and still has the book open.
    const { page } = device
    await page.waitForTimeout(2000)
    const other = await signInAndUnlock(browser, RINA, 'rina passphrase 1')
    await other.page.goto(bookUrl)
    await other.page.getByText('Makan siang').click({ timeout: 30_000 })
    await other.page.getByRole('button', { name: 'Delete entry' }).click()
    await other.page
      .getByRole('dialog')
      .getByRole('button', { name: 'Delete entry' })
      .click()
    await other.page.getByText('Makan siang').waitFor({ state: 'hidden' })
    await other.page.waitForTimeout(3000)

    // Gone here too, and leaving (which saves) doesn't bring it back.
    await page.getByText('Makan siang').waitFor({
      state: 'hidden',
      timeout: 30_000,
    })
    await page.goto(`${APP}/finances`)
    await page.waitForTimeout(3000)
    await other.page.reload()
    await shows(other.page, 'Indomie fried noodles')
    assert.equal(await other.page.getByText('Makan siang').count(), 0)
    await other.context.close()
  })

  test('note helpers preview, apply, undo, and make a task list', async () => {
    const { page } = device
    await createNote(page, 'shoping')
    // The editor settles after the page switches to the new note.
    await page.waitForTimeout(2000)
    await page.locator('.ProseMirror[contenteditable=true]').first().click()
    await page.keyboard.type('buy milk and bread')
    // Still a step once autosave has stored it.
    await page.waitForTimeout(3000)
    assert.ok(
      await page.getByRole('button', { name: 'Undo', exact: true }).isEnabled(),
    )
    await page.getByRole('button', { name: 'AI', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Tidy up' }).click()
    await shows(page, 'AI is tidying up your note…')
    await shows(page, 'Tidied note')
    await page.getByRole('button', { name: 'Replace note' }).click()
    await shows(page, 'Buy milk and bread.')
    assert.equal(
      await page.locator('textarea[name=title]').inputValue(),
      'Shopping',
    )
    // Undo and redo in the icon bar step over the whole change.
    const title = () => page.locator('textarea[name=title]').inputValue()
    await page.getByRole('button', { name: 'Undo', exact: true }).click()
    await shows(page, 'buy milk and bread')
    assert.equal(await title(), 'shoping')
    await page.getByRole('button', { name: 'Redo', exact: true }).click()
    await shows(page, 'Buy milk and bread.')
    assert.equal(await title(), 'Shopping')
    await page.getByRole('button', { name: 'Undo', exact: true }).click()
    await shows(page, 'buy milk and bread')

    // Typing becomes a step once it pauses.
    await page.locator('textarea[name=title]').fill('shoping list')
    await page.waitForTimeout(1500)
    await page.getByRole('button', { name: 'Undo', exact: true }).click()
    await page.waitForTimeout(500)
    assert.equal(await title(), 'shoping')
    assert.ok(
      await page.getByRole('button', { name: 'Redo', exact: true }).isEnabled(),
    )

    await page.getByRole('button', { name: 'AI', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Turn into a checklist' }).click()
    await page.getByRole('button', { name: 'Create task list' }).click()
    await page.waitForURL(/\/tasks\/(?!create)/, { timeout: 30_000 })
    await shows(page, 'Buy bread')
    const tasks = await dbList('tasks')
    assert.equal(tasks.length, 1)
    assert.ok(tasks[0].fields.encrypted, 'the new task list is encrypted')
  })

  test('analysing a note adds the answer after it, and can be undone', async () => {
    const { page } = device
    await createNote(page, 'Homework')
    await page.waitForTimeout(2000)
    const editor = page.locator('.ProseMirror[contenteditable=true]').first()
    await editor.click()
    await page.keyboard.type('2x + 6 = 14, x = ?')
    await page.waitForTimeout(3000)
    await page.getByRole('button', { name: 'AI', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Analyse' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByText('x = 4').waitFor({ timeout: 30_000 })
    assert.equal(calls.at(-1), 'Analyse this note')
    assert.equal(await dialog.getByText('Let me calculate.').count(), 0)
    await page.getByRole('button', { name: 'Add to note' }).click()
    await editor.getByText('x = 4').waitFor()
    // What was written stays, before the analysis.
    assert.match(await editor.innerText(), /^2x \+ 6 = 14, x = \?[\s\S]*x = 4/)
    await page.getByRole('button', { name: 'Undo', exact: true }).click()
    await editor.getByText('x = 4').waitFor({ state: 'hidden' })
    assert.ok(await editor.getByText('2x + 6 = 14, x = ?').isVisible())
    await page.waitForTimeout(3000)
  })

  test('dictation and a photo are read, checked and edited, then added to the note', async () => {
    const { page } = device
    await createNote(page, 'Errands')
    await page.waitForTimeout(2000)
    // Dictating works on an empty note; the other helpers wait for text.
    await page.getByRole('button', { name: 'AI', exact: true }).click()
    assert.ok(
      await page.getByRole('menuitem', { name: 'Tidy up' }).isDisabled(),
    )
    await page.getByRole('menuitem', { name: 'Dictate' }).click()
    await page.getByRole('button', { name: 'Start recording' }).click()
    await shows(page, 'Recording…')
    await page.waitForTimeout(1500)
    const before = calls.length
    await page.getByRole('button', { name: 'Stop recording' }).click()
    const transcript = page.getByLabel('What you said')
    await transcript.waitFor({ timeout: 30_000 })
    assert.equal(calls.length, before + 1)
    assert.equal(calls.at(-1), 'Transcribe this voice recording')
    assert.equal(await transcript.inputValue(), 'Call the dentist on Monday.')
    await transcript.fill('Call the dentist on Tuesday.')
    await page.getByRole('button', { name: 'Insert' }).click()
    await shows(page, 'Call the dentist on Tuesday.')
    await page.waitForTimeout(3000)
    const notes = await dbList('notes')
    const stored = notes.find((note) =>
      JSON.stringify(note).includes('dentist'),
    )
    assert.ok(notes.length > 1)
    assert.equal(stored, undefined, 'the note stays encrypted')

    // Text from a photo is checked, then added after what was there.
    await page.getByRole('button', { name: 'AI', exact: true }).click()
    await page.getByRole('menuitem', { name: 'From a photo' }).click()
    const chooser = page.waitForEvent('filechooser')
    await page.getByRole('button', { name: 'Take or choose a photo' }).click()
    await (await chooser).setFiles(receiptPhoto)
    const photoText = page.getByLabel('Text in the photo')
    await photoText.waitFor({ timeout: 30_000 })
    assert.equal(calls.at(-1), 'Read all the text in this photo')
    assert.equal(await photoText.inputValue(), '## Recipe\n\n2 cups of flour')
    await page.getByRole('button', { name: 'Insert' }).click()
    await shows(page, '2 cups of flour')
    assert.ok(await page.getByText('Call the dentist on Tuesday.').isVisible())
  })

  test('a link is read into a note and into a task list, and an unopened page is not', async () => {
    const { page } = device
    const readLink = async (item, link) => {
      await page.getByRole('button', { name: 'AI', exact: true }).click()
      await page.getByRole('menuitem', { name: item, exact: true }).click()
      await page.getByLabel('Page link').fill(link)
      await page.getByRole('button', { name: 'Read page' }).click()
    }
    await createNote(page, 'Dinner')
    await page.waitForTimeout(2000)

    // Not a link: said so, and nothing is sent.
    const before = calls.length
    await readLink('From a link', 'not a link')
    await shows(page, /Enter a full web address/)
    assert.equal(calls.length, before)

    // A page Google couldn't open is refused, whatever the answer says.
    await page.getByLabel('Page link').fill('https://private.example.com/a')
    await page.getByRole('button', { name: 'Read page' }).click()
    await shows(page, /AI couldn’t open this link/)
    assert.equal(await page.getByText('Fry the rice for 5 minutes.').count(), 0)

    await page.getByLabel('Page link').fill('example.com/fried-rice')
    await page.getByRole('button', { name: 'Read page' }).click()
    await shows(page, 'Fry the rice for 5 minutes.')
    await page.getByRole('button', { name: 'Insert', exact: true }).click()
    await page.getByRole('dialog').waitFor({ state: 'hidden' })
    const editor = page.locator('.ProseMirror[contenteditable=true]').first()
    await editor.getByText('Fry the rice for 5 minutes.').waitFor()
    await editor.getByRole('heading', { name: 'Fried rice' }).waitFor()
    assert.equal(
      await editor.getByText('example.com').last().getAttribute('href'),
      'https://example.com/fried-rice',
    )
    // The note keeps its own title.
    assert.equal(
      await page.locator('textarea[name=title]').inputValue(),
      'Dinner',
    )
    await page.waitForTimeout(3000)

    await page.goto(`${APP}/tasks/create`)
    await readLink('Items from a link', 'https://example.com/fried-rice')
    await page.getByRole('button', { name: 'Insert', exact: true }).click()
    await page
      .getByRole('button', { name: 'Buy 2 eggs', exact: true })
      .waitFor({ timeout: 30_000 })
    assert.equal(
      calls.at(-1),
      'Open this link and turn the page into a task list',
    )
    assert.equal(
      await page.locator('textarea[name=title]').inputValue(),
      'Fried rice',
    )
  })

  test('task list helpers make items from pasted text, break items into steps, translate, and add items by voice and from a photo', async () => {
    const { page } = device
    const item = (text) => page.getByRole('button', { name: text, exact: true })
    // Pasted text fills an empty list, title included.
    await page.goto(`${APP}/tasks/create`)
    await page.getByRole('button', { name: 'AI', exact: true }).click()
    await page
      .getByRole('menuitem', { name: 'Make items from pasted text' })
      .click()
    await page
      .getByLabel('Text to turn into items')
      .fill('Moving house\n- [ ] pack the books\n- [ ] book a van\nThanks!')
    await page.getByRole('button', { name: 'Make items' }).click()
    const add = page.getByRole('button', { name: 'Add to list' })
    await add.waitFor({ timeout: 30_000 })
    assert.equal(calls.at(-1), 'Turn this pasted text into a task list')
    await add.click()
    await item('Book a van').waitFor({ timeout: 30_000 })
    assert.equal(
      await page.locator('textarea[name=title]').inputValue(),
      'Moving house',
    )

    await page.goto(`${APP}/tasks/create`)
    await page.locator('textarea[name=title]').fill('Party prep')
    await page.locator('textarea[name=item]').fill('Plan the party')
    await page.locator('textarea[name=item]').press('Enter')
    await page.locator('textarea[name=item]').fill('Send invitations')
    await page.locator('textarea[name=item]').press('Enter')
    await page.getByRole('button', { name: 'Save' }).click()
    await page.waitForURL(/\/tasks\/(?!create)/, { timeout: 30_000 })
    await page.waitForTimeout(2000)
    // Done items are left alone when breaking down.
    await page
      .getByRole('checkbox', { name: 'Send invitations', exact: true })
      .click()
    await page.waitForTimeout(1500)

    await page.getByRole('button', { name: 'AI', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Break into steps' }).click()
    await shows(page, 'Open items in steps')
    assert.equal(calls.at(-1), 'Break down the open items of this task list')
    await page.getByRole('button', { name: 'Replace open items' }).click()
    await item('Book the venue').waitFor({ timeout: 30_000 })
    await item('Plan the party').waitFor({ state: 'hidden' })
    // Completed items are plain text, not editable buttons.
    assert.ok(
      await page.getByText('Send invitations', { exact: true }).isVisible(),
    )
    // One step back from the bar.
    await page.getByRole('button', { name: 'Undo', exact: true }).click()
    await item('Plan the party').waitFor()
    await page.getByRole('button', { name: 'Redo', exact: true }).click()
    await item('Book the venue').waitFor()

    await page.getByRole('button', { name: 'AI', exact: true }).click()
    await page
      .getByRole('menuitem', { name: 'Translate (English ↔ Indonesian)' })
      .click()
    await page.getByRole('button', { name: 'Replace list' }).click()
    await page
      .getByText('Kirim undangan', { exact: true })
      .waitFor({ timeout: 30_000 })
    assert.equal(
      await page.locator('textarea[name=title]').inputValue(),
      'Persiapan pesta',
    )
    // What was done stays done.
    assert.ok(
      await page
        .getByRole('checkbox', { name: 'Kirim undangan', exact: true })
        .isChecked(),
    )
    assert.equal(
      await page
        .getByRole('checkbox', { name: 'Pilih tanggal', exact: true })
        .isChecked(),
      false,
    )

    await page.getByRole('button', { name: 'AI', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Dictate items' }).click()
    await page.getByRole('button', { name: 'Start recording' }).click()
    await shows(page, 'Recording…')
    await page.waitForTimeout(1500)
    await page.getByRole('button', { name: 'Stop recording' }).click()
    const transcript = page.getByLabel('What you said')
    await transcript.waitFor({ timeout: 30_000 })
    assert.equal(
      calls.at(-1),
      'Transcribe this voice recording as a to-do list',
    )
    await page.getByRole('button', { name: 'Insert' }).click()
    await item('Post the letter').waitFor({ timeout: 30_000 })
    assert.ok(await item('Buy stamps').isVisible())

    await page.getByRole('button', { name: 'AI', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Items from a photo' }).click()
    const chooser = page.waitForEvent('filechooser')
    await page.getByRole('button', { name: 'Take or choose a photo' }).click()
    await (await chooser).setFiles(receiptPhoto)
    await page.getByLabel('Text in the photo').waitFor({ timeout: 30_000 })
    assert.equal(calls.at(-1), 'Read this photo as a to-do or shopping list')
    await page.getByRole('button', { name: 'Insert' }).click()
    await item('Buy sugar').waitFor({ timeout: 30_000 })
    assert.ok(await item('Buy eggs').isVisible())
    await page.waitForTimeout(3000)
    const tasks = await dbList('tasks')
    assert.equal(
      tasks.find((task) => JSON.stringify(task).includes('stamps')),
      undefined,
      'the task list stays encrypted',
    )
  })

  test('taking back consent shows the notice again', async () => {
    const { page } = device
    await page.goto(`${APP}/settings/account`)
    await page.getByRole('button', { name: 'Take back my agreement' }).click()
    await shows(
      page,
      'You’ll be asked before an AI feature first sends anything.',
    )
    const uid = await uidOf(RINA)
    assert.equal((await dbGet(`users/${uid}`)).aiConsent?.booleanValue, false)

    const sent = calls.length
    await page.goto(bookUrl)
    assert.equal(
      await page.getByRole('button', { name: 'Scan receipt' }).count(),
      0,
    )
    await page.getByRole('button', { name: 'AI', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Scan receipt' }).click()
    await shows(page, 'Use AI?')
    assert.equal(calls.length, sent, 'nothing sent before agreeing')
  })

  test('a health reminder is due until it is logged, and stays encrypted', async () => {
    const { page } = device
    await page.goto(`${APP}/health/create`)
    await page.locator('textarea[name=name]').fill('Rara')
    await page.getByRole('button', { name: 'Save' }).click()
    await page.waitForURL(/\/health\/(?!create)/, { timeout: 30_000 })
    const logId = page.url().split('/').pop().split('?')[0]
    healthUrl = `${APP}/health/${logId}`

    await page.getByRole('button', { name: 'Add reminder' }).click()
    await page.getByRole('button', { name: 'Add', exact: true }).click()
    await shows(page, 'Time to weigh and measure.')
    await shows(page, 'Every 7 days')
    await page.waitForTimeout(4000)

    // On the menu and the log's card too.
    await page.goto(`${APP}/health`)
    await shows(page, '1 reminder due')
    const log = await dbGet(`healthLogs/${logId}`)
    assert.ok(log.encrypted && !log.reminders, 'reminders are encrypted')

    await page.goto(`${APP}/health/${logId}`)
    // "Log now" opens the section with its add form already open.
    await page.getByRole('button', { name: 'Log now' }).click()
    await page.locator('input[name=weight]').fill('20')
    await page.getByRole('button', { name: 'Save', exact: true }).last().click()
    await page
      .getByText('Time to weigh and measure.')
      .waitFor({ state: 'hidden' })
    await shows(page, /next /)
    // Stored before the next test reloads, or the entry is lost on a slow
    // runner and the reminder looks due today.
    // Each layout has its own copy; only one is visible.
    await page
      .getByText('Saved', { exact: true })
      .filter({ visible: true })
      .waitFor()
  })

  test('a medicine dose waits until it is marked, and stays encrypted', async () => {
    const { page } = device
    await page.goto(healthUrl)
    await page.getByRole('button', { name: 'Add medicine' }).click()
    await page.locator('input[name=name]').fill('Amoxicillin')
    await page.locator('input[name=dose]').fill('500 mg')
    // Midnight, so the dose is due whenever the test runs.
    await page.locator('input[name="times.0"]').fill('00:00')
    await page.getByRole('button', { name: 'Save', exact: true }).last().click()
    const waiting = page.getByRole('list', { name: 'Doses waiting' })
    await waiting.getByText('Amoxicillin · 500 mg').waitFor()
    await shows(page, '5 doses left')

    await waiting.getByRole('button', { name: 'Taken' }).click()
    await waiting.waitFor({ state: 'hidden' })
    await shows(page, '4 doses left')
    await page.getByRole('button', { name: 'History', exact: true }).click()
    await shows(page, 'Taken 1, skipped 0.')
    await page.waitForTimeout(4000)

    const log = await dbGet(`healthLogs/${healthUrl.split('/').pop()}`)
    assert.ok(
      log.encrypted && !log.medications && !log.doseLog,
      'medicines and doses are encrypted',
    )
  })

  test('reminders and doses are scheduled for push, sealed for each device', async () => {
    const { page } = device
    const logId = healthUrl.split('/').pop()
    const privateKey = await filePushKey(page, await uidOf(RINA))
    // Opening the app brings the schedules up to date.
    await page.goto(healthUrl)

    const schedules = await dbListWhen(
      `healthLogs/${logId}/pushSchedule`,
      (documents) =>
        documents.filter((schedule) => schedule.fields.sealed?.mapValue.fields)
          .length >= 2,
      30_000,
    )
    assert.ok(
      !JSON.stringify(schedules).includes('Amoxicillin') &&
        !JSON.stringify(schedules).includes('Rara'),
      'only sealed text reaches the server',
    )
    const texts = await Promise.all(
      schedules.map(async ({ fields }) => ({
        kind: fields.kind.stringValue,
        times: fields.times.arrayValue.values?.length ?? 0,
        text: await openSealed(
          page,
          fields.sealed.mapValue.fields.phone.stringValue,
          privateKey,
        ),
      })),
    )
    const medicine = texts.find((item) => item.kind === 'medicine')
    assert.equal(medicine?.text, 'Rara: time for Amoxicillin 500 mg.')
    // Today's dose is taken; one at midnight on each of the 4 days left.
    assert.equal(medicine.times, 4)
    assert.ok(
      texts.some(
        (item) =>
          item.kind === 'reminder' &&
          item.text === 'Rara: Time to weigh and measure.',
      ),
    )
  })

  test('an unsaved entry comes back after a reload, until it is cancelled', async () => {
    const { page } = device
    await page.goto(bookUrl)
    await page.getByRole('button', { name: 'Add entry' }).click()
    await page.locator('input[name=description]').fill('Draft parking')
    await page.locator('input[name=amount]').fill('5000')
    await page.waitForTimeout(500)
    await page.reload()
    // Open again, filled in, and nothing saved.
    await page.locator('input[name=description]').waitFor({ timeout: 30_000 })
    assert.equal(
      await page.locator('input[name=description]').inputValue(),
      'Draft parking',
    )
    assert.equal(await page.locator('input[name=amount]').inputValue(), '5,000')
    assert.equal(await page.getByText('Draft parking').count(), 0)
    await page.getByRole('button', { name: 'Cancel' }).click()
    await page.reload()
    await page.getByRole('button', { name: 'Add entry' }).waitFor()
    assert.equal(await page.locator('input[name=description]').count(), 0)
  })

  test('maintenance mode closes the app until it is turned off', async () => {
    const { page } = device
    await page.goto(`${APP}/notes`)
    await page.waitForTimeout(2000)
    await dbPatch('config/app', {
      maintenance: { booleanValue: true },
      message: { stringValue: 'Moving to a new server.' },
    })
    await shows(page, "We're updating Catat Saja")
    await shows(page, 'Moving to a new server.')
    assert.equal(await page.getByRole('link', { name: 'New note' }).count(), 0)
    await dbPatch('config/app', { maintenance: { booleanValue: false } })
    await page
      .getByText("We're updating Catat Saja")
      .waitFor({ state: 'hidden', timeout: 30_000 })
  })

  test('signing out clears drafts and the offline copy on this device', async () => {
    const { page } = device
    await page.goto(bookUrl)
    await page.getByRole('button', { name: 'AI', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Type entries' }).click()
    await page.locator('textarea[name=text]').fill('kopi 20rb')
    await page.waitForTimeout(500)
    const before = await page.evaluate(async () => ({
      drafts: Object.keys({ ...localStorage, ...sessionStorage }).filter(
        (key) => key.startsWith('catatsaja-draft:'),
      ).length,
      databases: (await indexedDB.databases()).filter((database) =>
        database.name?.startsWith('firestore/'),
      ).length,
    }))
    assert.ok(before.drafts > 0 && before.databases > 0)

    await page.getByRole('button', { name: 'Account menu' }).click()
    await page.getByRole('menuitem', { name: 'Sign out' }).click()
    await page.waitForURL(/\/auth\/sign-in/, { timeout: 30_000 })
    const after = await page.evaluate(async () => ({
      drafts: Object.keys({ ...localStorage, ...sessionStorage }).filter(
        (key) => key.startsWith('catatsaja-draft:'),
      ).length,
      main: (await indexedDB.databases()).filter((database) =>
        database.name?.endsWith('/main'),
      ).length,
    }))
    assert.deepEqual(after, { drafts: 0, main: 0 })
  })
})
