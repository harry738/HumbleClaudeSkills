#!/usr/bin/env node
// SubagentStart / SubagentStop: keep a count of live subagents per model tier.
// The tier comes from the oldest route-guard entry still queued (within 60s);
// with none queued, the subagent counts as Sonnet.
const { SUBAGENTS, PENDING, TIERS, readJson, writeJson, readStdin } = require('./shared.js')

;(async () => {
  const input = await readStdin()
  const id = input.agent_id || input.session_id || 'unknown'
  const state = readJson(SUBAGENTS, { active: {} })

  if (input.hook_event_name === 'SubagentStop') {
    delete state.active[id]
  } else {
    const pending = readJson(PENDING, []).filter(p => Date.now() - p.t < 60000)
    const next = pending.shift()
    state.active[id] = next ? next.tier : 'S'
    writeJson(PENDING, pending)
  }
  writeJson(SUBAGENTS, state)
})()
