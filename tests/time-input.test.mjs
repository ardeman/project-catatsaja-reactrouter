import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  formatTimeInput,
  maskTimeInput,
  parseTimeInput,
} from '../app/lib/utils/time-input.ts'

test('typed digits become a 24-hour time', () => {
  assert.equal(maskTimeInput('1'), '1')
  assert.equal(maskTimeInput('18'), '18')
  assert.equal(maskTimeInput('183'), '18:3')
  assert.equal(maskTimeInput('1830'), '18:30')
  assert.equal(maskTimeInput('18:30'), '18:30')
  assert.equal(parseTimeInput('18:30'), '18:30')
  assert.equal(parseTimeInput('1830'), '18:30')
  assert.equal(formatTimeInput('18:30'), '18:30')
})

test('a single-digit hour is kept when the first two digits cannot be an hour', () => {
  assert.equal(maskTimeInput('905'), '9:05')
  assert.equal(maskTimeInput('9:05'), '9:05')
  assert.equal(parseTimeInput('9:05'), '09:05')
  assert.equal(parseTimeInput('930'), '09:30')
})

test('impossible or unfinished times are refused', () => {
  assert.equal(parseTimeInput(''), '')
  assert.equal(parseTimeInput('18'), undefined)
  assert.equal(parseTimeInput('18:3'), undefined)
  assert.equal(parseTimeInput('24:00'), undefined)
  assert.equal(parseTimeInput('18:60'), undefined)
  assert.equal(formatTimeInput('9:05'), '')
})
