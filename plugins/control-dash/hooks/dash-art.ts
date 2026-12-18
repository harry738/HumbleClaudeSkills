// The ControlDash card as one SVG, terminal style: usage, prompt cache, live subagents, footer.
// Pure: takes plain facts, returns markup. Drawn at the width the host gives it;
// every label is at least 12px. Folded: one strip.
import { BG, HUE, MODELS, TTL_MIN, costOf, mineModel, svgDoc, tok, usd } from './cache-art'
import type { CacheView } from './cache-art'
import manifest from '../.claude-plugin/plugin.json'

export type DashWindow = { name: string; used: number; reset: string }
export type DashFacts = {
  width: number
  windows: DashWindow[]
  routing: boolean
  subs: { O: number; S: number; H: number }
  view: CacheView | null
  model: string | null
  expanded: boolean
  last: { tier: string; reason: string } | null
  saved: number
  assumedTokens: number
}

export const MIN_FONT = 12
// The header shows the version plugin.json declares, so a release never shows a stale number.
export const VERSION: string = manifest.version
const LINE = '#2c4a31'
const EMPTY = '#1d2b1d'
const TEXT = '#d7e4d7'
const MUTED = '#93a593'
const GREEN = '#4ade80'
const AMBER = '#fbbf24'
const RED = '#f87171'
const YELLOW = '#f5a623'
const PURPLE = '#c084fc'
const ORANGE = '#fb923c'
const TEAL = '#2dd4bf'
const CH = 0.6 // monospace advance, in em

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const tone = (pct: number): string => (pct >= 80 ? RED : pct >= 50 ? AMBER : GREEN)

const rect = (x: number, y: number, w: number, h: number, rx: number, fill: string, stroke = ''): string =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"${stroke ? ` stroke="${stroke}"` : ''}/>`

const text = (x: number, y: number, s: string, size: number, fill: string, weight = 500, anchor = 'start'): string =>
  `<text x="${x}" y="${y}" font-size="${Math.max(MIN_FONT, size)}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${esc(s)}</text>`

const mix = (a: string, b: string, t: number): string =>
  '#' + [1, 3, 5].map(i => Math.round(parseInt(a.substr(i, 2), 16) * (1 - t) + parseInt(b.substr(i, 2), 16) * t).toString(16).padStart(2, '0')).join('')
/** Cold to hot across 0..1: teal, yellow, orange. */
const heat = (t: number): string => (t < 0.5 ? mix(HUE.cold, YELLOW, t * 2) : mix(YELLOW, HUE.warm, t * 2 - 1))

/** A block gauge: `share` of its segments lit. */
const gauge = (x: number, y: number, w: number, h: number, share: number, color: (t: number) => string, seg = 9): string => {
  const n = Math.max(1, Math.floor((w + 3) / (seg + 3)))
  const lit = Math.round(Math.max(0, Math.min(1, share)) * n)
  let g = ''
  for (let k = 0; k < n; k++) g += rect(x + k * (seg + 3), y, seg, h, 0, k < lit ? color(n > 1 ? k / (n - 1) : 1) : EMPTY)
  return g
}

const px = (x: number, y: number, fill: string, d: string): string =>
  `<path transform="translate(${x} ${y}) scale(3)" shape-rendering="crispEdges" fill="${fill}" d="${d}"/>`
const flame = (x: number, y: number): string =>
  px(x, y, HUE.warm, 'M4 0h1v1h-1zM4 1h2v1h-2zM3 2h3v1h-3zM2 3h4v1h-4zM7 3h1v2h-1zM1 4h5v1h-5zM1 5h7v1h-7zM0 6h9v4h-9zM1 10h7v1h-7z') +
  px(x, y, YELLOW, 'M4 6h1v1h-1zM3 7h3v1h-3zM2 8h5v2h-5zM3 10h3v1h-3z')
const ice = (x: number, y: number): string =>
  px(x, y, HUE.cold, 'M4 1h1v9h-1zM0 5h9v1h-9zM1 2h1v1h-1zM2 3h1v1h-1zM3 4h1v1h-1zM5 6h1v1h-1zM6 7h1v1h-1zM7 8h1v1h-1zM7 2h1v1h-1zM6 3h1v1h-1zM5 4h1v1h-1zM3 6h1v1h-1zM2 7h1v1h-1zM1 8h1v1h-1z')

const modelName = (model: string | null): string => {
  const m = MODELS.find(m => (model ?? '').toLowerCase().includes(m.id))
  return m ? m.id : 'model'
}

// The two windows the card always shows, 7D then 5H; a window that has not reported yet says so.
const rowsFor = (list: DashWindow[]): DashWindow[] => {
  const byName = (n: string): DashWindow => list.find(w => w.name === n) ?? { name: n, used: NaN, reset: '' }
  return [byName('7D'), byName('5H')]
}
const pct = (w: DashWindow): string => (Number.isNaN(w.used) ? '--' : `${Math.round(w.used * 10) / 10}%`)

