// Interface behaviour that doesn't decide what is stored, shared or
// encrypted: editing tasks and notes, mobile taps, undo and redo. Run on its
// own CI runner; like the other suites it must pass before a deploy. Each
// scenario creates its own accounts. Run against the Auth and Firestore
// emulators.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { after, before, test } from 'node:test'

import {
  acceptInvitation,
  APP,
  createNote,
  dbGetWhen,
  dbList,
  dbListWhen,
  dbPatch,
  emailedLink,
  launch,
  newDevice,
  setUpEncryption,
  shareWith,
  signIn,
  signUp,
  skipEncryptionSetup,
  startApp,
  stopApp,
  uidOf,
  warmUpApp,
} from './helpers.mjs'

let server
let browser
before(async () => {
  server = await startApp()
  browser = await launch()
  await warmUpApp(browser)
})
after(async () => {
  await browser?.close()
  stopApp(server)
})

// Text the page also keeps in the side panel of wide screens: the shown one.
const visibleText = (page, text) =>
  page.getByText(text, { exact: true }).filter({ visible: true }).first()

// Selects the text just typed in the note editor, with the keyboard (Select
// all takes ProseMirror's whole document instead). For a moment after a
// change the editor puts its own selection back, dropping keys pressed
// meanwhile, so on a slow runner this waits for it and checks that the
// selection stays.
const selectTyped = async (page, text) => {
  const selected = () =>
    page.evaluate(() => globalThis.getSelection()?.toString() ?? '')
  for (let attempt = 0; attempt < 10; attempt++) {
    await page.waitForTimeout(300)
    // Only what is still missing: keys dropped before are pressed again.
    const missing = text.length - (await selected()).length
    if (missing === 0) return
    await page.keyboard.down('Shift')
    for (let index = 0; index < missing; index++)
      await page.keyboard.press('ArrowLeft')
    await page.keyboard.up('Shift')
  }
  assert.equal(await selected(), text, 'the typed text is selected')
}

const shows = (page, text) =>
  page.getByText(text).first().waitFor({ timeout: 30_000 })

