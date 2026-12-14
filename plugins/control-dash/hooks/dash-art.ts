// The ControlDash card as one SVG: usage, prompt cache, live subagents, footer.
// Pure: takes plain facts, returns markup. Desktop, VS Code and mobile draw it;
// the terminal gets the text row instead.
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

const VERSION = '1.0.2'
const PANEL = '#1c1a16'
const LINE = '#36332b'
const EMPTY = '#4a463b'
const ORANGE = '#ff6b1a'
const YELLOW = '#f5a623'
const WARM_RED = '#cc6363'
const PURPLE = '#a855f7'
const TEAL = '#2dd4bf'
const SLATE = '#64748B'
// The mockup's WARM is green; COLD stays blue.
const HUE: Record<Mode, string> = { warm: WARM_RED, cold: '#6aaabd' }

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const tone = (pct: number): string => (pct >= 80 ? WARM_RED : pct >= 50 ? YELLOW : ORANGE)

const rect = (x: number, y: number, w: number, h: number, rx: number, fill: string, stroke = ''): string =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"${stroke ? ` stroke="${stroke}"` : ''}/>`

const text = (x: number, y: number, s: string, size: number, fill: string, weight = 500, anchor = 'start'): string =>
  `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${esc(s)}</text>`

const modelName = (model: string | null): string => {
  const id = MODELS.find(m => (model ?? '').toLowerCase().includes(m.id))
  return id ? id.NAME : 'Model'
}

/** One usage window: the label, the percent used, 10 squares, and the reset time. */
const usageBlock = (x: number, y: number, w: DashWindow): string => {
  const n = Math.max(0, Math.min(10, Math.round(w.used / 10)))
  let out = text(x, y, w.name, 13, MUTED, 700)
  out += text(x + 44, y, `${Math.round(w.used * 10) / 10}%`, 22, TEXT, 700)
  for (let i = 0; i < 10; i++) {
    const cx = x + i * 19
    const pct = (i + 1) * 10
    out += rect(cx, y + 14, 14, 26, 2, i < n ? tone(pct) : EMPTY)
  }
  out += text(x, y + 58, w.reset ? `resets in ${w.reset}` : 'reset time unknown', 12, MUTED)
  return out
}

