// The ControlDash card as one SVG: header, usage, prompt cache, live subagents, footer.
// Pure: takes plain facts, returns markup. Drawn at most MAX_W wide so the host shows it
// at native size (no shrink); every label is at least 12px. Folded: one strip.
import { BG, MUTED, TEXT, TTL_MIN, costOf, mineModel, svgDoc, usd } from './cache-art'
import type { CacheView, Mode } from './cache-art'
import { MODELS } from './cache-art'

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

export const MAX_W = 760
export const MIN_FONT = 12
const VERSION = '1.0.5'
const PANEL = '#161a23'
const LINE = '#263041'
const EMPTY = '#2a3140'
const GREEN = '#22C55E'
const AMBER = '#F59E0B'
const RED = '#EF4444'
const PURPLE = '#a855f7'
const ORANGE = '#f97316'
const TEAL = '#2dd4bf'
const SLATE = '#64748B'
// The mockup's WARM is green; COLD stays blue.
const HUE: Record<Mode, string> = { warm: GREEN, cold: '#6aaabd' }
const CHAR = 8 // 13px monospace: about 8px a character

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const tone = (pct: number): string => (pct >= 80 ? RED : pct >= 50 ? AMBER : GREEN)

const rect = (x: number, y: number, w: number, h: number, rx: number, fill: string, stroke = ''): string =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"${stroke ? ` stroke="${stroke}"` : ''}/>`

const text = (x: number, y: number, s: string, size: number, fill: string, weight = 500, anchor = 'start'): string =>
  `<text x="${x}" y="${y}" font-size="${Math.max(MIN_FONT, size)}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${esc(s)}</text>`

const modelName = (model: string | null): string => {
  const id = MODELS.find(m => (model ?? '').toLowerCase().includes(m.id))
  return id ? id.NAME : 'Model'
}

// The two windows the card always shows, 7D then 5H; a window that has not reported yet says so.
const rowsFor = (list: DashWindow[]): DashWindow[] => {
  const byName = (n: string): DashWindow => list.find(w => w.name === n) ?? { name: n, used: NaN, reset: '' }
  return [byName('7D'), byName('5H')]
}