for (const encrypted of [false, true]) {
  test(`task input survives adding, saving and leaving (${encrypted ? 'encrypted' : 'plain'})`, async () => {
    const { page, context } = await newDevice(browser)
    const email = `tasks-${encrypted}-${Date.now()}@example.com`
    await signUp(page, 'Task tester', email)
    if (encrypted) await setUpEncryption(page, 'tasks passphrase 1')
    else await skipEncryptionSetup(page)
    const uid = await uidOf(email)
    await page.goto(`${APP}/tasks/create`)
    const input = page.locator('textarea[name=item]')
    await input.fill('Buy rice')
    await page.getByRole('button', { name: 'Add', exact: true }).click()
    await page
      .getByRole('checkbox', { name: 'Buy rice', exact: true })
      .waitFor()
    assert.equal(await input.inputValue(), '')
    await input.fill('Buy vegetables')
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await page.waitForURL(/\/tasks\/(?!create)/)
    const url = page.url()
    const id = url.split('/').pop()
    await page
      .getByRole('checkbox', { name: 'Buy vegetables', exact: true })
      .waitFor()
    // Immediate typing must reach the saved list, and title edits must not
    // consume unfinished text from the add field during idle autosave.
    const title = page.locator('textarea[name=title]')
    await input.fill('Buy fruit')
    await title.fill('Shopping')
    // An idle pause must keep unfinished text editable in the add field.
    await page.waitForTimeout(800)
    assert.equal(await input.inputValue(), 'Buy fruit')
    assert.equal(await page.getByRole('checkbox').count(), 2)
    await title.fill('')
    await page.getByRole('button', { name: 'Back', exact: true }).click()
    await page.waitForURL(/\/tasks$/)
    await page
      .getByRole('link', { name: 'Untitled task' })
      .waitFor({ state: 'attached' })
    await page.goto(url)
    await page
      .getByRole('checkbox', { name: 'Buy fruit', exact: true })
      .waitFor()
    assert.equal(await page.getByRole('checkbox').count(), 3)
    const clickItemText = async (index, caret) => {
      const text = page.locator(
        `[data-task-index="${index}"] button.cursor-text > span:first-child`,
      )
      const point = await text.evaluate((element, offset) => {
        const range = document.createRange()
        range.setStart(element.firstChild, offset)
        range.setEnd(element.firstChild, offset + 1)
        const rectangle = range.getBoundingClientRect()
        return {
          x: rectangle.left + 1,
          y: rectangle.top + rectangle.height / 2,
        }
      }, caret)
      await page.mouse.click(point.x, point.y)
      await page.waitForFunction(
        ({ index, caret }) => {
          const input = document.querySelector(
            `textarea[name="content.${index}.item"]`,
          )
          return (
            document.activeElement === input &&
            input.selectionStart === caret &&
            input.selectionEnd === caret
          )
        },
        { index, caret },
      )
    }
    await clickItemText(0, 4)
    const edit = page.locator('textarea[name="content.0.item"]')
    await edit.waitFor()
    assert.equal(await page.locator('textarea[name^="content."]').count(), 1)
    await edit.fill('Buy brown rice\nSecond line')
    await edit.press('ArrowLeft')
    await edit.press('ArrowUp')
    assert.equal(
      await edit.evaluate((element) => document.activeElement === element),
      true,
    )
    await page
      .getByRole('button', { name: 'Done editing', exact: true })
      .click()
    await clickItemText(0, 17)
    await edit.fill('Buy brown rice')
    await page
      .getByRole('button', { name: 'Done editing', exact: true })
      .click()
    await page
      .getByRole('checkbox', { name: 'Buy brown rice', exact: true })
      .click()
    await page.getByRole('heading', { name: 'Completed (1)' }).waitFor()
    await input.fill('Take bags\nBring wallet')
    await page.getByRole('button', { name: 'Add', exact: true }).click()
    await page
      .getByRole('checkbox', { name: 'Bring wallet', exact: true })
      .waitFor()
    await page.waitForTimeout(1000)
    await page.reload()
    await page
      .getByRole('checkbox', { name: 'Bring wallet', exact: true })
      .waitFor()
    assert.equal(await page.getByRole('checkbox').count(), 5)
    // Empty add input returns to the end of the last unfinished item.
    await input.focus()
    await input.press('Backspace')
    const lastEdit = page.locator('textarea[name="content.4.item"]')
    await lastEdit.waitFor()
    await page.waitForFunction(() => {
      const input = document.querySelector('textarea[name="content.4.item"]')
      return (
        document.activeElement === input &&
        input.selectionStart === input.value.length
      )
    })
    assert.equal(
      await lastEdit.evaluate((element) => element.selectionStart),
      12,
    )
    await page
      .getByRole('button', { name: 'Done editing', exact: true })
      .click()
    await clickItemText(1, 0)
    const vegetables = page.locator('textarea[name="content.1.item"]')
    await vegetables.fill('First line\nBuy vegetables')
    await vegetables.evaluate((element) => element.setSelectionRange(15, 15))
    await vegetables.press('ArrowDown')
    const fruit = page.locator('textarea[name="content.2.item"]')
    await fruit.waitFor()
    await page.waitForFunction(() => {
      const input = document.querySelector('textarea[name="content.2.item"]')
      return document.activeElement === input && input.selectionStart === 4
    })
    assert.equal(await fruit.evaluate((element) => element.selectionStart), 4)
    await fruit.press('ArrowUp')
    await page.waitForFunction(() => {
      const input = document.querySelector('textarea[name="content.1.item"]')
      return document.activeElement === input && input.selectionStart === 15
    })
    assert.equal(
      await vegetables.evaluate((element) => element.selectionStart),
      15,
    )
    await vegetables.fill('Buy vegetables')
    await input.fill('Pending draft')
    await input.evaluate((element) => element.setSelectionRange(4, 4))
    await input.press('ArrowUp')
    await page.waitForFunction(() => {
      const input = document.querySelector('textarea[name="content.4.item"]')
      return document.activeElement === input && input.selectionStart === 4
    })
    assert.equal(await input.inputValue(), 'Pending draft')
    await page
      .getByRole('button', { name: 'Done editing', exact: true })
      .click()
    await input.fill('')
    // Enter splits an item at the caret, adding the rest as a new item below.
    await clickItemText(1, 4)
    await vegetables.press('Enter')
    await page.waitForFunction(() => {
      const input = document.querySelector('textarea[name="content.2.item"]')
      return document.activeElement === input && input.selectionStart === 0
    })
    assert.equal(
      await page.locator('textarea[name="content.2.item"]').inputValue(),
      'vegetables',
    )
    await page.locator('textarea[name="content.2.item"]').fill('')
    await page.locator('textarea[name="content.2.item"]').press('Backspace')
    await vegetables.waitFor()
    assert.equal(await vegetables.inputValue(), 'Buy ')
    await vegetables.fill('Buy vegetables')
    await page
      .getByRole('button', { name: 'Done editing', exact: true })
      .click()
    // Holding the grip reorders only unfinished items; a quick drag cancels.
    const drag = async ({
      shouldHold,
      source = 4,
      target = 3,
      shouldCancel = false,
      screenshotPath,
    }) => {
      const handle = await page
        .locator(`[data-task-index="${source}"]`)
        .locator('button')
        .first()
        .boundingBox()
      const destination = await page
        .locator(`[data-task-index="${target}"]`)
        .boundingBox()
      await page.mouse.move(
        handle.x + handle.width / 2,
        handle.y + handle.height / 2,
      )
      await page.mouse.down()
      if (shouldHold) await page.waitForTimeout(400)
      await page.mouse.move(
        destination.x + destination.width / 2,
        destination.y + destination.height / 2,
      )
      const marker = page.locator('[data-task-drop-marker]')
      if (shouldHold) {
        await marker.waitFor()
        assert.equal(
          await page
            .locator(`[data-task-index="${target}"]`)
            .getAttribute('data-task-drop'),
          source < target ? 'after' : 'before',
        )
        assert.equal(
          await page
            .locator(`[data-task-index="${source}"]`)
            .getAttribute('data-task-dragging'),
          'true',
        )
        if (screenshotPath)
          await page
            .locator('form.group\\/form')
            .screenshot({ path: screenshotPath })
      } else assert.equal(await marker.count(), 0)
      if (shouldCancel)
        await page
          .locator(`[data-task-index="${source}"]`)
          .locator('button')
          .first()
          .dispatchEvent('pointercancel', { pointerId: 1 })
      await page.mouse.up()
      await marker.waitFor({ state: 'hidden' })
    }
    await drag({ shouldHold: false })
    assert.equal(
      await page.getByRole('checkbox').nth(2).getAttribute('aria-label'),
      'Take bags',
    )
    await drag({ shouldHold: true })
    assert.equal(
      await page.getByRole('checkbox').nth(2).getAttribute('aria-label'),
      'Bring wallet',
    )
    await drag({ shouldHold: true, source: 3, target: 4, shouldCancel: true })
    assert.equal(
      await page.getByRole('checkbox').nth(2).getAttribute('aria-label'),
      'Bring wallet',
    )
    await page
      .getByRole('button', { name: 'Delete completed', exact: true })
      .click()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Delete completed', exact: true })
      .click()
    // The closing dialog hides the page behind it until it is gone.
    await page.getByRole('dialog').waitFor({ state: 'hidden' })
    assert.equal(await page.getByRole('checkbox').count(), 4)
    await page.getByRole('button', { name: 'Undo', exact: true }).last().click()
    await page.getByRole('heading', { name: 'Completed (1)' }).waitFor()
    const stored = await dbGetWhen(`tasks/${id}`, (fields) =>
      encrypted
        ? fields?.encrypted
        : fields?.content?.arrayValue?.values?.length === 5,
    )
    if (encrypted) {
      assert.ok(stored.encrypted)
      assert.ok(!stored.content)
      assert.ok(!JSON.stringify(stored).includes('Buy brown rice'))
    } else {
      const content = stored.content.arrayValue.values.map(
        (value) => value.mapValue.fields,
      )
      assert.equal(
        content.filter((item) => item.item.stringValue === 'Buy fruit').length,
        1,
      )
      assert.ok(
        content.find((item) => item.item.stringValue === 'Buy brown rice')
          .checked.booleanValue,
      )
      if (process.env.TASK_UX_SCREENSHOTS) {
        await mkdir(process.env.TASK_UX_SCREENSHOTS, { recursive: true })
        for (const language of ['en', 'id']) {
          for (const theme of ['light', 'dark']) {
            await dbPatch(`users/${uid}`, {
              language: { stringValue: language },
              theme: { stringValue: theme },
            })
            await page.reload()
            await page.setViewportSize({ width: 390, height: 844 })
            await page.waitForFunction(
              ({ language, theme }) =>
                document.documentElement.lang === language &&
                document.documentElement.classList.contains(theme),
              { language, theme },
            )
            await clickItemText(0, 0)
            await drag({
              shouldHold: true,
              shouldCancel: true,
              screenshotPath: `${process.env.TASK_UX_SCREENSHOTS}/${language}-${theme}.png`,
            })
            await page
              .getByRole('button', {
                name: language === 'en' ? 'Done editing' : 'Selesai mengedit',
                exact: true,
              })
              .click()
          }
        }
        await dbPatch(`users/${uid}`, {
          language: { stringValue: 'en' },
          theme: { stringValue: 'light' },
        })
        await page.reload()
        await page.getByRole('button', { name: 'Add', exact: true }).waitFor()
      }
      await dbPatch(`tasks/${id}`, {
        owner: { stringValue: 'another-owner' },
        permissions: {
          mapValue: {
            fields: {
              read: { arrayValue: { values: [{ stringValue: uid }] } },
              write: { arrayValue: { values: [] } },
            },
          },
        },
      })
      await page
        .getByRole('button', { name: 'Add', exact: true })
        .waitFor({ state: 'hidden' })
      assert.ok(await page.getByRole('checkbox').first().isDisabled())
      // Read-only items can't be opened for editing.
      assert.equal(
        await page.locator('[data-task-index] button:enabled').count(),
        0,
      )
    }
    // New lists with only unfinished text must also be created on leaving.
    await page.goto(`${APP}/tasks/create`)
    await page.locator('textarea[name=title]').fill('Pending-only list')
    await input.fill('Remember keys')
    await page.getByRole('button', { name: 'Back', exact: true }).click()
    await page
      .getByRole('link', { name: 'Pending-only list', exact: true })
      .waitFor()
    await page
      .getByRole('link', { name: 'Pending-only list', exact: true })
      .click()
    await page
      .getByRole('checkbox', { name: 'Remember keys', exact: true })
      .waitFor()
    const owned = (documents) =>
      documents.filter((task) => task.fields.owner?.stringValue === uid)
    assert.equal(
      owned(
        await dbListWhen(
          'tasks',
          (documents) => owned(documents).length >= (encrypted ? 2 : 1),
        ),
      ).length,
      encrypted ? 2 : 1,
    )
    await context.close()
  })

  test(`subtasks indent, check with their item and are kept (${encrypted ? 'encrypted' : 'plain'})`, async () => {
    const { page, context } = await newDevice(browser)
    const email = `subtasks-${encrypted}-${Date.now()}@example.com`
    await signUp(page, 'Subtask tester', email)
    if (encrypted) await setUpEncryption(page, 'subtasks passphrase 1')
    else await skipEncryptionSetup(page)
    await page.goto(`${APP}/tasks/create`)
    await page.locator('textarea[name=item]').fill('Pack\nTent\nStove')
    await page.getByRole('button', { name: 'Add', exact: true }).click()
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await page.waitForURL(/\/tasks\/(?!create)/)
    const id = page.url().split('/').pop()
    const row = (index) => page.locator(`[data-task-index="${index}"]`)
    const checkbox = (name) => page.getByRole('checkbox', { name, exact: true })
    // Tab indents the item being edited; the button does the same.
    await row(1).locator('button.cursor-text').click()
    await page.locator('textarea[name="content.1.item"]').press('Tab')
    await page.locator('[data-task-index="1"][data-task-subtask]').waitFor()
    await page
      .getByRole('button', { name: 'Done editing', exact: true })
      .click()
    await row(2).locator('button.cursor-text').click()
    await page
      .getByRole('button', { name: 'Make it a subtask', exact: true })
      .click()
    await page.locator('[data-task-index="2"][data-task-subtask]').waitFor()
    await page
      .getByRole('button', { name: 'Done editing', exact: true })
      .click()
    // The item is done once all its subtasks are, and reopens with one.
    await checkbox('Tent').click()
    await visibleText(page, '1 of 3 done').waitFor()
    assert.equal(await checkbox('Pack').isChecked(), false)
    await checkbox('Stove').click()
    await page.getByRole('heading', { name: 'Completed (3)' }).waitFor()
    assert.equal(await checkbox('Pack').isChecked(), true)
    await checkbox('Stove').click()
    await page
      .getByRole('heading', { name: 'Completed (3)' })
      .waitFor({ state: 'detached' })
    assert.equal(await checkbox('Pack').isChecked(), false)
    assert.equal(await checkbox('Tent').isChecked(), true)
    const stored = await dbGetWhen(`tasks/${id}`, (fields) =>
      encrypted
        ? fields?.encrypted
        : fields?.content?.arrayValue?.values?.[2]?.mapValue?.fields?.level,
    )
    if (encrypted) assert.ok(!JSON.stringify(stored).includes('Tent'))
    else
      assert.deepEqual(
        stored.content.arrayValue.values.map(
          ({ mapValue: { fields } }) => fields.level?.integerValue,
        ),
        [undefined, '1', '1'],
      )
    // Kept after a reload, unlocked again when encrypted.
    await page.waitForTimeout(1500)
    await page.reload()
    await checkbox('Stove').waitFor({ timeout: 30_000 })
    assert.equal(await page.locator('[data-task-subtask]').count(), 2)
    await context.close()
  })
}

