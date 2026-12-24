// Tests for error reports: what someone wrote must never be in one.
//   pnpm test:unit
// Plain Node (it runs the TypeScript directly): no emulators, no browser.

import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import {
  toBrowser,
  toErrorReport,
  toPagePattern,
} from '../app/lib/utils/error-report.ts'
import { toLogEntry } from '../functions/src/client-error.ts'

const origin = 'https://catatsaja.ardeman.com'
const chrome =
  'Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36'
const context = {
  source: 'page',
  pathname: '/notes/s3cretId',
  origin,
  userAgent: chrome,
  build: '395a270f',
}
const withStack = (error, ...lines) => {
  error.stack = lines.join('\n')
  return error
}

describe('error reports', () => {
  test('keep where it happened, never the message or the item’s id', () => {
    const error = withStack(
      new SyntaxError('Unexpected token in "my diary"'),
      'SyntaxError: Unexpected token in "my diary"',
      `my diary ${origin}/assets/diary.js:1:2 and more`,
      `    at parse (${origin}/assets/notes-Ab_1.js:1:234)`,
      `render@${origin}/assets/index-C-d.js:5:6`,
      `    at x (${origin}/notes/s3cretId:1:1)`,
      '    at y (chrome-extension://abc/assets/x.js:1:1)',
    )
    const report = toErrorReport(error, context)
    assert.deepEqual(report, {
      source: 'page',
      name: 'SyntaxError',
      frames: ['assets/notes-Ab_1.js:1:234', 'assets/index-C-d.js:5:6'],
      page: '/notes/:id',
      browser: 'Chrome 141, Android',
      build: '395a270f',
    })
    const logged = JSON.stringify(toLogEntry(report))
    assert.doesNotMatch(logged, /diary|s3cretId/)
    assert.match(logged, /SyntaxError: no code on \/notes\/:id/)
  })

  test('keep a code, and turn known messages into one', () => {
    const codeOf = (error) => toErrorReport(error, context)?.code
    assert.equal(
      codeOf(Object.assign(new Error('x'), { code: 'permission-denied' })),
      'permission-denied',
    )
    assert.equal(
      codeOf(Object.assign(new Error('x'), { code: 'My secret note' })),
      undefined,
    )
    assert.equal(
      codeOf(new Error('Minified React error #185; visit https://react.dev')),
      'react/185',
    )
    assert.equal(
      codeOf(new TypeError('Failed to fetch dynamically imported module: x')),
      'app/file-not-loaded',
    )
  })

  test('a thrown text or object gives nothing away', () => {
    for (const thrown of ['my diary', { note: 'my diary' }, undefined])
      assert.doesNotMatch(
        JSON.stringify(toErrorReport(thrown, context)),
        /diary/,
      )
  })

  test('skip expected failures and errors outside the app', () => {
    for (const code of ['unavailable', 'analytics/config-fetch-failed'])
      assert.equal(
        toErrorReport(Object.assign(new Error('x'), { code }), context),
        undefined,
      )
    const extension = withStack(
      new Error('x'),
      '    at y (chrome-extension://abc/x.js:1:1)',
    )
    assert.equal(
      toErrorReport(extension, { ...context, source: 'background' }),
      undefined,
    )
  })

  test('hide everything in an address that isn’t the app’s own', () => {
    assert.equal(toPagePattern('/'), '/')
    assert.equal(toPagePattern('/settings/account/'), '/settings/account')
    assert.equal(toPagePattern('/budi@example.com/x'), '/:id/:id')
  })

  test('name the browser and system only', () => {
    assert.equal(
      toBrowser(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1',
      ),
      'Safari 26, iOS',
    )
    assert.equal(toBrowser('curl'), 'Other, Other')
  })

  test('the server accepts what the app sends and refuses free text', () => {
    const report = toErrorReport(new Error('x'), context)
    assert.ok(toLogEntry(report))
    for (const pathname of ['/', '/notes', '/settings/account', '/a/b/c/d/e'])
      assert.ok(
        toLogEntry(toErrorReport(new Error('x'), { ...context, pathname })),
      )
    assert.ok(
      toLogEntry(toErrorReport(new Error('x'), { ...context, userAgent: '' })),
    )
    for (const change of [
      { name: 'my diary' },
      { code: 'My diary' },
      { page: '/notes/s3cretId' },
      { page: '//' },
      { frames: ['my diary'] },
      { frames: 'my diary' },
      { browser: 'my diary' },
      { build: 'my diary' },
      { source: 'my diary' },
    ])
      assert.equal(toLogEntry({ ...report, ...change }), undefined)
    assert.equal(toLogEntry(undefined), undefined)
  })
})
