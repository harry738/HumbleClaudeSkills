// node --test skills/spike/scripts/spike.test.mjs
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const file = (name) => fileURLToPath(new URL(name, import.meta.url))
const tmp = (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lanes-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  return dir
}
const good = () => ({
  base: 'main', items: [1, '2', '3'], left_out: { 3: 'needs a decision' }, lead_owns: ['README.md'],
  taken: [{ branch: 'pr-9', paths: ['src/busy.js'] }],
  lanes: [
    { id: 'a', branch: 'lane-a', items: ['1'], owns: ['src/a/'] },
    { id: 'b', branch: 'lane-b', items: [2], owns: ['src/ab.js'] },
  ],
})
const run = (dir, plan, ...args) => {
  fs.writeFileSync(path.join(dir, 'lanes.json'), JSON.stringify(plan))
  const r = spawnSync(process.execPath, [file('./check-lanes.mjs'), 'lanes.json', ...args], { cwd: dir, encoding: 'utf8' })
  return { code: r.status, out: r.stdout + r.stderr }
}

test('a clean plan passes', (t) => assert.deepEqual(run(tmp(t), good()), { code: 0, out: 'lanes ok: 2 lanes, 3 items\n' }))

for (const [name, change, expected] of [
  ['a shared file', (p) => p.lanes[1].owns.push('src/a/x.js'), /a and b overlap/],
  ['a shared file in another case', (p) => p.lanes[1].owns.push('SRC\\A\\x.js'), /a and b overlap/],
  ['a directory written without a slash', (p) => { p.lanes[0].owns = ['src'] }, /a and b overlap/],
  ['a file the lead owns', (p) => p.lanes[0].owns.push('README.md'), /a and lead overlap/],
  ['a file in an open PR', (p) => p.lanes[0].owns.push('src/busy.js'), /open work on pr-9/],
  ['a forgotten item', (p) => p.items.push('4'), /item 4 is placed 0 times/],
  ['an item placed twice', (p) => p.lanes[1].items.push('1'), /item 1 is placed 2 times/],
  ['an unknown item', (p) => p.lanes[1].items.push('8'), /item 8 is not in the item list/],
  ['no reason for leaving out', (p) => { p.left_out[3] = ' ' }, /no reason/],
  ['a glob', (p) => p.lanes[0].owns.push('lib/*.js'), /plain path/],
  ['a path outside the repository', (p) => p.lanes[0].owns.push('../x'), /plain path/],
  ['a reused branch', (p) => { p.lanes[1].branch = 'lane-a' }, /two lanes use branch/],
  ['no lanes', (p) => { p.lanes = [] }, /no lanes/],
]) test(`fails on ${name}`, (t) => {
  const plan = good()
  change(plan)
  const r = run(tmp(t), plan)
  assert.equal(r.code, 1)
  assert.match(r.out, expected)
})

for (const key of ['base', 'branch']) test(`a lane whose ${key} is the open branch may use its files`, (t) => {
  const plan = good()
  Object.assign(plan.lanes[0], { [key]: 'pr-9', owns: ['src/busy.js'] })
  assert.equal(run(tmp(t), plan).code, 0)
})

test('--actual catches a branch that left its lane', (t) => {
  const dir = tmp(t)
  const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com',
    '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=no-hooks', ...a], { cwd: dir, stdio: 'pipe' })
  const add = (name) => {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true })
    fs.writeFileSync(path.join(dir, name), name)
    git('add', name)
    git('commit', '-qm', name)
  }
  git('init', '-q', '-b', 'main')
  git('commit', '-q', '--allow-empty', '-m', 'base')
  git('switch', '-q', '-c', 'lane-a')
  add('src/a/x.js')
  git('switch', '-q', '-c', 'lane-b', 'main')
  add('src/ab.js')
  assert.equal(run(dir, good(), '--actual').code, 0)

  add('src/a/é y.js')
  assert.match(run(dir, good(), '--actual').out, /b: changed src\/a\/é y\.js/)

  const gone = good()
  gone.lanes[0].branch = 'no-such-branch'
  const r = run(dir, gone, '--actual')
  assert.equal(r.code, 1)
  assert.match(r.out, /git could not compare/)
})

test('measure-run reports numbers and keeps the exit code', (t) => {
  const dir = tmp(t)
  fs.writeFileSync(path.join(dir, 'job.mjs'), "console.log('noise'); setTimeout(() => process.exit(3), 300)")
  const r = spawnSync(process.execPath, [file('./measure-run.mjs'), 'node job.mjs'], { cwd: dir, encoding: 'utf8' })
  const got = JSON.parse(r.stdout)
  assert.equal(r.status, 3)
  assert.equal(got.exit, 3)
  assert.ok(got.seconds >= 0.3 && got.memory_mb >= 100 && got.suggested_runs_at_once >= 1)
})
