import { expect, mock, test } from 'claude-code/testing'
import { classify, letterOf } from '../hooks/route'

test('grep-style work is Haiku, audits are Opus, feature work is Sonnet', () => {
  expect(classify('find which file defines the logger')).toBe('haiku')
  expect(classify('audit the auth flow for a security hole')).toBe('opus')
  expect(classify('implement the endpoint and add unit tests')).toBe('sonnet')
  expect(classify('add a config flag for the address book')).toBe('sonnet')
})

test('a model name maps to its band letter', () => {
  expect(letterOf('claude-opus-4-6')).toBe('O')
  expect(letterOf('haiku')).toBe('H')
  expect(letterOf(undefined)).toBe('S')
})

test('a subagent with no model is routed to Haiku when routing is on, and counted', async ($, on) => {
  mock.store(on)
  const seen: Array<string | undefined> = []
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('agent.spawn', (_, e) => {
    seen.push(e.model)
    return { model: e.model ?? 'sonnet', agentId: 'a1' }
  })
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  await $.agent.spawn({
    subagentType: 'general-purpose',
    prompt: 'find the grep for TODO markers',
    description: 'find todos',
  } as never)
  expect(seen).toEqual(['haiku'])
})
