import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { CacheFacts, LiveSubagents, Window } from '../types'
import { BG, HUE, MODELS, MUTED, TEXT, TTL_MIN, TTL_MS, WORD, bandPx, familyOf, fmtIdle } from './cache-art'
import type { CacheView } from './cache-art'
import { dashSvg } from './dash-art'

// The card is drawn at this many px per column, wider than the band really is, and the Svg
// gets no width: the host shrinks it to the slot, so it always fills the display.
// ponytail: the host reports columns, not pixels; raise this if a gap shows on the right.
const DRAW_PX_PER_COLUMN = 10
import { explain, letterOf } from './route'

// ControlDash: one band above the prompt, all inside the mod (no shell hooks).
//   Desktop, VS Code, mobile: a card (usage, prompt cache, live subagents, footer) drawn as SVG.
//   Terminal: one text row with the same facts.
//   ROUTE   smart subagent routing on/off: click, the `r` hotkey after ctrl+x tab, or /route.
//           Saved in ~/.claude/control-dash.json.
//   Hide / Show folds the card to its header.
// Routing: an agent.spawn hook sets the subagent's model when the call names none.
// Zero model cost: it reads the engine's figures and draws.

const TICK_MS = 5_000
const NAMES: Record<string, string> = { seven_day: '7D', five_hour: '5H', spend_limit: 'SPEND' }
const ORDER: Record<string, number> = { seven_day: 0, five_hour: 1 }

const windows = atom({ plugin: 'control-dash', key: 'windows' } as const, [] as Window[])
const cache = atom({ plugin: 'control-dash', key: 'cache' } as const, null as CacheFacts | null)
const expanded = atom({ plugin: 'control-dash', key: 'expanded' } as const, true)
const subs = atom({ plugin: 'control-dash', key: 'subs' } as const, {} as LiveSubagents)
const last = atom({ plugin: 'control-dash', key: 'last' } as const, null as { tier: string; reason: string } | null)
const saved = atom({ plugin: 'control-dash', key: 'saved' } as const, 0)

// Estimate only: each routed subagent is assumed to read this many input tokens,
// priced against Sonnet, the model an unnamed subagent is taken to get without routing.
// ponytail: flat guess per routed subagent; real token counts need the engine to report them
const ASSUMED_TOKENS = 20_000
const BASELINE_INPUT = 2

const clean = (list: readonly Window[]): Window[] =>
  list
    .map(w => ({ kind: w.kind, percentUsed: w.percentUsed, resetsAt: w.resetsAt }))
    .sort((a, b) => (ORDER[a.kind] ?? 9) - (ORDER[b.kind] ?? 9))

