// Shared by the ControlDash hooks and the band. Plain Node, no dependencies.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const CLAUDE_DIR = path.join(os.homedir(), '.claude')
const CONFIG = path.join(CLAUDE_DIR, 'control-dash.json')
const SUBAGENTS = path.join(CLAUDE_DIR, 'control-dash-subagents.json')
const PENDING = path.join(CLAUDE_DIR, 'control-dash-pending.json')

const TIERS = { haiku: 'H', sonnet: 'S', opus: 'O' }

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return fallback
  }
}

// Write to a temp file, then rename, so a reader never sees half a file.
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2))
  fs.renameSync(tmp, file)
}

function readConfig() {
  const c = readJson(CONFIG, {})
  return { smartRoutingEnabled: c.smartRoutingEnabled !== false }
}

function setSmartRouting(enabled) {
  writeJson(CONFIG, { smartRoutingEnabled: Boolean(enabled) })
}

// Complexity triage. Opus words win, then Haiku-only work, else Sonnet.
const OPUS = /\b(architect\w*|security|auth\w*|audit\w*|threat|vulnerab\w*|root[- ]cause|multi-file|migrat\w*|race condition|concurren\w*|design|refactor (?:the )?(?:whole|entire)|ultra ?code)\b/i
const HAIKU = /\b(find|grep|search|locate|list|which file|format\w*|lint\w*|rename|boilerplate|typo|docs?|readme|summari[sz]e|discover\w*)\b/i
const SONNET = /\b(implement\w*|test\w*|unit test\w*|api|endpoint|fix\w*|bug|wire\w*|feature|add\w*)\b/i

function classify(prompt = '') {
  const text = String(prompt)
  if (OPUS.test(text)) return 'opus'
  if (text.length > 4000) return 'sonnet'
  if (HAIKU.test(text) && !SONNET.test(text)) return 'haiku'
  return 'sonnet'
}

function readStdin() {
  return new Promise(resolve => {
    let data = ''
    process.stdin.setEncoding('utf8')
    process.stdin.on('data', c => (data += c))
    process.stdin.on('end', () => {
      try {
        resolve(JSON.parse(data || '{}'))
      } catch {
        resolve({})
      }
    })
  })
}

module.exports = {
  CONFIG, SUBAGENTS, PENDING, TIERS,
  readJson, writeJson, readConfig, setSmartRouting, classify, readStdin,
}
