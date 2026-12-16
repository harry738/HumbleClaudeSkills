import { expect, test } from 'claude-code/testing'
import { dashSvg } from '../hooks/dash-art'

// The approved visualisation, as text: every label it shows must be drawn.
const facts = {
  width: 640,
  windows: [
    { name: '7D', used: 20, reset: '5d 18h' },
    { name: '5H', used: 28, reset: '2h 14m' },
  ],
  routing: true,
  subs: { O: 1, S: 1, H: 0 },
  view: { mode: 'warm', idleMin: 12, idle: '12m', tokens: 245000, model: 'claude-opus-5-5' } as any,
  model: 'claude-opus-5-5',
  last: null,
  saved: 0.42,
  assumedTokens: 20000,
}

const has = (svg: string, s: string): boolean => svg.includes(s)

test('the expanded card draws every label of the mockup', () => {
  const { source } = dashSvg({ ...facts, expanded: true } as any)
  for (const s of [
    '&gt;_ controldash v2.0', '[on]', 'smart routing · opus orchestrating · saved ~$0.42',
    'USAGE', '7D', '20%', 'resets 5d 18h', '5H', '28%', 'resets 2h 14m',
    'PROMPT CACHE', '[warm]', '48m', 'left', '245k tokens',
    'LIVE SUBAGENTS', 'running', '1 opus', '1 sonnet', '0 haiku', '#ff6b1a',
  ]) {
    expect(has(source, s)).toBe(true)
  }
})

test('the folded strip draws the mockup line: usage with reset, then the cache state', () => {
  const { source } = dashSvg({ ...facts, expanded: false } as any)
  for (const s of ['7D', '20%', '5H', '28%', 'warm 48m', 'subs 2', '[route on]']) {
    expect(has(source, s)).toBe(true)
  }
})

test('every label is at least the minimum font size, and both windows always show', () => {
  const { source } = dashSvg({ ...facts, windows: [{ name: '7D', used: 20, reset: '5d 18h' }], expanded: true } as any)
  const sizes = [...source.matchAll(/font-size="(\d+)"/g)].map(m => Number(m[1]))
  expect(Math.min(...sizes)).toBeGreaterThanOrEqual(12)
  expect(has(source, '5H')).toBe(true)
  expect(has(source, 'no data yet')).toBe(true)
})

test('the card takes the width it is given, so it fills the display', () => {
  const { w } = dashSvg({ ...facts, width: 900, expanded: true } as any)
  expect(w).toBe(900)
})

test('a cold cache is teal, says how long it has idled, and lights no heat blocks', () => {
  const view = { ...facts.view, mode: 'cold', idleMin: 200, idle: '3h 20m' }
  const { source } = dashSvg({ ...facts, view, expanded: true } as any)
  for (const s of ['[cold]', '3h 20m', 'idle', '#2dd4bf']) expect(has(source, s)).toBe(true)
  expect(has(source, '#ff6b1a')).toBe(false)
})
