import { expect, test } from 'claude-code/testing'

import { countdown, lengthOf, line, nearest } from '../hooks/register'

const NOW = Date.parse('2026-10-27T22:00:00Z')

const band = (bodyColumns: number) =>
  ({
    plugin: 'usage-meter',
    component: 'AbovePrompt',
    props: {
      hasSurvey: false,
      isWorking: false,
      maxRows: 10,
      bodyColumns,
      scroll: { offset: 0, bodyRows: 10 },
      view: {},
    },
  }) as const

const USAGE = {
  startedAt: NOW,
  context: { tokens: 76_000, window: 200_000, percent: 38 },
  rateLimits: [
    { kind: 'five_hour', percentUsed: 23.5, resetsAt: '2026-10-28T00:14:00Z' },
    { kind: 'seven_day', percentUsed: 41, resetsAt: '2026-11-02T09:00:00Z' },
  ],
}

test('countdowns and the nearest reset', () => {
  expect(countdown(2 * 3600_000 + 14 * 60_000)).toBe('2h 14m')
  expect(countdown(5 * 86_400_000 + 2 * 3600_000)).toBe('5d 2h')
  expect(countdown(-1)).toBe('now')
  expect(nearest(USAGE.rateLimits, NOW)?.kind).toBe('five_hour')
})

test('each level is shorter than the one before', () => {
  const r = { context: USAGE.context, limits: USAGE.rateLimits }
  const [a, b, c] = ([0, 1, 2] as const).map(level => lengthOf(line(r, null, NOW, level)))
  expect(a! > b! && b! > c!).toBe(true)
})

test('the band is one line that fits its width, on every surface', async ($, on) => {
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({ value: USAGE }))
  on('clock.now', () => ({ value: NOW }))
  on('store.set', () => ({ value: undefined }))
  on('store.get', () => ({ value: undefined }))
  on('clock.every', () => ({ value: undefined }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  for (const surface of ['terminal', 'desktop'] as const) {
    const wide = await $.ui.mount({ ...band(140), surface })
    const full = (await wide.find({ type: 'Text', text: /Context/ }))?.text ?? ''
    expect(full).toMatch(/38% 76k\/200k │ 5-hour .*24% \(77% left\) · Wed 00:14 \(2h 14m\) │ Weekly .*41% \(59% left\)/)
    expect(full.length <= 140).toBe(true)
    await wide.unmount()

    const narrow = await $.ui.mount({ ...band(70), surface })
    const tight = (await narrow.find({ type: 'Text', text: /Ctx/ }))?.text ?? ''
    expect(tight).toMatch(/Ctx 38% │ 5h 24% · .*\(2h 14m\) │ Wk 41%/)
    await narrow.unmount()
  }
})
