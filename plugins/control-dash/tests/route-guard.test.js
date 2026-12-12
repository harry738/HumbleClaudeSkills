// Run: node --test tests/
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { classify } = require('../hooks/shared.js')

test('grep and search work routes to haiku', () => {
  assert.equal(classify('find which file defines the logger'), 'haiku')
})

test('security and audit work routes to opus', () => {
  assert.equal(classify('audit the auth flow for a security hole'), 'opus')
})

test('ordinary feature work routes to sonnet', () => {
  assert.equal(classify('implement the endpoint and add unit tests'), 'sonnet')
})

test('a very long prompt is at least sonnet', () => {
  assert.equal(classify('format ' + 'x'.repeat(5000)), 'sonnet')
})
