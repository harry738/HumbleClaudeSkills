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
    'ControlDash', 'v1.0.5 · HumbleClaudeSkills', 'ROUTE: ON', 'ACTIVE • OPUS ORCHESTRATOR',
    'USAGE', '7D', '20%', 'resets in 5d 18h', '5H', '28%', 'resets in 2h 14m',
    'PROMPT CACHE', 'WARM', '48m left', '245k tokens', 'next ~', 'cached',
    'LIVE SUBAGENTS', 'SUBS 2', '1 OPUS', '1 SONNET', 'Triage: 1 High • 1 Mid • 0 Low',
    'Orchestrator: Opus (Lock)', 'Smart Routing: ON', 'est. saving $0.42 vs Sonnet (20k tokens each)',
  ]) {
    expect(has(source, s)).toBe(true)
  }
})

test('the folded strip draws the mockup line: usage with reset, then the cache state', () => {
  const { source } = dashSvg({ ...facts, expanded: false } as any)
  for (const s of ['USAGE', '7D', '80% left · 5d 18h', '5H', '72% left · 2h 14m', 'WARM', '48m left']) {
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

test('the card is never drawn wider than the cap, so the host does not shrink it', () => {
  const { w } = dashSvg({ ...facts, width: 1260, expanded: true } as any)
  expect(w).toBeLessThanOrEqual(760)
})
