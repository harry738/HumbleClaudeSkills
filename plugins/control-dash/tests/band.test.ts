import { expect, mock, test } from 'claude-code/testing'

const WINDOWS = [
  { kind: 'five_hour', percentUsed: 58, resetsAt: '2099-01-01T00:00:00Z' },
  { kind: 'seven_day', percentUsed: 12.5 },
]

const PROPS = {
  hasSurvey: false,
  isCollapsed: false,
  isWorking: false,
  maxRows: 4,
  bodyColumns: 100,
  scroll: { offset: 0, bodyRows: 4 },
  view: {},
} as const

test('the band shows percent USED for each window, on terminal and desktop', async ($, on) => {
  mock.store(on)
  mock.clock(on, { now: Date.parse('2098-12-31T22:00:00Z') })
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'route' } }))
  on('session.model', () => ({ value: 'claude-opus-4-6' }))
  on('session.usage', () => ({
    value: { startedAt: 0, context: { window: 200000 }, rateLimits: WINDOWS },
  }))
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  // Terminal: one text row with the numbers. Desktop and VS Code: the card, an SVG whose source holds them.
  const terminal = await $.ui.mount({ plugin: 'control-dash', surface: 'terminal', component: 'AbovePrompt', props: PROPS })
  expect(await terminal.find({ text: /58% used/ })).toBeDefined()
  expect(await terminal.find({ text: /SUBS 0/ })).toBeDefined()
  await terminal.unmount()

  const desktop = await $.ui.mount({ plugin: 'control-dash', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  const card = JSON.stringify(await desktop.find({ type: 'Svg' }))
  expect(card.includes('58%')).toBe(true)
  expect(card.includes('12.5%')).toBe(true)
  expect(card.includes('running')).toBe(true)
  // no fixed width or height: the host scales the card to the full slot
  expect(card.includes('"width":')).toBe(false)
  expect(card.includes('"height":')).toBe(false)
  await desktop.unmount()
})
