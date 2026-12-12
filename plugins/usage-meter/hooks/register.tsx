import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Limit, Reading } from '../types'

// What the engine last reported, and the clock the countdowns run from.
const reading = atom({ plugin: 'usage-meter', key: 'reading' } as const, null)
const now = atom({ plugin: 'usage-meter', key: 'now' } as const, 0)

// The last plan-limit reading from any session, so a fresh session can show
// it (marked with its time) until its own first reply brings a new one.
const SAVED = 'limits'
type Saved = { at: number; limits: Limit[] }

// One run of the line: its words and how they are drawn.
export type Piece = { text: string; color?: string; dim?: boolean; bold?: boolean }

const NAMES: Record<string, [string, string]> = {
  five_hour: ['5-hour', '5h'],
  seven_day: ['Weekly', 'Wk'],
  spend_limit: ['Spend', 'Spend'],
}
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export const nameOf = (kind: string, short = false): string =>
  NAMES[kind]?.[short ? 1 : 0] ?? kind.replace(/_/g, ' ')

export const bar = (percent: number, width: number): [string, string] => {
  const full = Math.round((Math.min(100, Math.max(0, percent)) / 100) * width)
  return ['█'.repeat(full), '░'.repeat(width - full)]
}

export const tone = (percent: number): 'error' | 'warning' | 'success' =>
  percent >= 90 ? 'error' : percent >= 70 ? 'warning' : 'success'

const trim = (n: number) => n.toFixed(1).replace(/\.0$/, '')

export const thousands = (n: number): string =>
  n >= 1_000_000 ? `${trim(n / 1_000_000)}M` : n >= 1000 ? `${Math.round(n / 1000)}k` : `${n}`

export const countdown = (ms: number): string => {
  if (ms <= 0) return 'now'
  const m = Math.ceil(ms / 60000)
  const d = Math.floor(m / 1440)
  const h = Math.floor((m % 1440) / 60)
  if (d > 0) return `${d}d ${h}h`
  if (h > 0) return `${h}h ${m % 60}m`
  return `${m}m`
}

const two = (n: number) => String(n).padStart(2, '0')

// Local time: "18:40" today, "Mon 18:40" within the week, else "Mon 2 Nov 18:40".
export const clockTime = (at: number, from: number): string => {
  const t = new Date(at)
  const hm = `${two(t.getHours())}:${two(t.getMinutes())}`
  if (new Date(from).toDateString() === t.toDateString()) return hm
  if (at - from < 6 * 86_400_000) return `${DAYS[t.getDay()]} ${hm}`
  return `${DAYS[t.getDay()]} ${t.getDate()} ${MONTHS[t.getMonth()]} ${hm}`
}

export const nearest = (limits: Limit[], from: number): Limit | undefined =>
  limits
    .filter(l => l.resetsAt && Date.parse(l.resetsAt) > from)
    .sort((a, b) => Date.parse(a.resetsAt!) - Date.parse(b.resetsAt!))[0]

// The band as one line, at a level of detail: 0 is the fullest, 2 the
// tightest. The render hook takes the fullest level that fits the width.
export const line = (r: Reading, saved: Saved | null, t: number, level: 0 | 1 | 2): Piece[] => {
  const width = [6, 5, 0][level]!
  const short = level > 0
  const pieces: Piece[] = []
  const gauge = (percent: number) => {
    if (width === 0) return
    const [full, empty] = bar(percent, width)
    pieces.push({ text: full, color: tone(percent) }, { text: empty, dim: true }, { text: ' ' })
  }

  const c = r.context
  pieces.push({ text: short ? 'Ctx ' : 'Context ' })
  if (c.percent !== undefined && c.tokens !== undefined) {
    gauge(c.percent)
    pieces.push({ text: `${c.percent}%` })
    if (level === 0) pieces.push({ text: ` ${thousands(c.tokens)}/${thousands(c.window)}`, dim: true })
  } else {
    pieces.push({ text: `no reply yet (${thousands(c.window)})`, dim: true })
  }

  const limits = r.limits.length > 0 ? r.limits : (saved?.limits ?? [])
  const next = nearest(limits, t)
  for (const l of limits) {
    pieces.push({ text: ' │ ', dim: true }, { text: `${nameOf(l.kind, short)} ` })
    const resetAt = l.resetsAt ? Date.parse(l.resetsAt) : undefined
    if (saved && resetAt !== undefined && resetAt <= t) {
      pieces.push({ text: `reset ${clockTime(resetAt, t)}, no reading since`, dim: true })
      continue
    }
    gauge(l.percentUsed)
    pieces.push({ text: `${Math.round(l.percentUsed)}%` })
    if (level === 0) pieces.push({ text: ` (${Math.round(Math.max(0, 100 - l.percentUsed))}% left)`, dim: true })
    if (resetAt !== undefined) {
      const words = `${clockTime(resetAt, t)} (${countdown(resetAt - t)})`
      pieces.push({ text: ' · ', dim: true }, { text: words, bold: l === next, dim: l !== next })
    }
  }

  if (limits.length === 0) {
    pieces.push({ text: ' │ ', dim: true }, { text: 'plan limits: none reported yet', dim: true })
  } else if (saved) {
    pieces.push({ text: ` (as of ${clockTime(saved.at, t)})`, dim: true })
  }
  return pieces
}

export const lengthOf = (pieces: Piece[]) => pieces.reduce((n, p) => n + p.text.length, 0)

const refresh = async ($: EngineInterface) => {
  const u = await $.session.usage()
  const at = await $.clock.now()
  await update($, now, () => at)
  await update($, reading, () => ({ context: u.context, limits: u.rateLimits }))
  if (u.rateLimits.length > 0) await $.store.set(SAVED, { at, limits: u.rateLimits })
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const result = await next(e)
    await refresh($)
    $.clock.every(30_000, () => refresh($))
    return result
  })

  on('session.measure', async ($, e, next) => {
    const at = await $.clock.now()
    await update($, now, () => at)
    await update($, reading, () => ({ context: e.context, limits: e.rateLimits }))
    if (e.rateLimits.length > 0) await $.store.set(SAVED, { at, limits: e.rateLimits })
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const r = await read($, reading)
    if (e.props.hasSurvey || r === null) return next(e)

    const t = (await read($, now)) || (await $.clock.now())
    const saved = r.limits.length > 0 ? null : ((await $.store.get(SAVED)) as Saved | undefined) ?? null
    const pieces =
      ([0, 1, 2] as const).map(level => line(r, saved, t, level)).find(p => lengthOf(p) <= e.props.bodyColumns) ??
      line(r, saved, t, 2)
    const { Text } = $.ui.resolve(e)

    return (
      <Text mono tabular wrap="truncate">
        {pieces.map(p =>
          p.color ? (
            <Text color={p.color}>{p.text}</Text>
          ) : p.bold ? (
            <Text weight="semibold">{p.text}</Text>
          ) : p.dim ? (
            <Text dimColor>{p.text}</Text>
          ) : (
            p.text
          ),
        )}
      </Text>
    )
  })
}