const fmtReset = (iso: string | undefined, now: number): string => {
  if (!iso) return ''
  const ms = Date.parse(iso) - now
  if (Number.isNaN(ms)) return ''
  if (ms <= 0) return 'resetting'
  const mins = Math.round(ms / 60000)
  if (mins < 60) return `${mins}m`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ${mins % 60}m`
  return `${Math.floor(hours / 24)}d ${hours % 24}h`
}

/** What the cache panel reads, or null until a request and its context size are known. */
export const viewOf = (c: CacheFacts | null, now: number): CacheView | null => {
  if (!c || c.lastAt <= 0 || c.tokens <= 0) return null
  const idleMs = Math.max(0, now - c.lastAt)
  return {
    mode: idleMs >= TTL_MS ? 'cold' : 'warm',
    idle: fmtIdle(idleMs),
    idleMin: Math.floor(idleMs / 60000),
    tokens: c.tokens,
    window: c.window,
    mine: familyOf(c.model),
  }
}


// The config file is shared with nothing else; a missing or bad file means routing ON.
const CONFIG_NAME = '.claude/control-dash.json'
const configPath = async ($: EngineInterface): Promise<string> => {
  const home = ((await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME')) ?? '').replace(/\\/g, '/')
  return `${home}/${CONFIG_NAME}`
}

const routingOf = async ($: EngineInterface): Promise<boolean> => {
  try {
    const c = JSON.parse(await $.fs.read(await configPath($))) as { smartRoutingEnabled?: unknown }
    return c.smartRoutingEnabled !== false
  } catch {
    return true
  }
}

const setRouting = async ($: EngineInterface, on: boolean): Promise<void> => {
  await $.fs.write(await configPath($), JSON.stringify({ smartRoutingEnabled: on }, null, 2))
}

const pull = async ($: EngineInterface): Promise<void> => {
  const u = await $.session.usage()
  await update($, windows, () => clean(u.rateLimits))
}

/** Fresh context figures from the engine onto the cache facts, when it has them. */
const measure = async ($: EngineInterface, lastAt: number | null, model: string | null): Promise<void> => {
  const u = await $.session.usage()
  const m = model ?? (await $.session.model())
  await update($, cache, c => ({
    lastAt: lastAt ?? c?.lastAt ?? 0,
    tokens: u.context.tokens && u.context.tokens > 0 ? u.context.tokens : (c?.tokens ?? 0),
    window: u.context.window || c?.window || 0,
    model: m || c?.model || null,
  }))
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await pull($)
    $.clock.every(TICK_MS, () => $.ui.invalidate('ui.render'))
    await $.command.register({ name: 'route', description: 'Toggle smart subagent model routing (ControlDash)' })
    return next(e)
  })

  on('command.run', { command: 'route' }, async ($) => {
    const now = !(await routingOf($))
    await setRouting($, now)
    $.ui.invalidate('ui.render')
    return { text: `Smart subagent routing is ${now ? 'ON' : 'OFF'}.` }
  })

  // Routing: when the call names no model and routing is on, the prompt picks one.
  // Forks inherit their model, so they are left alone. The count follows the spawn.
  on('agent.spawn', async ($, e, next) => {
    const pick = !e.model && e.subagentType !== 'fork' && (await routingOf($))
      ? explain(`${e.description}\n${e.prompt}`)
      : undefined
    const r = await next(pick ? { ...e, model: pick.tier } : e)
    if (r.agentId) {
      const id = r.agentId
      await update($, subs, s => ({ ...s, [id]: letterOf(r.model) }))
      // only a spawn that started counts as a routed decision
      if (pick) {
        const price = MODELS.find(m => m.id === pick.tier)?.input ?? BASELINE_INPUT
        await update($, last, () => ({ tier: pick.tier, reason: pick.reason }))
        await update($, saved, s => s + ((BASELINE_INPUT - price) * ASSUMED_TOKENS) / 1e6)
      }
    }
    return r
  })

  on('agent.report', async ($, e, next) => {
    await update($, subs, s => {
      const rest = { ...s }
      delete rest[e.agentId]
      return rest
    })
    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    if (e.changed.includes('rateLimits')) {
      await update($, windows, () => clean(e.rateLimits))
    }
    if (e.changed.includes('context') && e.context.tokens && e.context.tokens > 0) {
      const tokens = e.context.tokens
      await update($, cache, c => (c ? { ...c, tokens, window: e.context.window || c.window } : c))
    }
    return next(e)
  })

  // A resumed or forked session knows how long it was away and how big it is.
  on('classic.SessionStart', async ($, e, next) => {
    const r = await next(e)
    if (e.source === 'clear' || e.source === 'compact') {
      await update($, cache, () => null)
    } else if ((e.source === 'resume' || e.source === 'fork') && typeof e.seconds_since_last_response === 'number') {
      const now = await $.clock.now()
      const lastAt = now - e.seconds_since_last_response * 1000
      const window = (await $.session.usage()).context.window
      const model = typeof e.model === 'string' ? e.model : await $.session.model()
      const tokens = typeof e.context_tokens === 'number' ? e.context_tokens : 0
      await update($, cache, () => ({ lastAt, tokens, window, model }))
    }
    return r
  }).catch(($, e, next) => next(e)) // a band that fails to seed never holds up the session

  // Each main-thread request reads or writes the cache, so its start resets the hour.
  on('turn.step', async function* ($, e, next) {
    if (!e.agentId) {
      const now = await $.clock.now()
      await update($, cache, c => ({ lastAt: now, tokens: c?.tokens ?? 0, window: c?.window ?? 0, model: c?.model ?? null }))
    }
    yield* next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const r = await next(e)
    if (e.agentId) return r
    const now = await $.clock.now()
    const c = await read($, cache)
    const lastAt = !c || now - c.lastAt > e.durationMs ? now : c.lastAt
    await measure($, lastAt, e.usage?.model ?? null)
    return r
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)

    const ui = $.ui.resolve(e)
    const { Box, Button, Text } = ui
    const Svg = e.surface !== 'terminal' && 'Svg' in ui ? ui.Svg : null
    const list = await read($, windows)
    const now = await $.clock.now()
    const view = viewOf(await read($, cache), now)
    const routing = await routingOf($)
    const live = Object.values(await read($, subs))
    const count = (t: 'O' | 'S' | 'H') => live.filter(x => x === t).length
    const open = await read($, expanded)
    const columns = e.props.bodyColumns ?? e.viewport?.columns ?? 100

    const route = (
      <Button
        key="route-btn"
        label={routing ? 'ROUTE: ON · SMART MODEL ROUTING' : 'ROUTE: OFF · SMART MODEL ROUTING'}
        hotkey="r"
        onPress={async () => {
          await setRouting($, !routing)
          $.ui.invalidate('ui.render')
        }}
      />
    )

    if (Svg) {
      const model = await $.session.model()
      const dash = dashSvg({
        width: Math.max(640, (columns + 5) * DRAW_PX_PER_COLUMN),
        windows: list.map(w => ({
          name: NAMES[w.kind] ?? w.kind.toUpperCase(),
          used: Math.round(w.percentUsed * 10) / 10,
          reset: fmtReset(w.resetsAt, now),
        })),
        routing,
        subs: { O: count('O'), S: count('S'), H: count('H') },
        view,
        model,
        expanded: open,
        last: await read($, last),
        saved: await read($, saved),
        assumedTokens: ASSUMED_TOKENS,
      })
      return (
        <Box flexDirection="column" backgroundColor={BG}>
          <Box key="card-head" flexDirection="row" justifyContent="flex-end" alignItems="center">
            {open ? <Text key="exp" color={MUTED}>Expanded   </Text> : null}
            <Button
              key="fold-btn"
              label={open ? 'Hide' : 'Show'}
              onPress={async () => {
                await update($, expanded, v => !v)
                $.ui.invalidate('ui.render')
              }}
            />
          </Box>
          <Box key="card" flexDirection="row">
            <Svg source={dash.source} alt={dash.alt} />
          </Box>
        </Box>
      )
    }

    // Terminal: one text row with the same facts.
    const usage = list.map((w, i) => {
      const used = Math.round(w.percentUsed * 10) / 10
      const reset = fmtReset(w.resetsAt, now)
      return (
        <Text key={`w-${i}`} color={TEXT} bold>
          {`${NAMES[w.kind] ?? w.kind.toUpperCase()} ${used}% used${reset ? ` · ${reset}` : ''}   `}
        </Text>
      )
    })
    const cacheText = view
      ? view.mode === 'warm'
        ? `${WORD.warm} ${Math.max(0, TTL_MIN - view.idleMin)}m left`
        : `${WORD.cold} ${view.idle} idle`
      : 'CACHE · waiting'
    return (
      <Box flexDirection="row" backgroundColor={BG} paddingX={1} alignItems="center">
        <Box key="route" marginRight={3}>{route}</Box>
        {usage.length > 0 ? usage : <Text color={MUTED}>USAGE · waiting for the first reply   </Text>}
        <Text key="subs" color={MUTED} bold>{`SUBS ${live.length} [${count('O')}O·${count('S')}S·${count('H')}H]   `}</Text>
        <Text key="cache" color={view ? HUE[view.mode] : MUTED} bold>{cacheText}</Text>
      </Box>
    )
  })
}