for (const hasHitTest of [true, false]) {
  test(`mobile taps preserve the caret and focus within the tap event (${hasHitTest ? 'letter found by the browser' : 'nearest letter'})`, async () => {
    const { page, context } = await newDevice(browser, {
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    })
    try {
      if (!hasHitTest)
        await page.addInitScript(() => {
          // As in browsers that can't tell which letter is under a point.
          Document.prototype.caretPositionFromPoint = undefined
          Document.prototype.caretRangeFromPoint = undefined
        })
      await page.addInitScript(() => {
        let isInClick = false
        window.addEventListener(
          'click',
          (event) => {
            isInClick = true
            // Cover touch-generated clicks with no mouse click count as well.
            if (
              event.target instanceof HTMLElement &&
              event.target.closest('button.cursor-text')
            )
              Object.defineProperty(event, 'detail', { value: 0 })
          },
          true,
        )
        window.addEventListener('click', () => {
          isInClick = false
        })
        const focus = HTMLTextAreaElement.prototype.focus
        HTMLTextAreaElement.prototype.focus = function focusTaskInput(options) {
          if (this.name.startsWith('content.'))
            window.__taskFocusOutsideTap = !isInClick
          return focus.call(this, options)
        }
      })
      await signUp(
        page,
        'Mobile task tester',
        `mobile-tasks-${Date.now()}@example.com`,
      )
      await skipEncryptionSetup(page)
      await page.goto(`${APP}/tasks/create`)
      const wrapped =
        'A longer mobile task item that wraps across several lines on a phone screen.'
      await page.locator('textarea[name=title]').fill('Mobile cursor')
      await page.locator('textarea[name=item]').fill(wrapped)
      await page.getByRole('button', { name: 'Save', exact: true }).tap()
      await page.waitForURL(/\/tasks\/(?!create)/)
      const edit = page.locator('textarea[name="content.0.item"]')
      for (const text of [wrapped, 'First line\nSecond mobile line']) {
        if (text !== wrapped) {
          await edit.fill(text)
          await page
            .getByRole('button', { name: 'Done editing', exact: true })
            .tap()
        }
        const caret = text.indexOf(text === wrapped ? 'phone' : 'mobile') + 2
        const item = page.locator(
          '[data-task-index="0"] button.cursor-text > span:first-child',
        )
        // Navigation can leave the old creation form in the DOM briefly.
        // Wait for the saved item's visible, enabled text before measuring.
        await item.click({ trial: true })
        const point = await item.evaluate((element, offset) => {
          const range = document.createRange()
          range.setStart(element.firstChild, 0)
          range.setEnd(element.firstChild, 1)
          const firstTop = range.getBoundingClientRect().top
          range.setStart(element.firstChild, offset)
          range.setEnd(element.firstChild, offset + 1)
          const rectangle = range.getBoundingClientRect()
          return {
            x: rectangle.left + 1,
            y: rectangle.top + rectangle.height / 2,
            isLowerLine: rectangle.top > firstTop,
          }
        }, caret)
        assert.equal(point.isLowerLine, true, JSON.stringify(point))
        await page.touchscreen.tap(point.x, point.y)
        await page.waitForFunction((caret) => {
          const input = document.querySelector(
            'textarea[name="content.0.item"]',
          )
          return (
            document.activeElement === input &&
            input.selectionStart === caret &&
            input.selectionEnd === caret
          )
        }, caret)
        assert.equal(
          await page.evaluate(() => window.__taskFocusOutsideTap),
          false,
        )
        await page.keyboard.type('|')
        assert.equal(
          await edit.inputValue(),
          `${text.slice(0, caret)}|${text.slice(caret)}`,
        )
      }
    } finally {
      await context.close()
    }
  })
}

test('note formatting opens by button and right click, not long touch', async () => {
  const { page, context } = await newDevice(browser, { hasTouch: true })
  try {
    await signUp(
      page,
      'Formatting writer',
      `note-format-${Date.now()}@example.com`,
    )
    await setUpEncryption(page, 'formatting passphrase')
    await page.goto(`${APP}/notes/create`)
    await page
      .getByRole('textbox', { name: 'Title', exact: true })
      .fill('Formatted note')
    const editor = page.getByRole('textbox', { name: 'Content', exact: true })
    const toggle = page.getByRole('button', { name: 'Format', exact: true })
    // The right-click menu is a popup; the Format button shows a row in the
    // page's toolbar that stays open. Both are named "Text formatting".
    const menu = page
      .getByRole('dialog', { name: 'Text formatting', exact: true })
      .getByRole('group', { name: 'Text formatting', exact: true })
    const bar = page.locator(
      '[role="group"][aria-label="Text formatting"]:not([role="dialog"] *)',
    )
    const choose = (label) =>
      bar.getByRole('button', { name: label, exact: true }).click()
    await editor.click()
    await page.keyboard.insertText('Project plan')
    await selectTyped(page, 'Project plan')
    assert.equal(
      await page.locator('.milkdown-toolbar').count(),
      0,
      'selection alone does not open a competing toolbar',
    )
    // Right click over the selected words, so the menu keeps the selection.
    await editor
      .getByText('Project plan', { exact: true })
      .click({ button: 'right', position: { x: 10, y: 8 } })
    await menu.getByRole('button', { name: 'Bold', exact: true }).click()
    await editor.locator('strong').waitFor()
    assert.equal(
      await editor.locator('strong').textContent(),
      'Project plan',
      'right click preserves the selected text',
    )

    await menu.waitFor({ state: 'hidden' })
    await toggle.click()
    await bar.waitFor()
    assert.equal(await toggle.getAttribute('aria-pressed'), 'true')
    await choose('Heading')
    assert.equal(await editor.locator('h1').textContent(), 'Project plan')
    await choose('Subheading')
    assert.equal(await editor.locator('h2').textContent(), 'Project plan')
    await choose('Normal text')
    assert.equal(await editor.locator('h1, h2').count(), 0)
    await choose('Bulleted list')
    await editor.locator('ul li').waitFor()
    await choose('Numbered list')
    await editor.locator('ol li').waitFor()
    await choose('Numbered list')
    assert.equal(
      await editor.locator('ul, ol').count(),
      0,
      'choosing the same list removes it',
    )

    await toggle.click()
    await bar.waitFor({ state: 'hidden' })
    assert.equal(await toggle.getAttribute('aria-pressed'), 'false')

    // Touch and hold is left to the phone, which selects text with it
    // and shows its own menu: the formatting menu must stay closed.
    await editor.click({ position: { x: 20, y: 10 } })
    const bounds = await editor.boundingBox()
    const point = { x: bounds.x + 20, y: bounds.y + 10 }
    const touch = await context.newCDPSession(page)
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [point],
    })
    await page.waitForTimeout(900)
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    })
    assert.equal(
      await menu.count(),
      0,
      'touch and hold leaves text selection to the phone',
    )

    await editor.press('ControlOrMeta+a')
    await toggle.click()
    await choose('Code')
    assert.equal(await editor.locator('code').textContent(), 'Project plan')
    await editor.press('Control+s')
    await page.waitForURL(/\/notes\/(?!create)/, { timeout: 30_000 })
    const id = new URL(page.url()).pathname.split('/').pop()
    const document = await dbGetWhen(
      `notes/${id}`,
      (fields) => !!fields?.encrypted,
    )
    assert.ok(
      document.encrypted && !document.content,
      'formatted content stays encrypted',
    )
    await page.reload()
    await editor.locator('code').waitFor()
    assert.equal(await editor.textContent(), 'Project plan')
  } finally {
    await context.close()
  }
})

for (const encrypted of [false, true]) {
  test(`note keyboard saving keeps the last words (${encrypted ? 'encrypted' : 'plain'})`, async () => {
    const { page, context } = await newDevice(browser)
    try {
      const email = `note-keyboard-${encrypted}-${Date.now()}@example.com`
      await signUp(page, 'Note writer', email)
      if (encrypted) await setUpEncryption(page, 'note writing passphrase')
      else await skipEncryptionSetup(page)
      const uid = await uidOf(email)
      await page.goto(`${APP}/notes/create`)
      const title = page.getByRole('textbox', { name: 'Title', exact: true })
      const editor = page.getByRole('textbox', {
        name: 'Content',
        exact: true,
      })
      await editor.waitFor()

      // An empty shortcut never creates a note. Enter moves from the
      // title into the real editor, which has an accessible name.
      await title.press('Control+s')
      assert.equal(new URL(page.url()).pathname, '/notes/create')
      await title.press('Enter')
      // The editor takes the focus a moment after the key.
      await page.waitForFunction(
        () => document.activeElement?.getAttribute('aria-label') === 'Content',
      )
      await page.keyboard.insertText('Remember the milk')
      // Save before Milkdown's debounced form update can run.
      await page.keyboard.press('Control+s')
      await page.waitForURL(/\/notes\/(?!create)/, { timeout: 30_000 })
      const id = new URL(page.url()).pathname.split('/').pop()
      const url = page.url()
      const initial = await dbGetWhen(`notes/${id}`, (fields) =>
        encrypted
          ? !!fields?.encrypted
          : fields?.content?.stringValue?.includes('Remember the milk'),
      )
      assert.ok(initial)
      if (encrypted)
        assert.ok(!initial.title && !initial.content, 'content stays encrypted')
      else assert.equal(initial.title?.stringValue, '')

      // The other shortcut updates the same note, with the last words
      // still present after a reload (including encrypted notes).
      await editor.click()
      await page.keyboard.press('ControlOrMeta+End')
      await page.keyboard.insertText(' and bread')
      await page.keyboard.press('Meta+s')
      await visibleText(page, 'Saved').waitFor()
      await page.reload()
      await editor.waitFor()
      assert.match(await editor.textContent(), /Remember the milk and bread/)
      const ownNotes = (await dbList('notes')).filter(
        (item) => item.fields.owner?.stringValue === uid,
      )
      assert.equal(ownNotes.length, 1, 'saving does not duplicate the note')

      await page.goto(`${APP}/notes`)
      await page
        .getByRole('link', { name: 'Untitled note', exact: true })
        .click()
      await page.waitForURL(url)
      assert.match(await editor.textContent(), /Remember the milk and bread/)
    } finally {
      await context.close()
    }
  })
}

