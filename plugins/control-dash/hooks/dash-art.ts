// The ControlDash card as one SVG: header, usage, prompt cache, live subagents, footer.
// Pure: takes plain facts, returns markup. Desktop, VS Code and mobile draw it;
// the terminal gets the text row instead. Folded, it is one strip: usage and cache.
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

const VERSION = '1.0.4'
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
// Folded text is 12px monospace: about 7.2px a character.
const CHAR = 7.2

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const tone = (pct: number): string => (pct >= 80 ? RED : pct >= 50 ? AMBER : GREEN)

const rect = (x: number, y: number, w: number, h: number, rx: number, fill: string, stroke = ''): string =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"${stroke ? ` stroke="${stroke}"` : ''}/>`

const text = (x: number, y: number, s: string, size: number, fill: string, weight = 500, anchor = 'start'): string =>
  `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${esc(s)}</text>`

const modelName = (model: string | null): string => {
  const id = MODELS.find(m => (model ?? '').toLowerCase().includes(m.id))
  return id ? id.NAME : 'Model'
}

export const dashSvg = (f: DashFacts): { source: string; w: number; h: number; alt: string } => {
  const W = Math.max(640, f.width)
  const H = f.expanded ? 300 : 48
  let body = rect(1, 1, W - 2, H - 2, 12, BG, LINE)

  if (f.expanded) {
    // header: logo, title, route state, active badge
    body += rect(16, 14, 34, 34, 8, PANEL, LINE)
    body += text(33, 37, '>_', 13, TEXT, 700, 'middle')
    body += text(62, 30, 'ControlDash', 17, TEXT, 700)
    body += text(62, 47, `v${VERSION} · HumbleClaudeSkills`, 11, MUTED)
    body += rect(250, 26, 112, 26, 13, PANEL, LINE)
    body += rect(260, 33, 12, 12, 6, f.routing ? GREEN : SLATE)
    body += text(278, 43, f.routing ? 'ROUTE: ON' : 'ROUTE: OFF', 11, TEXT, 700)
    const badge = f.model ? `ACTIVE • ${modelName(f.model)} ORCHESTRATOR` : 'ACTIVE'
    body += rect(W - 16 - 250, 26, 250, 26, 13, PANEL, LINE)
    body += text(W - 16 - 125, 43, badge, 11, MUTED, 700, 'middle')
    body += `<line x1="0" y1="72" x2="${W}" y2="72" stroke="${LINE}"/>`

    const colW = Math.floor((W - 32) / 3)
    const x1 = 16, x2 = 16 + colW, x3 = 16 + 2 * colW
    body += `<line x1="${x2 - 8}" y1="72" x2="${x2 - 8}" y2="262" stroke="${LINE}"/>`
    body += `<line x1="${x3 - 8}" y1="72" x2="${x3 - 8}" y2="262" stroke="${LINE}"/>`

    // usage: name and percent, ten squares, reset time; one block per window
    body += text(x1, 94, 'USAGE', 11, MUTED, 700)
    if (f.windows.length === 0) body += text(x1, 122, 'waiting for usage data', 12, MUTED)
    f.windows.forEach((w, i) => {
      const y0 = 118 + i * 78
      if (i > 0) body += `<line x1="${x1}" y1="${y0 - 22}" x2="${x2 - 24}" y2="${y0 - 22}" stroke="${LINE}"/>`
      const n = Math.max(0, Math.min(10, Math.round(w.used / 10)))
      body += text(x1, y0, w.name, 13, MUTED, 700)
      body += text(x1 + 34, y0, `${Math.round(w.used * 10) / 10}%`, 20, TEXT, 700)
      for (let k = 0; k < 10; k++) {
        body += rect(x1 + k * 19, y0 + 12, 14, 22, 2, k < n ? tone((k + 1) * 10) : EMPTY)
      }
      body += text(x1, y0 + 50, w.reset ? `resets in ${w.reset}` : 'reset time unknown', 12, MUTED)
    })

    // cache: state pill, time left, tokens, and the next message's cost
    body += text(x2, 94, 'PROMPT CACHE', 11, MUTED, 700)
    if (f.view) {
      const mode = f.view.mode
      const hue = HUE[mode]
      body += rect(x2, 104, 74, 24, 12, PANEL, hue)
      body += text(x2 + 37, 120, mode === 'warm' ? 'WARM' : 'COLD', 12, hue, 700, 'middle')
      const left = Math.max(0, TTL_MIN - f.view.idleMin)
      body += text(x2, 168, mode === 'warm' ? `${left}m left` : `${f.view.idle} idle`, 28, hue, 700)
      const mine = mineModel(f.view)
      const cost = mine ? usd(costOf(mine, mode, f.view.tokens)) : 'n/a'
      body += text(x2, 190, `${Math.round(f.view.tokens / 1000)}k tokens`, 12, MUTED)
      body += text(x2, 208, `next ~${cost} ${mode === 'warm' ? 'cached' : 're-caches'}`, 12, MUTED)
    } else {
      body += text(x2, 120, 'waiting for the first reply', 13, MUTED)
    }

    // subagents: count and pulse, model pills, triage
    const total = f.subs.O + f.subs.S + f.subs.H
    body += text(x3, 94, 'LIVE SUBAGENTS', 11, MUTED, 700)
    body += text(x3, 130, `SUBS ${total}`, 28, TEXT, 700)
    const px0 = x3 + 112, py0 = 118
    body += `<path d="M${px0} ${py0}h10l5 -12l8 24l5 -12h12" fill="none" stroke="${MUTED}" stroke-width="2" stroke-linejoin="round"/>`
    let px = x3
    const pills: Array<[string, number, string]> = [['OPUS', f.subs.O, PURPLE], ['SONNET', f.subs.S, ORANGE], ['HAIKU', f.subs.H, TEAL]]
    for (const [name, count, color] of pills) {
      if (count === 0) continue
      const label = `${count} ${name}`
      const pw = 14 + label.length * 7
      body += rect(px, 142, pw, 22, 11, PANEL, color)
      body += text(px + pw / 2, 157, label, 11, color, 700, 'middle')
      px += pw + 8
    }
    body += text(x3, 190, `Triage: ${f.subs.O} High • ${f.subs.S} Mid • ${f.subs.H} Low`, 11, MUTED)

    // footer: one line
    body += `<line x1="0" y1="262" x2="${W}" y2="262" stroke="${LINE}"/>`
    body += `<circle cx="24" cy="282" r="4" fill="${f.routing ? ORANGE : SLATE}"/>`
    const orch = f.model ? modelName(f.model) : 'Model'
    const orchName = `${orch.charAt(0)}${orch.slice(1).toLowerCase()}`
    const saving = f.routing
      ? ` • est. ${f.saved >= 0 ? 'saving' : 'extra cost'} ${usd(Math.abs(f.saved))} vs Sonnet (${Math.round(f.assumedTokens / 1000)}k tokens each)`
      : ''
    body += text(36, 286, `Orchestrator: ${orchName} (Lock) • Smart Routing: ${f.routing ? 'ON' : 'OFF'}${saving}`, 11, MUTED)
  } else {
    // folded: one strip, usage left per window (with its reset), then the cache state
    const cy = 24
    body += text(16, cy + 6, 'USAGE', 11, MUTED, 700)
    let x0 = 96
    if (f.windows.length === 0) {
      body += text(x0, cy + 6, 'waiting for usage data', 12, MUTED)
      x0 += 'waiting for usage data'.length * CHAR + 12
    }
    for (const w of f.windows) {
      const left = Math.max(0, 100 - w.used)
      const n = Math.round(left / 10)
      const color = left >= 50 ? GREEN : left >= 20 ? AMBER : RED
      const label = `${Math.round(left)}% left${w.reset ? ` · ${w.reset}` : ''}`
      body += text(x0, cy + 6, w.name, 12, MUTED, 700)
      for (let k = 0; k < 10; k++) {
        body += `<circle cx="${x0 + 26 + k * 8}" cy="${cy}" r="3" fill="${k < n ? color : EMPTY}"/>`
      }
      body += text(x0 + 106, cy + 6, label, 12, TEXT, 700)
      x0 += 106 + label.length * CHAR + 12
    }
    // the cache follows the last window, so nothing overlaps
    if (f.view) {
      const warm = f.view.mode === 'warm'
      const hue = HUE[f.view.mode]
      body += `<circle cx="${x0 + 6}" cy="${cy}" r="4" fill="${hue}"/>`
      body += text(x0 + 18, cy + 6, warm ? 'WARM' : 'COLD', 12, hue, 700)
      if (warm) body += text(x0 + 60, cy + 6, `${Math.max(0, TTL_MIN - f.view.idleMin)}m left`, 12, MUTED)
    }
  }

  return { source: svgDoc(W, H, body, true), w: W, h: H, alt: 'ControlDash' }
}