export const dashSvg = (f: DashFacts): { source: string; w: number; h: number; alt: string } => {
  const W = Math.max(640, Math.min(MAX_W, f.width))
  const H = f.expanded ? 340 : 56
  let body = rect(1, 1, W - 2, H - 2, 12, BG, LINE)

  if (f.expanded) {
    // header: logo, title, route state, active badge
    body += rect(16, 14, 40, 40, 8, PANEL, LINE)
    body += text(36, 40, '>_', 14, TEXT, 700, 'middle')
    body += text(68, 34, 'ControlDash', 20, TEXT, 700)
    body += text(68, 54, `v${VERSION} · HumbleClaudeSkills`, 12, MUTED)
    body += rect(W - 16 - 380, 24, 150, 30, 15, PANEL, LINE)
    body += rect(W - 16 - 370, 33, 12, 12, 6, f.routing ? GREEN : SLATE)
    body += text(W - 16 - 352, 44, f.routing ? 'ROUTE: ON' : 'ROUTE: OFF', 13, TEXT, 700)
    const badge = f.model ? `ACTIVE • ${modelName(f.model)} ORCHESTRATOR` : 'ACTIVE'
    body += rect(W - 16 - 220, 24, 220, 30, 15, PANEL, LINE)
    body += text(W - 16 - 110, 44, badge, 12, MUTED, 700, "middle")
    body += `<line x1="0" y1="78" x2="${W}" y2="78" stroke="${LINE}"/>`

    const colW = Math.floor((W - 32) / 3)
    const x1 = 16, x2 = 16 + colW, x3 = 16 + 2 * colW
    body += `<line x1="${x2 - 8}" y1="90" x2="${x2 - 8}" y2="296" stroke="${LINE}"/>`
    body += `<line x1="${x3 - 8}" y1="90" x2="${x3 - 8}" y2="296" stroke="${LINE}"/>`

    // usage: 7D and 5H, each with its name, percent, ten squares and reset time
    body += text(x1, 106, 'USAGE', 13, MUTED, 700)
    rowsFor(f.windows).forEach((w, i) => {
      const y0 = 140 + i * 84
      if (i > 0) body += `<line x1="${x1}" y1="${y0 - 26}" x2="${x2 - 24}" y2="${y0 - 26}" stroke="${LINE}"/>`
      const known = !Number.isNaN(w.used)
      const n = known ? Math.max(0, Math.min(10, Math.round(w.used / 10))) : 0
      body += text(x1, y0, w.name, 15, MUTED, 700)
      body += text(x1 + 42, y0, known ? `${Math.round(w.used * 10) / 10}%` : 'no data yet', known ? 24 : 14, TEXT, 700)
      for (let k = 0; k < 10; k++) {
        body += rect(x1 + k * 20, y0 + 12, 15, 22, 2, k < n ? tone((k + 1) * 10) : EMPTY)
      }
      body += text(x1, y0 + 56, known && w.reset ? `resets in ${w.reset}` : 'waiting for usage', 13, MUTED)
    })

    // cache: state pill, time left, tokens, and the next message's cost
    body += text(x2, 106, 'PROMPT CACHE', 13, MUTED, 700)
    if (f.view) {
      const mode = f.view.mode
      const hue = HUE[mode]
      body += rect(x2, 118, 90, 30, 15, PANEL, hue)
      body += text(x2 + 45, 138, mode === 'warm' ? 'WARM' : 'COLD', 13, hue, 700, 'middle')
      const left = Math.max(0, TTL_MIN - f.view.idleMin)
      body += text(x2, 200, mode === 'warm' ? `${left}m left` : `${f.view.idle} idle`, 34, hue, 700)
      const mine = mineModel(f.view)
      const cost = mine ? usd(costOf(mine, mode, f.view.tokens)) : 'n/a'
      body += text(x2, 230, `${Math.round(f.view.tokens / 1000)}k tokens`, 14, MUTED)
      body += text(x2, 252, `next ~${cost} ${mode === 'warm' ? 'cached' : 're-caches'}`, 14, MUTED)
    } else {
      body += text(x2, 140, 'waiting for the first reply', 14, MUTED)
    }

    // subagents: count and pulse, model pills, triage
    const total = f.subs.O + f.subs.S + f.subs.H
    body += text(x3, 106, 'LIVE SUBAGENTS', 13, MUTED, 700)
    body += text(x3, 150, `SUBS ${total}`, 34, TEXT, 700)
    const px0 = x3 + colW - 60, py0 = 136
    body += `<path d="M${px0 - 40} ${py0}h8l4 -10l7 20l4 -10h8" fill="none" stroke="${MUTED}" stroke-width="2" stroke-linejoin="round"/>`
    let px = x3
    const pills: Array<[string, number, string]> = [['OPUS', f.subs.O, PURPLE], ['SONNET', f.subs.S, ORANGE], ['HAIKU', f.subs.H, TEAL]]
    for (const [name, count, color] of pills) {
      if (count === 0) continue
      const label = `${count} ${name}`
      const pw = 20 + label.length * 8
      body += rect(px, 168, pw, 28, 14, PANEL, color)
      body += text(px + pw / 2, 187, label, 13, color, 700, 'middle')
      px += pw + 8
    }
    body += text(x3, 230, `Triage: ${f.subs.O} High • ${f.subs.S} Mid • ${f.subs.H} Low`, 13, MUTED)

    // footer: one line
    body += `<line x1="0" y1="304" x2="${W}" y2="304" stroke="${LINE}"/>`
    body += `<circle cx="26" cy="324" r="5" fill="${f.routing ? ORANGE : SLATE}"/>`
    const orch = f.model ? modelName(f.model) : 'Model'
    const orchName = `${orch.charAt(0)}${orch.slice(1).toLowerCase()}`
    const saving = f.routing
      ? ` • est. ${f.saved >= 0 ? 'saving' : 'extra cost'} ${usd(Math.abs(f.saved))} vs Sonnet (${Math.round(f.assumedTokens / 1000)}k tokens each)`
      : ''
    body += text(40, 329, `Orchestrator: ${orchName} (Lock) • Smart Routing: ${f.routing ? 'ON' : 'OFF'}${saving}`, 13, MUTED)
  } else {
    // folded: one strip, usage left per window (with its reset), then the cache state
    const cy = 28
    body += text(16, cy + 5, 'USAGE', 13, MUTED, 700)
    let x0 = 92
    for (const w of rowsFor(f.windows)) {
      const known = !Number.isNaN(w.used)
      const left = known ? Math.max(0, 100 - w.used) : 0
      const n = Math.round(left / 10)
      const color = !known ? SLATE : left >= 50 ? GREEN : left >= 20 ? AMBER : RED
      const label = known ? `${Math.round(left)}% left${w.reset ? ` · ${w.reset}` : ''}` : 'no data yet'
      body += text(x0, cy + 5, w.name, 13, MUTED, 700)
      for (let k = 0; k < 10; k++) {
        body += `<circle cx="${x0 + 26 + k * 9}" cy="${cy}" r="3.5" fill="${k < n ? color : EMPTY}"/>`
      }
      body += text(x0 + 124, cy + 5, label, 13, TEXT, 700)
      x0 += 124 + label.length * CHAR + 18
    }
    // the cache follows the last window, so nothing overlaps
    if (f.view) {
      const warm = f.view.mode === 'warm'
      const hue = HUE[f.view.mode]
      body += `<circle cx="${x0 + 6}" cy="${cy}" r="5" fill="${hue}"/>`
      body += text(x0 + 18, cy + 5, warm ? 'WARM' : 'COLD', 13, hue, 700)
      if (warm) body += text(x0 + 76, cy + 5, `${Math.max(0, TTL_MIN - f.view.idleMin)}m left`, 13, MUTED)
    }
  }

  return { source: svgDoc(W, H, body, true), w: W, h: H, alt: 'ControlDash' }
}