test('undo and redo in task lists, finance books and health logs', async () => {
  const { page, context } = await newDevice(browser)
  try {
    await signUp(page, 'Undo writer', `undo-${Date.now()}@example.com`)
    await setUpEncryption(page, 'undo passphrase')
    await page.waitForURL(/\/notes/, { timeout: 30_000 })
    const undo = () =>
      page.getByRole('button', { name: 'Undo', exact: true }).click()
    const redo = () =>
      page.getByRole('button', { name: 'Redo', exact: true }).click()
    const pause = () => page.waitForTimeout(1500)

    // A task list: adding an item is a step.
    await page.goto(`${APP}/tasks/create`)
    await page.locator('textarea[name=title]').fill('Groceries')
    await page.getByRole('button', { name: 'Save' }).click()
    await page.waitForURL(/\/tasks\/(?!create)/, { timeout: 30_000 })
    await page.waitForTimeout(2000)
    await page.locator('textarea[name=item]').fill('Eggs')
    await page.locator('textarea[name=item]').press('Enter')
    await shows(page, 'Eggs')
    await pause()
    await undo()
    await page.getByText('Eggs').waitFor({ state: 'hidden' })
    await redo()
    await shows(page, 'Eggs')

    // A finance book: its title, opened fresh (nothing to undo yet).
    await page.goto(`${APP}/finances/create`)
    await page.locator('textarea[name=title]').fill('Belanja')
    await page.getByRole('button', { name: 'Save' }).click()
    await page.waitForURL(/\/finances\/(?!create)/, { timeout: 30_000 })
    await page.waitForTimeout(2000)
    await page.reload()
    await page.waitForTimeout(3000)
    assert.equal(
      await page.getByRole('button', { name: 'Undo', exact: true }).isEnabled(),
      false,
    )
    const bookTitle = page.locator('textarea[name=title]')
    await bookTitle.fill('Belanja Oktober')
    await pause()
    await undo()
    assert.equal(await bookTitle.inputValue(), 'Belanja')
    await redo()
    assert.equal(await bookTitle.inputValue(), 'Belanja Oktober')

    // A health log: its name, and a removed reminder brought back.
    await page.goto(`${APP}/health/create`)
    await page.locator('textarea[name=name]').fill('Rara')
    await page.getByRole('button', { name: 'Save' }).click()
    await page.waitForURL(/\/health\/(?!create)/, { timeout: 30_000 })
    // The saved log's own page has replaced the creation form (which would
    // take an open dialog with it): only a saved log can be shared.
    await page
      .getByRole('button', { name: 'Share', exact: true })
      .first()
      .waitFor({ timeout: 30_000 })
    await page.getByRole('button', { name: 'Add reminder' }).click()
    await page.getByRole('button', { name: 'Add', exact: true }).click()
    await shows(page, 'Every 7 days')
    await visibleText(page, 'Saved').waitFor()
    await page.reload()
    await page.waitForTimeout(3000)
    const name = page.locator('textarea[name=name]')
    await name.fill('Rara Ayu')
    await pause()
    await undo()
    assert.equal(await name.inputValue(), 'Rara')
    await page.getByRole('button', { name: 'Remove reminder' }).click()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Remove reminder' })
      .click()
    await pause()
    await undo()
    await shows(page, 'Every 7 days')
  } finally {
    await context.close()
  }
})

test('a new item takes no typing between saving it and its own page', async () => {
  const { page, context } = await newDevice(browser)
  try {
    await signUp(page, 'Fast typist', `fast-typist-${Date.now()}@example.com`)
    await skipEncryptionSetup(page)
    const network = await context.newCDPSession(page)
    const setLatency = (latency) =>
      network.send('Network.emulateNetworkConditions', {
        offline: false,
        latency,
        downloadThroughput: -1,
        uploadThroughput: -1,
      })
    for (const [kind, field] of [
      ['notes', 'title'],
      ['tasks', 'title'],
      ['finances', 'title'],
      ['health', 'name'],
    ]) {
      await page.goto(`${APP}/${kind}/create`)
      const name = page.locator(`textarea[name=${field}]`)
      await name.fill('First')
      // Slow enough that the creation form is still there after saving.
      await setLatency(1500)
      await page.getByRole('button', { name: 'Save' }).first().click()
      await page
        .locator(`textarea[name=${field}][readonly]`)
        .waitFor({ timeout: 5000 })
      assert.ok(page.url().endsWith('/create'), `${kind}: still saving`)
      await setLatency(0)
      await page.waitForURL((url) => !url.pathname.endsWith('/create'), {
        timeout: 30_000,
      })
      // The item's own page can be edited again.
      await page
        .locator(`textarea[name=${field}]:not([readonly])`)
        .waitFor({ timeout: 30_000 })
      assert.equal(await name.inputValue(), 'First')
    }
  } finally {
    await context.close()
  }
})

test('an entry keeps the history of its amounts and calculations', async () => {
  const { page, context } = await newDevice(browser)
  try {
    const email = `amounts-${Date.now()}@example.com`
    await signUp(page, 'Amount keeper', email)
    await setUpEncryption(page, 'amount history passphrase')
    const uid = await uidOf(email)
    for (const [code, symbol, digits, rate] of [
      ['IDR', 'Rp', 0, 1],
      ['USD', '$', 2, 16_000],
    ])
      await dbPatch(`users/${uid}/currencies/${code}`, {
        code: { stringValue: code },
        symbol: { stringValue: symbol },
        maximumFractionDigits: { integerValue: String(digits) },
        rate: { doubleValue: rate },
        isDefault: { booleanValue: code === 'IDR' },
        createdAt: { timestampValue: new Date().toISOString() },
      })
    await page.goto(`${APP}/finances/create`)
    await page.locator('textarea[name=title]').fill('Groceries')
    await page.getByRole('button', { name: 'Save' }).first().click()
    await page.waitForURL(/\/finances\/(?!create)/, { timeout: 30_000 })

    const amount = page.locator('#finance-entry-amount')
    const saveEntry = () =>
      page.locator('form').getByRole('button', { name: 'Save' }).last().click()
    const row = page.locator('[data-entry-id]').filter({ hasText: 'Parking' })
    const openRow = () => row.locator('button').last().click()
    const history = page.getByRole('region', { name: 'Amount history' })

    await page.getByRole('button', { name: 'Add entry' }).click()
    await page.locator('input[name=description]').fill('Parking')
    await amount.fill('10000+11900')
    // The calculation is part of the unfinished entry kept over a reload.
    await page.waitForTimeout(500)
    await page.reload()
    await amount.waitFor({ timeout: 30_000 })
    assert.equal(await amount.inputValue(), '21,900')
    await saveEntry()
    await row.waitFor({ timeout: 5000 })
    await page
      .locator('form')
      .getByRole('button', { name: 'Cancel' })
      .last()
      .click()

    await openRow()
    await history.waitFor({ timeout: 5000 })
    assert.equal(await history.getByRole('listitem').count(), 1)
    assert.match(await history.innerText(), /10,000\+11,900 = .*21,900/)
    await amount.fill('25000')
    await saveEntry()
    await amount.waitFor({ state: 'detached' })

    // Stored with the book: newest first after a reload.
    await page.waitForTimeout(3000)
    await page.reload()
    await row.waitFor({ timeout: 30_000 })
    await openRow()
    const items = history.getByRole('listitem')
    await items.nth(1).waitFor({ timeout: 5000 })
    assert.match(await items.nth(0).innerText(), /25,000/)
    assert.match(await items.nth(1).innerText(), /10,000\+11,900 = .*21,900/)

    // In another currency it keeps the rate, and a new rate is a change too.
    const form = page.locator('form')
    await form.getByRole('button', { name: 'Currency' }).click()
    await page.getByRole('option', { name: 'USD ($)' }).click()
    await amount.fill('10+5')
    await saveEntry()
    await amount.waitFor({ state: 'detached' })
    await openRow()
    await items.nth(2).waitFor({ timeout: 5000 })
    assert.match(
      await items.nth(0).innerText(),
      /10\+5 = \$15.* 1 USD = 16,000 IDR/,
    )
    await form.getByRole('button', { name: '1 USD → IDR' }).click()
    await page.locator('input[name=rate]').fill('16000+500')
    await saveEntry()
    await amount.waitFor({ state: 'detached' })
    await openRow()
    await items.nth(3).waitFor({ timeout: 5000 })
    assert.match(
      await items.nth(0).innerText(),
      /\$15.* 1 USD = 16,000\+500 = 16,500 IDR/,
    )
    assert.match(await page.locator('main').innerText(), /247,500/)

    // A calculation typed for the total, which the amount comes from.
    await page.locator('input[name=total]').fill('200000-35000')
    await saveEntry()
    await amount.waitFor({ state: 'detached' })
    await openRow()
    await items.nth(4).waitFor({ timeout: 5000 })
    assert.match(
      await items.nth(0).innerText(),
      /\$10.* 1 USD = 16,500 IDR · 200,000−35,000 = .*165,000/,
    )
  } finally {
    await context.close()
  }
})

