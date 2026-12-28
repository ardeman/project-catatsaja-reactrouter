// Tests for reading Gemini's analysis of a note:
//   pnpm test:unit
// Plain Node (it runs the TypeScript directly): no emulators, no browser.

import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { parseAnalysis } from '../app/lib/utils/note-analysis.ts'

describe('parseAnalysis', () => {
  test('keeps only what follows the last mark', () => {
    assert.equal(
      parseAnalysis(
        "I'll calculate.\nANALYSIS:\ndraft\nLet me check.\nANALYSIS:\n**Analysis**\n\n- x = 4",
      ),
      '**Analysis**\n\n- x = 4',
    )
    assert.equal(parseAnalysis('**ANALYSIS:** x = 4'), 'x = 4')
  })

  test('is empty without the mark or an answer', () => {
    assert.equal(parseAnalysis('Let me calculate.'), '')
    assert.equal(parseAnalysis('ANALYSIS:\n'), '')
  })

  test('drops a fence around the answer, not one inside it', () => {
    assert.equal(parseAnalysis('```\nANALYSIS:\nx = 4\n```'), 'x = 4')
    assert.equal(parseAnalysis('ANALYSIS:\n```js\nf()\n```'), '```js\nf()\n```')
  })
})
