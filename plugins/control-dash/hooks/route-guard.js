#!/usr/bin/env node
// PreToolUse on Agent|Task. When smart routing is on and the call names no
// model, pick haiku, sonnet or opus from the prompt and set it on the call.
// When it is off, the call passes through untouched.
const { PENDING, TIERS, readJson, writeJson, readConfig, classify, readStdin } = require('./shared.js')

;(async () => {
  const input = await readStdin()
  const call = input.tool_input || {}
  if (!readConfig().smartRoutingEnabled) return process.exit(0)

  const model = call.model || classify(call.prompt || call.description || '')
  // Queue the tier so SubagentStart can count it. Keep the last 50 only.
  const pending = readJson(PENDING, []).filter(p => Date.now() - p.t < 60000)
  pending.push({ tier: TIERS[model] || 'S', t: Date.now() })
  writeJson(PENDING, pending.slice(-50))

  if (call.model) return process.exit(0) // the orchestrator chose; count it, don't rewrite it
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'allow',
      updatedInput: { ...call, model },
    },
  }))
})()