test('an account’s balance follows the entries linked to it', async () => {
  const { page, context } = await newDevice(browser)
  try {
    await signUp(page, 'Account user', `account-${Date.now()}@example.com`)
    await setUpEncryption(page, 'account balance passphrase')
    await page.goto(`${APP}/finances/create`)
    await page.locator('textarea[name=title]').fill('Household')
    await page.getByRole('button', { name: 'Save' }).first().click()
    await page.waitForURL(/\/finances\/(?!create)/, { timeout: 30_000 })

    const form = page.locator('form')
    const picker = form.getByRole('combobox', { name: 'Account' })
    const amount = page.locator('#finance-entry-amount')
    const row = page.locator('[data-entry-id]').filter({ hasText: 'Parking' })
    const openRow = () => row.locator('button').last().click()
    const choose = async (name) => {
      await picker.click()
      await page.getByRole('option', { name, exact: true }).click()
    }
    const saveEntry = () =>
      form.getByRole('button', { name: 'Save' }).last().click()
    const expectBalances = (cash, bank) =>
      page.waitForFunction(
        (expected) =>
          expected.every(
            (value, index) =>
              document.querySelector(`input[name="accounts.${index}.balance"]`)
                ?.value === value,
          ),
        [cash, bank],
        { timeout: 5000 },
      )

    // Without accounts there is nothing to choose.
    await page.getByRole('button', { name: 'Add entry' }).click()
    await amount.waitFor()
    assert.equal(await picker.count(), 0)
    await form.getByRole('button', { name: 'Cancel' }).click()

    for (const [index, name] of ['Cash', 'Bank'].entries()) {
      await page.getByRole('button', { name: 'Add account' }).click()
      await page.locator(`input[name="accounts.${index}.name"]`).fill(name)
      await page
        .locator(`input[name="accounts.${index}.balance"]`)
        .fill('100000')
    }

    await page.getByRole('button', { name: 'Add entry' }).click()
    await page.locator('input[name=description]').fill('Parking')
    await amount.fill('5000')
    await choose('Cash')
    await saveEntry()
    await expectBalances('95,000', '100,000')
    await form.getByRole('button', { name: 'Cancel' }).click()
    assert.match(await row.innerText(), /Cash/)

    // Only the change counts, and another account takes it over.
    await openRow()
    await amount.fill('8000')
    await saveEntry()
    await expectBalances('92,000', '100,000')
    await openRow()
    await choose('Bank')
    await saveEntry()
    await expectBalances('100,000', '92,000')

    // Stored with the book.
    await page.waitForTimeout(3000)
    await page.reload()
    await row.waitFor({ timeout: 30_000 })
    await expectBalances('100,000', '92,000')

    // Deleting gives it back; undo takes it again.
    await openRow()
    await form.getByRole('button', { name: 'Delete entry' }).click()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Delete entry' })
      .click()
    await expectBalances('100,000', '100,000')
    await page.getByRole('button', { name: 'Undo' }).first().click()
    await row.waitFor({ timeout: 5000 })
    await expectBalances('100,000', '92,000')
  } finally {
    await context.close()
  }
})

test('an account keeps the history of its balance, also for readers', async () => {
  const owner = await newDevice(browser)
  const reader = await newDevice(browser)
  const stamp = Date.now()
  const { page } = owner
  try {
    await signUp(page, 'History owner', `history-${stamp}@example.com`)
    await skipEncryptionSetup(page)
    await page.goto(`${APP}/finances/create`)
    await page.locator('textarea[name=title]').fill('Household')
    await page.getByRole('button', { name: 'Save' }).first().click()
    await page.waitForURL(/\/finances\/(?!create)/, { timeout: 30_000 })
    const url = page.url()

    const form = page.locator('form')
    const amount = page.locator('#finance-entry-amount')
    // Opens an account's history, reads its rows and closes it again.
    const rowsOf = async (device, name) => {
      await device
        .getByRole('button', { name: `Actions for ${name}`, exact: true })
        .click()
      await device.getByRole('menuitem', { name: 'Balance history' }).click()
      const dialog = device.getByRole('dialog')
      await dialog.getByText(`Balance history: ${name}`).waitFor()
      const rows = await dialog.getByRole('listitem').allInnerTexts()
      if (rows.length === 0) await dialog.getByText(/No changes yet/).waitFor()
      await device.keyboard.press('Escape')
      await dialog.waitFor({ state: 'hidden' })
      return rows
    }
    const expectRows = async (device, name, expected) => {
      const rows = await rowsOf(device, name)
      assert.equal(rows.length, expected.length, rows.join(' | '))
      for (const [index, parts] of expected.entries())
        for (const part of parts)
          assert.ok(rows[index].includes(part), `${rows[index]} has ${part}`)
    }

    // Typed key by key, with a pause long enough to be saved in between: one
    // change each.
    for (const [index, name] of ['Cash', 'Bank'].entries()) {
      await page.getByRole('button', { name: 'Add account' }).click()
      await page.locator(`input[name="accounts.${index}.name"]`).fill(name)
      const balance = page.locator(`input[name="accounts.${index}.balance"]`)
      await balance.pressSequentially('100')
      await page.waitForTimeout(1200)
      await balance.pressSequentially('000')
      await balance.blur()
    }
    const typed = ['Typed by hand', '+', '100,000']
    await expectRows(page, 'Cash', [typed])

    // An entry added, then changed.
    await page.getByRole('button', { name: 'Add entry' }).click()
    await page.locator('input[name=description]').fill('Parking')
    await amount.fill('5000')
    await form.getByRole('combobox', { name: 'Account' }).click()
    await page.getByRole('option', { name: 'Cash', exact: true }).click()
    await form.getByRole('button', { name: 'Save' }).last().click()
    await form.getByRole('button', { name: 'Cancel' }).click()
    // A pause, so undo takes the change and the new entry as two steps.
    await page.waitForTimeout(1000)
    await page
      .locator('[data-entry-id]')
      .filter({ hasText: 'Parking' })
      .locator('button')
      .last()
      .click()
    await amount.fill('8000')
    await form.getByRole('button', { name: 'Save' }).last().click()
    await amount.waitFor({ state: 'hidden' })
    const added = ['Entry added · Parking', '5,000', '95,000']
    const changed = ['Entry changed · Parking', '3,000', '92,000']
    await expectRows(page, 'Cash', [changed, added, typed])

    // Undo takes the row away with the balance; redo brings both back.
    await page.waitForTimeout(1000)
    await page.getByRole('button', { name: 'Undo' }).first().click()
    await expectRows(page, 'Cash', [added, typed])
    await page.getByRole('button', { name: 'Redo' }).first().click()
    await expectRows(page, 'Cash', [changed, added, typed])

    // Money moved shows on both accounts.
    await page.getByRole('button', { name: 'Actions for Bank' }).click()
    await page.getByRole('menuitem', { name: 'Move money' }).click()
    const move = page.getByRole('dialog')
    await move.locator('input[name=amount]').fill('20000')
    await move.getByRole('button', { name: 'Move', exact: true }).click()
    await move.waitFor({ state: 'hidden' })
    const received = ['Moved from Bank', '+', '20,000', '112,000']
    const sent = ['Moved to Cash', '20,000', '80,000']
    await expectRows(page, 'Bank', [sent, typed])

    // Stored with the book.
    await page.waitForTimeout(3000)
    await page.reload()
    await page.locator('[data-entry-id]').waitFor({ timeout: 30_000 })
    await expectRows(page, 'Cash', [received, changed, added, typed])

    // Someone who can only read sees the history, and nothing to change.
    const email = `history-reader-${stamp}@example.com`
    await signUp(reader.page, 'History reader', email)
    await skipEncryptionSetup(reader.page)
    await shareWith(page, email, 'Read only')
    await page.keyboard.press('Escape')
    await acceptInvitation(reader.page, 'Household', 'finances')
    await reader.page.goto(url)
    await reader.page
      .getByRole('button', { name: 'Actions for Cash' })
      .click({ timeout: 30_000 })
    assert.deepEqual(await reader.page.getByRole('menuitem').allInnerTexts(), [
      'Balance history',
    ])
    await reader.page.keyboard.press('Escape')
    await reader.page.getByRole('menu').waitFor({ state: 'hidden' })
    await expectRows(reader.page, 'Cash', [received, changed, added, typed])

    // A balance typed and saved here follows one typed on another device, and
    // the history has both.
    const other = await newDevice(browser)
    try {
      const bankOn = (device) =>
        device.locator('input[name="accounts.1.balance"]')
      await bankOn(page).fill('90000')
      await bankOn(page).blur()
      await signIn(other.page, `history-${stamp}@example.com`)
      await other.page.waitForURL(/\/notes/, { timeout: 30_000 })
      await other.page.goto(url)
      await other.page.waitForFunction(
        () =>
          document.querySelector('input[name="accounts.1.balance"]')?.value ===
          '90,000',
        undefined,
        { timeout: 30_000 },
      )
      await bankOn(other.page).fill('95000')
      await bankOn(other.page).blur()
      await page.waitForFunction(
        () =>
          document.querySelector('input[name="accounts.1.balance"]')?.value ===
          '95,000',
        undefined,
        { timeout: 15_000 },
      )
      const latest = [
        ['Typed by hand', '+', '5,000', '95,000'],
        ['Typed by hand', '+', '10,000', '90,000'],
      ]
      await expectRows(page, 'Bank', [...latest, sent, typed])
    } finally {
      await other.context.close()
    }

    // A copy of the book starts without a history.
    await page.goto(`${APP}/finances`)
    const card = page.getByRole('link', { name: 'Household', exact: true })
    await card.waitFor({ state: 'attached', timeout: 30_000 })
    await page.getByRole('button', { name: 'Duplicate' }).first().click()
    const copy = page.getByRole('link', { name: 'Household (copy)' })
    await copy.waitFor({ state: 'attached', timeout: 30_000 })
    await page.goto(new URL(await copy.getAttribute('href'), APP).href)
    await page.locator('[data-entry-id]').waitFor({ timeout: 30_000 })
    await expectRows(page, 'Cash', [])
  } finally {
    await owner.context.close()
    await reader.context.close()
  }
})

