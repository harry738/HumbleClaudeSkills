// Time one command and see how much memory it takes, to choose how many can run at once.
//   node measure-run.mjs "npm test"
// ponytail: watches free memory on the whole machine, so other programs starting or stopping
// skew it, and tests that share a port or database can't overlap whatever the number says.
import { spawn } from 'node:child_process'
import os from 'node:os'

const command = process.argv[2]
if (!command) { console.error('usage: node measure-run.mjs "<test command>"'); process.exit(2) }

const MB = 1024 * 1024
const before = os.freemem()
let lowest = before
const start = Date.now()
const timer = setInterval(() => { lowest = Math.min(lowest, os.freemem()) }, 200)
// Test output goes to stderr, so stdout holds only the JSON result.
const child = spawn(command, { shell: true, stdio: ['ignore', process.stderr, process.stderr] })
child.on('exit', (code, signal) => {
  clearInterval(timer)
  lowest = Math.min(lowest, os.freemem())
  const used = Math.max(before - lowest, 100 * MB) // below 100 MB is noise
  const spare = before - os.totalmem() * 0.2 // keep a fifth of the machine free
  const cores = os.availableParallelism()
  console.log(JSON.stringify({
    exit: code ?? signal,
    seconds: Math.round((Date.now() - start) / 100) / 10,
    memory_mb: Math.round(used / MB),
    free_mb: Math.round(before / MB),
    cores,
    suggested_runs_at_once: Math.max(1, Math.min(Math.floor(spare / used), Math.floor(cores / 2))),
  }))
  process.exit(code ?? 1)
})
