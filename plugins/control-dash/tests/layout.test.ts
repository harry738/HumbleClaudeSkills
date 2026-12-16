import { expect, mock, test } from 'claude-code/testing'
import { VERSION, dashSvg } from '../hooks/dash-art'
import manifest from '../.claude-plugin/plugin.json'

// Regression tests for layout bugs that have come back before:
//   0.3.1  the footer was drawn over the header when the card was folded
//   1.0.9  the card was too large (a fixed size)
//   2.0.1  empty space on the right (the card did not take the full width)
//   2.0.2  the header showed a hard-coded version, not the one in plugin.json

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

const rootSize = (svg: string): { w: number; h: number; vb: number[] } => {
  const m = svg.match(/<svg[^>]*width="(\d+)"[^>]*height="(\d+)"[^>]*viewBox="([^"]+)"/)
  if (!m) throw new Error('no root svg size')
  return { w: Number(m[1]), h: Number(m[2]), vb: m[3].split(/\s+/).map(Number) }
}

const ys = (svg: string): number[] => [...svg.matchAll(/\sy[12]?="(-?[\d.]+)"/g)].map(m => Number(m[1]))

// ---------- folded card: header strip only ----------

test('the folded card is one short strip with no footer and no panels', () => {
  const { source, h } = dashSvg({ ...facts, expanded: false } as any)
  const open = dashSvg({ ...facts, expanded: true } as any)
  expect(h).toBeLessThan(open.h)
  expect(h).toBeLessThanOrEqual(48)
  expect(rootSize(source).h).toBe(h)
  // nothing from the footer or the three panels
  for (const s of ['controldash v', 'smart routing', 'orchestrating', 'USAGE', 'PROMPT CACHE', 'LIVE SUBAGENTS', '<line']) {
    expect(source.includes(s)).toBe(false)
  }
})

test('every element of the folded strip sits inside the strip', () => {
  for (const routing of [true, false]) {
    const { source, h } = dashSvg({ ...facts, routing, expanded: false } as any)
    for (const y of ys(source)) {
      expect(y).toBeGreaterThanOrEqual(0)
      expect(y).toBeLessThanOrEqual(h)
    }
  }
})

test('every element of the expanded card sits inside the card, footer below the panels', () => {
  const { source, h } = dashSvg({ ...facts, expanded: true } as any)
  for (const y of ys(source)) expect(y).toBeLessThanOrEqual(h)
  const footer = source.match(/<line x1="1" y1="(\d+)"/)
  expect(footer).not.toBeNull()
  const panels = [...source.matchAll(/<rect x="\d+" y="(\d+)" width="\d+" height="(\d+)" rx="4" fill="none"/g)]
  expect(panels.length).toBe(3)
  for (const p of panels) expect(Number(p[1]) + Number(p[2])).toBeLessThan(Number(footer![1]))
})

// ---------- width: scales to the container ----------

test('the card is drawn at the width it is given, folded or open, and never below 640', () => {
  for (const expanded of [true, false]) {
    for (const width of [640, 1000, 1600]) {
      const { source, w } = dashSvg({ ...facts, width, expanded } as any)
      const root = rootSize(source)
      expect(w).toBe(width)
      expect(root.w).toBe(width)
      expect(root.vb).toEqual([0, 0, width, root.h])
    }
    expect(dashSvg({ ...facts, width: 300, expanded } as any).w).toBe(640)
  }
})

test('the three panels share the full width, with no gap on the right', () => {
  for (const width of [640, 1200]) {
    const { source } = dashSvg({ ...facts, width, expanded: true } as any)
    const panels = [...source.matchAll(/<rect x="(\d+)" y="\d+" width="(\d+)" height="\d+" rx="4" fill="none"/g)]
    const right = Math.max(...panels.map(p => Number(p[1]) + Number(p[2])))
    expect(width - right).toBeLessThanOrEqual(12)
  }
})

test('the Svg the band hands the host has no fixed width or height, and gets wider with the band', async ($, on) => {
  mock.store(on)
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'route' } }))
  on('session.model', () => ({ value: 'claude-opus-5-5' }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200000 }, rateLimits: [] } }))
  await $.session.start({ surface: 'desktop', isInteractive: true, cwd: '/work' })
  const base = { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 4, scroll: { offset: 0, bodyRows: 4 }, view: {} }

  const drawnWidth = async (bodyColumns: number): Promise<number> => {
    const ui = await $.ui.mount({ plugin: 'control-dash', surface: 'desktop', component: 'AbovePrompt', props: { ...base, bodyColumns } })
    const card = JSON.stringify(await ui.find({ type: 'Svg' }))
    await ui.unmount()
    // the host scales the Svg to the slot only when it is given no size of its own
    expect(card.includes('"width":')).toBe(false)
    expect(card.includes('"height":')).toBe(false)
    const m = card.match(/viewBox=\\"0 0 (\d+) /)
    expect(m).not.toBeNull()
    return Number(m![1])
  }
  expect(await drawnWidth(200)).toBeGreaterThan(await drawnWidth(100))
})

// ---------- version: from plugin.json ----------

test('the header version is the one in plugin.json', () => {
  const { source } = dashSvg({ ...facts, expanded: true } as any)
  expect(VERSION).toBe(manifest.version)
  expect(source.includes(`&gt;_ controldash v${manifest.version}<`)).toBe(true)
})