test('an entry still being typed goes along when its new book is saved', async () => {
  const { page, context } = await newDevice(browser)
  try {
    await signUp(page, 'Entry typist', `entry-typist-${Date.now()}@example.com`)
    await setUpEncryption(page, 'entry typing passphrase')
    const description = page.locator('input[name=description]')
    const amount = page.locator('#finance-entry-amount')
    const expectEntry = async (text) => {
      await description.waitFor({ timeout: 30_000 })
      assert.equal(await description.inputValue(), text)
      assert.equal(await amount.inputValue(), '5,000')
    }

    // In a book not saved yet it comes back after a reload, like in others.
    await page.goto(`${APP}/finances/create`)
    await page.getByRole('button', { name: 'Add entry' }).click()
    await description.fill('Parking')
    await amount.fill('5000')
    await page.waitForTimeout(500)
    await page.reload()
    await expectEntry('Parking')

    // Saving the book opens it with the entry still there, not added yet.
    await page.locator('textarea[name=title]').fill('Trip')
    await page.getByRole('button', { name: 'Save' }).first().click()
    await page.waitForURL(/\/finances\/(?!create)/, { timeout: 30_000 })
    await expectEntry('Parking')
    // Readable text of a book that may be encrypted stays in this tab only.
    assert.deepEqual(
      await page.evaluate(() =>
        Object.keys(localStorage).filter((key) =>
          key.startsWith('catatsaja-draft:entry:'),
        ),
      ),
      [],
    )
    await page
      .locator('form')
      .getByRole('button', { name: 'Save' })
      .last()
      .click()
    await visibleText(page, 'Parking').waitFor()

    // The next new book starts empty.
    await page.goto(`${APP}/finances/create`)
    await page.getByRole('button', { name: 'Add entry' }).waitFor()
    assert.equal(await description.count(), 0)
  } finally {
    await context.close()
  }
})

test('card colours and animated emojis need Plus', async () => {
  const { page, context } = await newDevice(browser)
  const email = `card-colours-${Date.now()}@example.com`
  await signUp(page, 'Colour tester', email)
  await skipEncryptionSetup(page)
  const id = await createNote(page, 'Shiny note')
  const uid = await uidOf(email)
  const setPlus = (endsAt) =>
    dbPatch(`users/${uid}`, {
      plan: { stringValue: 'plus' },
      planEndsAt: { timestampValue: endsAt },
    })
  const swatch = (name) => page.getByRole('button', { name, exact: true })
  const openPicker = async () => {
    await page.goto(`${APP}/notes`)
    await swatch('Colour and emoji').click()
    await swatch('Gold').waitFor()
  }

  // Without Plus they are shown but can't be chosen.
  await setPlus('2020-01-01T00:00:00Z')
  await openPicker()
  await page.getByText('These colours and animated emojis need Plus.').waitFor()
  for (const name of ['Gold', 'Brushed metal', 'Linen', 'Rainbow'])
    assert.ok(await swatch(name).isDisabled(), `${name} is locked`)
  assert.ok(await swatch('Red').isEnabled())
  assert.ok(
    await page.getByRole('checkbox').isDisabled(),
    'animation is locked',
  )
  await page.getByRole('button', { name: 'What is Plus?' }).click()
  await page
    .getByText(
      'Card colours such as titanium, aurora and holographic, and animated card emojis',
    )
    .waitFor()

  await setPlus('2099-01-01T00:00:00Z')
  await openPicker()
  await swatch('Brushed metal').click()
  // Turned on, only the emojis that have an animated picture are listed.
  await swatch('briefcase').waitFor()
  await page.getByRole('checkbox').click()
  await swatch('briefcase').waitFor({ state: 'detached' })
  await swatch('fire').click()
  const picture = page.locator('img[src*="1f525"]')
  await picture.waitFor()
  assert.ok(await picture.evaluate((image) => image.naturalWidth > 0))
  // The still emoji (shown when less motion is preferred) sits in the same
  // place as its animated picture.
  const assertSamePlace = async () => {
    const place = () =>
      picture.evaluate(({ parentElement: { offsetTop, offsetHeight } }) => ({
        offsetTop,
        offsetHeight,
      }))
    await page.waitForFunction(
      () => document.querySelector('img[src*="1f525"]')?.offsetHeight > 0,
    )
    const animated = await place()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    assert.deepEqual(await place(), animated)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
  }
  await assertSamePlace()
  const stored = await dbGetWhen(
    `notes/${id}`,
    (fields) => fields?.cardStyle?.mapValue.fields.emoji,
  )
  assert.equal(
    stored.cardStyle.mapValue.fields.color.stringValue,
    'brushedMetal',
  )
  assert.equal(stored.cardStyle.mapValue.fields.animated.booleanValue, true)

  // The note's own page shows the same moving emoji.
  await page.goto(`${APP}/notes/${id}`)
  await picture.waitFor()
  await assertSamePlace()

  // Once Plus ends the card keeps its colour, and it can be taken away.
  await setPlus('2020-01-01T00:00:00Z')
  await openPicker()
  assert.equal(
    await swatch('Brushed metal').getAttribute('aria-pressed'),
    'true',
  )
  await swatch('None').first().click()
  await page.waitForFunction(
    () =>
      document
        .querySelector('[aria-label="Brushed metal"]')
        ?.getAttribute('aria-pressed') === 'false',
  )
  await context.close()
})

test('a long encrypted list draws its newest notes first, the rest on scroll', async () => {
  const { page, context } = await newDevice(browser)
  const email = `long-list-${Date.now()}@example.com`
  await signUp(page, 'Long list', email)
  await setUpEncryption(page, 'long list passphrase')
  const id = await createNote(page, 'Zebra original')
  const fields = await dbGetWhen(`notes/${id}`, (stored) => stored?.encrypted)
  // The same sealed note many times over, each a day older than the last.
  const at = (days) => ({
    timestampValue: new Date(Date.now() - days * 864e5).toISOString(),
  })
  for (let index = 1; index <= 60; index++)
    await dbPatch(`notes/long-${id}-${index}`, {
      ...fields,
      createdAt: at(index),
      updatedAt: at(index),
      // The oldest is pinned, so it belongs at the top.
      ...(index === 60 && {
        pinnedBy: fields.permissions.mapValue.fields.read,
      }),
    })

  const cards = page.locator('.collection-item')
  const card = (index) => page.locator(`a[href="/notes/long-${id}-${index}"]`)
  let workers = 0
  page.on('worker', () => workers++)
  await page.goto(`${APP}/notes`)
  await card(1).waitFor({ timeout: 30_000 })
  await card(60).waitFor()
  assert.ok(workers > 0, 'the notes are opened in the background')
  assert.ok((await cards.count()) < 61, 'not every card is drawn at once')
  assert.equal(await card(59).count(), 0)

  // Every note is found by the search, drawn or not.
  await page.goto(`${APP}/notes?q=zebra`)
  await page.getByText('61 results for').waitFor({ timeout: 30_000 })

  await page.goto(`${APP}/notes`)
  await card(1).waitFor({ timeout: 30_000 })
  for (let step = 0; step < 20 && (await card(59).count()) === 0; step++) {
    await page.mouse.wheel(0, 3000)
    await page.waitForTimeout(200)
  }
  await card(59).waitFor()
  assert.equal(await cards.count(), 61)

  await context.close()
})

test('a new device is asked about notifications once, after encryption', async () => {
  // The emulators have no push service, so only an iPhone outside the
  // installed app is asked: there it says to install first.
  const { page, context } = await newDevice(browser, {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  })
  try {
    await signUp(page, 'Push asker', `push-ask-${Date.now()}@example.com`)
    await skipEncryptionSetup(page)
    const step = page.getByText('Get notifications on this device?')
    await step.waitFor({ timeout: 30_000 })
    await shows(page, 'notifications work only in the installed app')
    assert.equal(await page.getByRole('button', { name: 'Turn on' }).count(), 0)
    await page.getByRole('button', { name: 'Not now' }).click()
    await step.waitFor({ state: 'hidden' })

    // Not asked again on this device.
    await page.goto(`${APP}/tasks/create`)
    await page.locator('textarea[name=title]').waitFor({ timeout: 30_000 })
    assert.equal(await step.count(), 0)

    // Settings say the same, not that this browser can't.
    await page.goto(`${APP}/settings`)
    await shows(page, 'notifications work only in the installed app')
  } finally {
    await context.close()
  }
})

