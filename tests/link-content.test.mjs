// Tests for reading a link with AI (the link typed, and Gemini's answer):
//   pnpm test:unit
// Plain Node (it runs the TypeScript directly): no emulators, no browser.

import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import {
  parseLink,
  parseLinkAnswer,
  toSourceLink,
} from '../app/lib/utils/link-content.ts'

describe('parseLink', () => {
  test('keeps web addresses and completes ones without https', () => {
    assert.equal(parseLink(' https://a.com/b?c=1 '), 'https://a.com/b?c=1')
    assert.equal(
      parseLink('example.co.id/resep'),
      'https://example.co.id/resep',
    )
  })

  test('refuses what is not a public web address', () => {
    for (const text of [
      '',
      'resep nasi goreng',
      'resep',
      'javascript:alert(1)',
      'ftp://example.com/a',
      'file:///etc/passwd',
      'http://localhost:3000',
      'http://192.168.1.1/',
      'http://[::1]/',
      'https://me:secret@example.com/',
    ])
      assert.equal(parseLink(text), undefined, text)
  })
})

describe('parseLinkAnswer', () => {
  test('splits the title from the note and drops images', () => {
    assert.deepEqual(
      parseLinkAnswer(
        'TITLE: Fried rice\n\n## Steps\n\n1. Fry\n\n![x](https://a.com/x.png)',
        'text',
      ),
      { title: 'Fried rice', text: '## Steps\n\n1. Fry' },
    )
  })

  test('accepts a fence, an introduction or a missing title', () => {
    assert.deepEqual(
      parseLinkAnswer('```markdown\nTITLE: A\nBody\n```', 'text'),
      { title: 'A', text: 'Body' },
    )
    assert.deepEqual(
      parseLinkAnswer('Here it is:\n**TITLE:** A\nBody', 'text'),
      {
        title: 'A',
        text: 'Body',
      },
    )
    assert.deepEqual(parseLinkAnswer('Body', 'text'), {
      title: '',
      text: 'Body',
    })
  })

  test('writes list items without their marks', () => {
    assert.deepEqual(
      parseLinkAnswer('TITLE: Buy\n- [ ] 2 eggs\n\n2. Rice\n* Salt', 'list'),
      { title: 'Buy', text: '2 eggs\nRice\nSalt' },
    )
  })

  test('is empty when the page had nothing', () => {
    for (const answer of ['NO_CONTENT', 'TITLE: Error\nNO_CONTENT', 'TITLE: A'])
      assert.equal(parseLinkAnswer(answer, 'text').text, '', answer)
  })
})

test('the source link is named by its site and survives brackets', () => {
  assert.equal(
    toSourceLink('https://www.a.com/b_(c)'),
    '[a.com](https://www.a.com/b_%28c%29)',
  )
})