export const dashSvg = (f: DashFacts): { source: string; w: number; h: number; alt: string } => {
  const W = Math.max(640, f.width)
  const H = f.expanded ? 216 : 48
  let body = rect(1, 1, W - 2, H - 2, 6, BG, LINE)
  const total = f.subs.O + f.subs.S + f.subs.H
  const v = f.view
  const warm = v?.mode === 'warm'
  const left = v ? Math.max(0, TTL_MIN - v.idleMin) : 0

  if (f.expanded) {
    const colW = Math.floor((W - 40) / 3)
    const inner = colW - 28
    const xs = [10, 20 + colW, 30 + 2 * colW]
    for (const x of xs) body += rect(x, 10, colW, 162, 4, 'none', LINE)
    const [a, b, c] = xs.map(x => x + 14) as [number, number, number]

    body += text(a, 36, 'USAGE', 12, MUTED)
    rowsFor(f.windows).forEach((w, i) => {
      const y = 74 + i * 58
      const known = !Number.isNaN(w.used)
      body += text(a, y, w.name, 12, MUTED)
      body += text(a + 22, y, pct(w), 17, known ? tone(w.used) : MUTED, 700)
      const note = !known ? 'no data yet' : w.reset ? `resets ${w.reset}` : ''
      if (note) body += text(a + inner, y, note, 12, MUTED, 500, 'end')
      body += gauge(a, y + 8, inner, 16, known ? w.used / 100 : 0, () => tone(known ? w.used : 0))
    })

    body += text(b, 36, 'PROMPT CACHE', 12, MUTED)
    if (v) {
      const hue = HUE[v.mode]
      body += text(b + inner, 36, `[${v.mode}]`, 13, hue, 700, 'end')
      body += (warm ? flame : ice)(b, 58)
      const big = warm ? `${left}m` : v.idle
      const size = big.length > 4 ? 26 : 38
      body += text(b + 39, 90, big, size, hue, 700)
      body += text(b + 45 + big.length * size * CH, 90, warm ? 'left' : 'idle', 12, MUTED)
      body += gauge(b, 108, inner, 16, warm ? left / TTL_MIN : 0, heat)
      const mine = mineModel(v)
      body += text(b, 152, `${tok(v.tokens)} tokens`, 12, MUTED)
      if (mine) body += text(b + inner, 152, `next ~${usd(costOf(mine, v.mode, v.tokens))}`, 12, MUTED, 500, 'end')
    } else {
      body += text(b, 90, 'waiting for reply', 12, MUTED)
    }

    body += text(c, 36, 'LIVE SUBAGENTS', 12, MUTED)
    body += text(c, 90, String(total), 38, TEXT, 700)
    body += text(c + 6 + String(total).length * 38 * CH, 90, 'running', 12, MUTED)
    const tiers: Array<[string, number, string]> = [['opus', f.subs.O, PURPLE], ['sonnet', f.subs.S, ORANGE], ['haiku', f.subs.H, TEAL]]
    const live = tiers.filter(t => t[1] > 0)
    if (live.length === 0) body += rect(c, 108, inner, 16, 0, EMPTY)
    let x = c
    for (const [, n, color] of live) {
      const w = ((inner - 3 * (live.length - 1)) * n) / total
      body += rect(Math.round(x), 108, Math.round(w), 16, 0, color)
      x += w + 3
    }
    tiers.forEach(([name, n, color], i) => {
      const anchor = ['start', 'middle', 'end'][i]
      body += text(c + (inner * i) / 2, 152, `${n} ${name}`, 12, color, 500, anchor)
    })

    body += `<line x1="1" y1="182" x2="${W - 1}" y2="182" stroke="${LINE}"/>`
    const tag = f.routing ? '[on]' : '[off]'
    body += text(16, 204, tag, 12, f.routing ? GREEN : MUTED, 700)
    const saving = f.routing ? ` · ${f.saved >= 0 ? 'saved' : 'cost'} ~${usd(Math.abs(f.saved))}` : ''
    body += text(16 + (tag.length + 1) * 12 * CH, 204, `smart routing · ${modelName(f.model)} orchestrating${saving}`, 12, MUTED)
    body += text(W - 16, 204, `>_ controldash v${VERSION}`, 12, GREEN, 700, 'end')
  } else {
    const y = 29
    body += text(16, y, '>_', 13, GREEN, 700)
    let x = 46
    for (const w of rowsFor(f.windows)) {
      const known = !Number.isNaN(w.used)
      body += text(x, y, w.name, 13, MUTED)
      body += gauge(x + 23, 17, 60, 14, known ? w.used / 100 : 0, () => tone(known ? w.used : 0), 6)
      body += text(x + 89, y, pct(w), 13, known ? tone(w.used) : MUTED, 700)
      x += 89 + pct(w).length * 13 * CH + 16
    }
    body += text(x, y, 'cache', 13, MUTED)
    const state = !v ? '--' : warm ? `warm ${left}m` : `cold ${v.idle}`
    body += text(x + 6 * 13 * CH, y, state, 13, v ? HUE[v.mode] : MUTED, 700)
    x += (6 + state.length) * 13 * CH + 16
    body += text(x, y, `subs ${total}`, 13, TEXT, 700)
    x += (5 + String(total).length) * 13 * CH + 16
    const route = f.routing ? '[route on]' : '[route off]'
    if (x + route.length * 13 * CH <= W - 12) body += text(W - 16, y, route, 13, f.routing ? GREEN : MUTED, 500, 'end')
  }

  return { source: svgDoc(W, H, body, true), w: W, h: H, alt: 'ControlDash' }
}