test('links in account emails open on the app’s own page', async () => {
  const email = `email-links-${Date.now()}@example.com`
  const { page, context } = await newDevice(browser)
  try {
    await signUp(page, 'Link tester', email)
    await skipEncryptionSetup(page)

    // Signed in, the verification link stays on its page.
    const verify = await emailedLink(email, 'VERIFY_EMAIL')
    await page.goto(verify)
    await shows(page, 'Email verified')
    assert.match(page.url(), /\/auth\/action\?/)
    // A link works once.
    await page.goto(verify)
    await shows(page, 'already been used')
  } finally {
    await context.close()
  }

  const device = await newDevice(browser)
  try {
    await device.page.goto(`${APP}/auth/forgot-password`)
    await device.page.locator('input[name=email]').fill(email)
    await device.page.locator('form button[type=submit]').click()
    await shows(device.page, 'If an account uses this email')
    await device.page.goto(await emailedLink(email, 'PASSWORD_RESET'))
    await shows(device.page, email)
    await device.page.locator('input[name=password]').fill('new password 1')
    await device.page
      .locator('input[name=confirmPassword]')
      .fill('new password 1')
    await device.page.getByRole('button', { name: 'Save password' }).click()
    await shows(device.page, 'Password changed')
    await signIn(device.page, email, 'new password 1')
    await device.page.waitForURL((url) => !url.pathname.startsWith('/auth'), {
      timeout: 30_000,
    })
  } finally {
    await device.context.close()
  }
})

test('a page that crashes shows the error page, and leads back', async () => {
  const { page, context } = await newDevice(browser)
  const crash = (file, name) =>
    page.route(`**/app/components/pages/${file}/index.tsx*`, (route) =>
      route.fulfill({
        contentType: 'text/javascript',
        body: `export const ${name} = () => { throw new Error('my diary') }`,
      }),
    )
  const failed = page.getByRole('heading', { name: 'Something went wrong' })
  try {
    // A public page: the error replaces the whole document.
    await crash('about', 'AboutPage')
    await page.goto(`${APP}/about`)
    await failed.waitFor({ timeout: 30_000 })
    assert.equal(await page.getByText('my diary').count(), 0)
    await page.unroute('**/app/components/pages/about/index.tsx*')
    await page.getByRole('button', { name: 'Reload' }).click()
    await failed.waitFor({ state: 'hidden', timeout: 30_000 })

    // A signed-in page.
    await signUp(page, 'Crash tester', `crash-${Date.now()}@example.com`)
    await skipEncryptionSetup(page)
    await crash('trash', 'TrashPage')
    await page.goto(`${APP}/trash`)
    await failed.waitFor({ timeout: 30_000 })
    await page.getByRole('link', { name: 'Go to the start page' }).click()
    await page.waitForURL(`${APP}/notes`, { timeout: 30_000 })
    assert.equal(await failed.count(), 0)
  } finally {
    await context.close()
  }
})

// The deletion itself is tested with the functions (`pnpm test:functions`);
// here the function's answer is a fixed one.
test('deleting the account asks for the password and signs out', async () => {
  const { page, context } = await newDevice(browser)
  let calls = 0
  await page.route('**/deleteAccount', (route) => {
    if (route.request().method() === 'POST') calls++
    return route.fulfill({
      headers: {
        'access-control-allow-origin': '*',
        'access-control-allow-headers': '*',
      },
      json: { result: { ok: true } },
    })
  })
  try {
    await signUp(page, 'Leaver', `leaver-${Date.now()}@example.com`)
    await skipEncryptionSetup(page)
    await page.goto(`${APP}/settings/account`)
    await page.getByRole('button', { name: 'Delete account…' }).click()
    const dialog = page.getByRole('dialog')
    const submit = dialog.getByRole('button', { name: 'Delete my account' })
    const password = dialog.locator('input[name=password]')
    await password.fill('not my password')
    assert.equal(await submit.isDisabled(), true)
    await dialog.getByRole('checkbox').click()
    await submit.click()
    await dialog.getByRole('alert').waitFor({ timeout: 30_000 })
    assert.equal(calls, 0)

    await password.fill('password123')
    await submit.click()
    await page.waitForURL(`${APP}/`, { timeout: 30_000 })
    assert.equal(calls, 1)
    await page.goto(`${APP}/notes`)
    await page.waitForURL((url) => url.pathname === '/auth/sign-in', {
      timeout: 30_000,
    })
  } finally {
    await context.close()
  }
})