export const dashSvg = (f: DashFacts): { source: string; w: number; h: number; alt: string } => {
  const W = Math.max(640, f.width)
  const H = f.expanded ? 296 : 48
  let body = rect(1, 1, W - 2, H - 2, 12, BG, LINE)

  if (f.expanded) {
    // header
    body += rect(16, 14, 34, 34, 8, PANEL, LINE)
    body += text(33, 37, '>_', 13, TEXT, 700, 'middle')
    body += text(62, 30, 'ControlDash', 17, TEXT, 700)
    body += text(62, 47, `v${VERSION} · HumbleClaudeSkills • GitHub`, 11, MUTED)
    const badge = f.model ? `ACTIVE • ${modelName(f.model)} ORCHESTRATOR` : 'ACTIVE'
    body += rect(W - 16 - 250, 18, 250, 26, 13, PANEL, LINE)
    body += text(W - 16 - 125, 36, badge, 11, MUTED, 700, 'middle')
  } else {
    // folded: one strip, like the reference — usage left per window, then the cache state
    const cy = 24
    body += text(16, cy + 4, 'USAGE', 11, MUTED, 700)
    if (f.windows.length === 0) body += text(96, cy + 4, 'waiting for usage data', 12, MUTED)
    f.windows.forEach((w, i) => {
      const x0 = 96 + i * 196
      const left = Math.max(0, 100 - w.used)
      const n = Math.round(left / 10)
      const color = left >= 50 ? ORANGE : left >= 20 ? YELLOW : WARM_RED
      body += text(x0, cy + 4, w.name, 12, MUTED, 700)
      for (let k = 0; k < 10; k++) {
        body += `<circle cx="${x0 + 26 + k * 9}" cy="${cy}" r="3" fill="${k < n ? color : EMPTY}"/>`
      }
      body += text(x0 + 122, cy + 4, `${Math.round(left)}% left`, 12, TEXT, 700)
    })
    if (f.view) {
      const cx0 = 96 + f.windows.length * 196 + 8
      const warm = f.view.mode === 'warm'
      const hue = HUE[f.view.mode]
      body += `<circle cx="${cx0 + 6}" cy="${cy}" r="4" fill="${hue}"/>`
      body += text(cx0 + 18, cy + 4, warm ? 'WARM' : 'COLD', 12, hue, 700)
      if (warm) body += text(cx0 + 66, cy + 4, `${Math.max(0, TTL_MIN - f.view.idleMin)}m left`, 12, MUTED)
    }
  }

  if (f.expanded) {
    const top = 66
    const colW = Math.floor((W - 32) / 3)
    const x1 = 16, x2 = 16 + colW, x3 = 16 + 2 * colW
    body += `<line x1="${x2 - 8}" y1="${top}" x2="${x2 - 8}" y2="${H - 50}" stroke="${LINE}"/>`
    body += `<line x1="${x3 - 8}" y1="${top}" x2="${x3 - 8}" y2="${H - 50}" stroke="${LINE}"/>`

    // usage
    body += text(x1, top + 14, 'USAGE', 11, MUTED, 700)
    if (f.windows.length === 0) {
      body += text(x1, top + 42, 'waiting for usage data', 13, MUTED)
    }
    f.windows.forEach((w, i) => {
      if (i > 0) body += `<line x1="${x1}" y1="${top + 42 + i * 84 - 14}" x2="${x2 - 24}" y2="${top + 42 + i * 84 - 14}" stroke="${LINE}"/>`
      body += usageBlock(x1, top + 42 + i * 84, w)
    })

    // cache
    body += text(x2, top + 14, 'PROMPT CACHE', 11, MUTED, 700)
    if (f.view) {
      const mode = f.view.mode
      const hue = HUE[mode]
      body += rect(x2, top + 26, 74, 24, 12, PANEL, hue)
      body += text(x2 + 37, top + 42, mode === 'warm' ? 'WARM' : 'COLD', 12, hue, 700, 'middle')
      const left = Math.max(0, TTL_MIN - f.view.idleMin)
      body += text(x2, top + 92, mode === 'warm' ? `${left}m left` : `${f.view.idle} idle`, 26, hue, 700)
      body += text(x2, top + 114, `${Math.round(f.view.tokens / 1000)}k tokens`, 12, MUTED)
      const mine = mineModel(f.view)
      const cost = mine ? usd(costOf(mine, mode, f.view.tokens)) : 'n/a'
      body += text(x2, top + 134, `Next: ~${cost} ${mode === 'warm' ? 'cached' : 're-caches'}`, 12, MUTED)
    } else {
      body += text(x2, top + 60, 'waiting for the first reply', 13, MUTED)
    }

    // subagents
    const total = f.subs.O + f.subs.S + f.subs.H
    body += text(x3, top + 14, 'LIVE SUBAGENTS', 11, MUTED, 700)
    body += text(x3, top + 56, `SUBS ${total}`, 26, TEXT, 700)
    // pulse line beside the count, as in the mockup
    const px0 = x3 + 118, py0 = top + 46
    body += `<path d="M${px0} ${py0}h10l5 -12l8 24l5 -12h12" fill="none" stroke="${MUTED}" stroke-width="2" stroke-linejoin="round"/>`
    let px = x3
    const pills: Array<[string, number, string]> = [['OPUS', f.subs.O, PURPLE], ['SONNET', f.subs.S, ORANGE], ['HAIKU', f.subs.H, TEAL]]
    for (const [name, count, color] of pills) {
      if (count === 0) continue
      const label = `${count} ${name}`
      const pw = 14 + label.length * 7
      body += rect(px, top + 72, pw, 24, 12, PANEL, color)
      body += text(px + pw / 2, top + 88, label, 11, color, 700, 'middle')
      px += pw + 8
    }
    body += text(x3, top + 126, `Triage: ${f.subs.O} High • ${f.subs.S} Mid • ${f.subs.H} Low`, 11, MUTED)
    // the last routing decision, and what routing has saved this session (an estimate)
    body += text(x3, top + 144, f.last ? `Last route: ${f.last.tier.toUpperCase()}` : 'Last route: none yet', 12, MUTED)
    if (f.last) body += text(x3, top + 162, f.last.reason, 12, MUTED)
    const savedLine = f.routing
      ? `Est. ${f.saved >= 0 ? 'saving' : 'extra cost'} vs Sonnet: ${usd(Math.abs(f.saved))}`
      : 'Routing off'
    body += text(x3, top + 180, savedLine, 12, MUTED)
  }

  // footer: only when expanded, so the folded header is never drawn over
  if (f.expanded) {
  const fy = H - 34
  body += `<line x1="0" y1="${fy - 8}" x2="${W}" y2="${fy - 8}" stroke="${LINE}"/>`
  body += `<circle cx="22" cy="${fy + 8}" r="4" fill="${f.routing ? ORANGE : SLATE}"/>`
  const orch = f.model ? modelName(f.model) : 'Model'
  body += text(34, fy + 12, `Orchestrator: ${orch.charAt(0)}${orch.slice(1).toLowerCase()} (Lock) • Smart Routing: ${f.routing ? 'ON' : 'OFF'} • saving est. at ${Math.round(f.assumedTokens / 1000)}k tokens per agent`, 11, MUTED)
  }

  return { source: svgDoc(W, H, body, true), w: W, h: H, alt: 'ControlDash' }
}
