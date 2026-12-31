// Fail if two spike lanes share a path, an item is unaccounted for, or a branch left its lane.
//   node check-lanes.mjs lanes.json            check the plan
//   node check-lanes.mjs lanes.json --actual   also check what each branch really changed (run in the repository)
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'

const plan = JSON.parse(fs.readFileSync(process.argv[2], 'utf8').replace(/^\uFEFF/, ''))
const problems = []
const bad = (m) => problems.push(m)

// Lower-cased: on Windows and macOS, A.py and a.py are the same file.
// ponytail: a repository with paths differing only by case gets a false overlap.
const norm = (p) => p.replace(/\\/g, '/').replace(/^(\.\/)+/, '').toLowerCase()
const covers = (own, p) => own === p || p.startsWith(own.endsWith('/') ? own : own + '/')
const overlap = (a, b) => covers(a, b) || covers(b, a)
const paths = (list, who) => (list ?? []).map((raw) => {
  const p = typeof raw === 'string' ? norm(raw) : ''
  if (!p || p === '.' || p.startsWith('/') || /^[a-z]:/.test(p) || p.split('/').includes('..') || /[*?]/.test(p))
    bad(`${who}: "${raw}" must be a plain path inside the repository (end a directory with /)`)
  return p
})

const items = (plan.items ?? []).map(String)
const lanes = (plan.lanes ?? []).map((l) => ({ ...l, own: paths(l.owns, l.id), items: (l.items ?? []).map(String) }))
if (!lanes.length) bad('no lanes in the plan')
for (const key of ['id', 'branch']) {
  const seen = new Set()
  for (const l of lanes) {
    if (!l[key]) bad(`a lane has no ${key}`)
    else if (seen.has(l[key])) bad(`two lanes use ${key} ${l[key]}`)
    seen.add(l[key])
  }
}
for (const l of lanes) {
  if (!l.own.length) bad(`${l.id}: owns no paths`)
  if (!l.items.length) bad(`${l.id}: has no items`)
}

const lead = { id: 'lead', own: paths(plan.lead_owns, 'lead') }
lanes.forEach((a, i) => {
  for (const b of [...lanes.slice(i + 1), lead])
    for (const p of a.own) for (const q of b.own)
      if (overlap(p, q)) bad(`${a.id} and ${b.id} overlap: ${p} / ${q}`)
})
for (const t of plan.taken ?? []) {
  const theirs = paths(t.paths, `taken ${t.branch}`)
  for (const l of lanes) if (l.base !== t.branch && l.branch !== t.branch)
    for (const p of l.own) for (const q of theirs)
      if (overlap(p, q)) bad(`${l.id} overlaps open work on ${t.branch}: ${p} / ${q}`)
}

if (!items.length) bad('no items in the plan, so nothing shows what was left out')
const left = plan.left_out ?? {}
for (const item of items) {
  const places = lanes.filter((l) => l.items.includes(item)).length + (Object.hasOwn(left, item) ? 1 : 0)
  if (places !== 1) bad(`item ${item} is placed ${places} times, expected once`)
}
for (const [who, list] of [...lanes.map((l) => [l.id, l.items]), ['left_out', Object.keys(left)]])
  for (const item of list) if (!items.includes(item)) bad(`${who}: item ${item} is not in the item list`)
for (const [item, reason] of Object.entries(left))
  if (!String(reason ?? '').trim()) bad(`item ${item} is left out with no reason`)

if (process.argv.includes('--actual')) for (const l of lanes) {
  const base = l.base ?? plan.base
  if (!base || !l.branch) { bad(`${l.id}: needs a base and a branch`); continue }
  try {
    // --no-renames lists both ends of a rename; -z keeps unusual file names intact.
    const out = execFileSync('git', ['diff', '--name-only', '--no-renames', '-z', `${base}...${l.branch}`, '--'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 })
    const changed = out.split('\0').filter(Boolean)
    if (!changed.length) bad(`${l.id}: ${l.branch} changes nothing against ${base}`)
    for (const f of changed) if (!l.own.some((o) => covers(o, norm(f)))) bad(`${l.id}: changed ${f}, which it does not own`)
  } catch (e) { bad(`${l.id}: git could not compare ${base}...${l.branch}: ${String(e.stderr || e.message).trim()}`) }
}

console.log(problems.join('\n') || `lanes ok: ${lanes.length} lanes, ${items.length} items`)
process.exit(problems.length ? 1 : 0)