for (const encrypted of [false, true]) {
  test(`split view follows the screen’s shape and saves both panes on closing (${encrypted ? 'encrypted' : 'plain'})`, async () => {
    const { page, context } = await newDevice(browser)
    const email = `split-${encrypted}-${Date.now()}@example.com`
    try {
      await signUp(page, 'Split tester', email)
      if (encrypted) await setUpEncryption(page, 'split passphrase 1')
      else await skipEncryptionSetup(page)
      const id = await createNote(page, 'Trip plan')
      await page.getByRole('link', { name: 'Split view' }).click()
      await page.waitForURL(/\/split\?/)
      const first = page.frameLocator('iframe[title="First pane"]')
      const second = page.frameLocator('iframe[title="Second pane"]')
      const noteTitle = first.locator('textarea[name=title]')
      await noteTitle.waitFor({ timeout: 30_000 })
      await second.locator('main').waitFor({ timeout: 30_000 })
      // The menu belongs to the page around the panes.
      assert.equal(
        await first.getByRole('link', { name: 'Settings' }).count(),
        0,
      )

      // Each pane has the pages above it, so the menu doesn't repeat them.
      assert.equal(
        await page.getByRole('link', { name: 'Finances' }).count(),
        0,
      )
      assert.equal(await page.locator('aside').count(), 0)
      await page.getByRole('button', { name: 'Account menu' }).click()
      await page.getByRole('menuitem', { name: 'Settings' }).waitFor()
      await page.keyboard.press('Escape')

      // What the menu links to opens in the pane under it.
      const inMenuPane = async (item, path) => {
        await page.getByRole('button', { name: 'Account menu' }).click()
        await page.getByRole('menuitem', { name: item, exact: true }).click()
        await page.waitForURL(
          (url) =>
            url.pathname === '/split' &&
            url.searchParams.get('first') === `/notes/${id}` &&
            url.searchParams.get('second') === path,
        )
      }
      const openedPane = page.getByRole('region', { name: 'Second pane' })
      await inMenuPane('Settings', '/settings')
      await second.getByRole('heading', { name: 'Settings' }).waitFor()
      await page.waitForFunction(
        () => document.title === 'Trip plan | Settings · Catat Saja',
      )
      // The public pages aren't part of the app: a new tab, panes kept.
      await page.getByRole('button', { name: 'Account menu' }).click()
      const [aboutTab] = await Promise.all([
        context.waitForEvent('page'),
        page.getByRole('menuitem', { name: 'About', exact: true }).click(),
      ])
      await aboutTab.waitForURL(`${APP}/about`)
      await aboutTab.close()
      assert.equal(new URL(page.url()).searchParams.get('second'), '/settings')
      await openedPane.getByRole('button', { name: 'Tasks' }).click()
      await page.waitForURL(
        (url) => url.searchParams.get('second') === '/tasks',
      )

      const boxes = () =>
        Promise.all(
          ['First pane', 'Second pane'].map((title) =>
            page.locator(`iframe[title="${title}"]`).boundingBox(),
          ),
        )
      const [left, right] = await boxes()
      assert.ok(right.x >= left.x + left.width, 'side by side when wide')
      // The tab names both panes, and follows what is typed.
      const hasTitle = (title) =>
        page.waitForFunction((text) => document.title === text, title)
      await hasTitle('Trip plan | Tasks · Catat Saja')
      await noteTitle.fill('Trip plan, unsaved')
      await hasTitle('Trip plan, unsaved | Tasks · Catat Saja')
      if (process.env.SPLIT_SHOTS)
        await page.screenshot({
          path: `${process.env.SPLIT_SHOTS}/wide-${encrypted}.png`,
        })
      await page.setViewportSize({ width: 800, height: 1200 })
      const separator = page.getByRole('separator', {
        name: 'Resize the panes',
      })
      await page.waitForFunction(
        () =>
          document
            .querySelector('[role=separator][aria-valuenow]')
            ?.getAttribute('aria-orientation') === 'horizontal',
      )
      const [top, bottom] = await boxes()
      assert.ok(bottom.y >= top.y + top.height, 'stacked when tall')
      // Turning the screen keeps the panes as they were.
      assert.equal(await noteTitle.inputValue(), 'Trip plan, unsaved')

      // The panes glide to a new size and slide to a new place.
      const slid = () =>
        page.waitForFunction(() =>
          [...document.querySelectorAll('section:has(> iframe)')].every(
            (pane) => pane.getAnimations().length === 0,
          ),
        )
      const grip = await separator.boundingBox()
      const x = grip.x + grip.width / 2
      const y = grip.y + grip.height / 2
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x, y - 150, { steps: 5 })
      await page.mouse.up()
      await slid()
      const [smaller] = await boxes()
      assert.ok(smaller.height < top.height - 100, 'the divider resizes')

      // Let go near a third it catches there; further away it stays put.
      const ratioAfterDragTo = async (share) => {
        const from = await separator.boundingBox()
        await page.mouse.move(x, from.y + from.height / 2)
        await page.mouse.down()
        await page.mouse.move(x, 1200 * share, { steps: 5 })
        await page.mouse.up()
        await slid()
        return separator.getAttribute('aria-valuenow')
      }
      assert.equal(await ratioAfterDragTo(0.34), '33')
      assert.equal(await ratioAfterDragTo(0.42), '42')
      assert.equal(await ratioAfterDragTo(0.49), '50')

      // Swapping moves the panes without loading them again: what is typed
      // stays, each keeps its size, and the address follows.
      assert.equal(await ratioAfterDragTo(0.34), '33')
      const swapButton = page.getByRole('button', { name: 'Swap the panes' })
      const addressHas = (firstPath, secondPath) =>
        page.waitForURL(
          (url) =>
            url.searchParams.get('first') === firstPath &&
            url.searchParams.get('second') === secondPath,
        )
      const frameMarks = () =>
        Promise.all(
          [first, second].map((frame) =>
            frame.locator('html').evaluate((html) => html.dataset.mark),
          ),
        )
      await first.locator('html').evaluate((html) => {
        html.dataset.mark = 'note'
      })
      await second.locator('html').evaluate((html) => {
        html.dataset.mark = 'tasks'
      })
      // Typed right before, so it is not saved yet.
      await noteTitle.fill('Trip plan, swapped')
      await swapButton.click()
      await addressHas('/tasks', `/notes/${id}`)
      const swappedTitle = second.locator('textarea[name=title]')
      assert.equal(await swappedTitle.inputValue(), 'Trip plan, swapped')
      assert.deepEqual(await frameMarks(), ['tasks', 'note'])
      assert.equal(await separator.getAttribute('aria-valuenow'), '67')
      await slid()
      const [above, below] = await boxes()
      assert.ok(below.y >= above.y + above.height, 'drawn in the new order')
      await hasTitle('Tasks | Trip plan, swapped · Catat Saja')
      // The bar above a pane goes on opening pages in that pane.
      await page
        .getByRole('region', { name: 'First pane' })
        .getByRole('button', { name: 'Health' })
        .click()
      await addressHas('/health', `/notes/${id}`)
      await page.setViewportSize({ width: 1280, height: 800 })
      await page
        .locator('[role=separator][aria-orientation=vertical][aria-valuenow]')
        .waitFor()
      await slid()
      const [swappedLeft, swappedRight] = await boxes()
      assert.ok(swappedRight.x >= swappedLeft.x + swappedLeft.width)
      await swapButton.click()
      await addressHas(`/notes/${id}`, '/health')
      await swapButton.click()
      await addressHas('/health', `/notes/${id}`)
      await page
        .getByRole('region', { name: 'First pane' })
        .getByRole('button', { name: 'Tasks' })
        .click()
      await addressHas('/tasks', `/notes/${id}`)
      // The focus stays on the button, so the keyboard swaps them back.
      await swapButton.focus()
      await page.keyboard.press('Enter')
      await addressHas(`/notes/${id}`, '/tasks')
      await page.keyboard.press('Enter')
      await addressHas('/tasks', `/notes/${id}`)
      await page.keyboard.press('Enter')
      await addressHas(`/notes/${id}`, '/tasks')
      await slid()
      assert.deepEqual(await frameMarks(), ['note', 'tasks'])
      await noteTitle.fill('Trip plan, unsaved')
      // Even panes again, for what follows.
      await page.setViewportSize({ width: 800, height: 1200 })
      await page
        .locator('[role=separator][aria-orientation=horizontal][aria-valuenow]')
        .waitFor()
      assert.equal(await ratioAfterDragTo(0.49), '50')

      // A phone gives the panes the bottom bar's place.
      await page.setViewportSize({ width: 390, height: 844 })
      assert.equal(await page.locator('nav[data-variant=bottom]').count(), 0)
      const [, phone] = await boxes()
      assert.equal(Math.round(phone.y + phone.height), 844)
      assert.equal(await noteTitle.inputValue(), 'Trip plan, unsaved')

      // Another kind of item in the second pane, still being typed.
      const pane = page.getByRole('region', { name: 'Second pane' })
      await pane.getByRole('button', { name: 'Finances' }).click()
      await page.waitForURL((url) =>
        url.searchParams.get('second')?.startsWith('/finances'),
      )
      await hasTitle('Trip plan, unsaved | Finances · Catat Saja')
      // A pane's search opens the result in that pane.
      await pane.getByRole('button', { name: 'Search', exact: true }).click()
      await page.getByRole('combobox', { name: 'Search' }).fill('Trip')
      await page.getByRole('option', { name: /Trip plan/ }).click()
      await page.waitForURL(
        (url) => url.searchParams.get('second') === `/notes/${id}`,
      )
      assert.equal(new URL(page.url()).pathname, '/split')
      await pane.getByRole('button', { name: 'Notes' }).click()
      await second.getByRole('link', { name: 'Trip plan' }).first().waitFor()
      await second.locator('[data-floating-create]').click()
      await page.waitForURL(
        (url) => url.searchParams.get('second') === '/notes/create',
      )
      await second.locator('textarea[name=title]').fill('Packing list')
      await noteTitle.fill('Trip plan, final')
      await pane.getByRole('button', { name: 'Close this pane' }).click()
      await page.waitForURL(`${APP}/notes/${id}`, { timeout: 15_000 })
      await page.waitForFunction(
        () =>
          document.querySelector('textarea[name=title]')?.value ===
          'Trip plan, final',
      )
      await hasTitle('Trip plan, final · Catat Saja')
      await page.goto(`${APP}/notes`)
      await page
        .getByRole('link', { name: 'Packing list' })
        .first()
        .waitFor({ state: 'attached', timeout: 15_000 })

      // The start page and menu order chosen in Settings decide what opens.
      await page.setViewportSize({ width: 1280, height: 800 })
      const uid = await uidOf(email)
      await dbPatch(`users/${uid}`, {
        startPage: { stringValue: 'finances' },
        navOrder: {
          arrayValue: {
            values: ['health', 'finances', 'notes', 'tasks'].map((name) => ({
              stringValue: name,
            })),
          },
        },
      })
      const opensWith = (panes) =>
        page
          .locator(`a[href="/split?${new URLSearchParams(panes)}"]`)
          .first()
          .waitFor({ timeout: 15_000 })
      await opensWith({ first: '/notes', second: '/finances' })
      await page.goto(`${APP}/settings`)
      await opensWith({ first: '/finances', second: '/settings' })
      await page.setViewportSize({ width: 800, height: 1200 })
      await opensWith({ first: '/settings', second: '/finances' })
      await page.setViewportSize({ width: 1280, height: 800 })
      await page.goto(`${APP}/finances`)
      await opensWith({ first: '/finances', second: '/health' })
      await page.getByRole('link', { name: 'Split view' }).click()
      await page.waitForURL(/\/split\?/)
      const pages = page
        .getByRole('region', { name: 'First pane' })
        .getByRole('navigation')
        .getByRole('button')
      // The address changes before the page is drawn.
      await pages.first().waitFor({ timeout: 15_000 })
      const names = await pages.allTextContents()
      assert.deepEqual(names, ['Health', 'Finances', 'Notes', 'Tasks'])

      // After a swap, the menu's links open in the pane now under it, and
      // closing the other pane leaves that one.
      await second.locator('main').waitFor({ timeout: 30_000 })
      const before = new URL(page.url()).searchParams
      await page.getByRole('button', { name: 'Swap the panes' }).click()
      await page.waitForURL(
        (url) =>
          url.searchParams.get('first') === before.get('second') &&
          url.searchParams.get('second') === before.get('first'),
      )
      await page.getByRole('button', { name: 'Account menu' }).click()
      await page
        .getByRole('menuitem', { name: 'Settings', exact: true })
        .click()
      await page.waitForURL(
        (url) =>
          url.searchParams.get('first') === before.get('second') &&
          url.searchParams.get('second') === '/settings',
      )
      await page
        .getByRole('region', { name: 'First pane' })
        .getByRole('button', { name: 'Close this pane' })
        .click()
      await page.waitForURL(`${APP}/settings`, { timeout: 15_000 })

      // Cards follow a pane that gets narrower, instead of running out of it.
      await page.goto(`${APP}/split?first=/notes&second=/tasks`)
      const card = first.locator('.collection-item').first()
      await card.waitFor({ timeout: 30_000 })
      const cardWidth = async () => (await card.boundingBox()).width
      assert.ok((await cardWidth()) > 500)
      await page.setViewportSize({ width: 800, height: 700 })
      await page.waitForTimeout(1000)
      const paneBox = await page
        .locator('iframe[title="First pane"]')
        .boundingBox()
      assert.ok((await cardWidth()) < paneBox.width, 'cards fit the pane')
    } finally {
      await context.close()
    }
  })
}
