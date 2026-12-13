import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { CacheFacts, Fold, LiveSubagents, Window } from '../types'
import {
  BG, EMPTY, HUE, INK, MUTED, TEXT, TTL_MIN, TTL_MS, WORD,
  bandPx, cardSvg, chipSvg, costOf, familyOf, fmtIdle, kindOf, mineModel, roboSvg, usd,
} from './cache-art'
import type { CacheView } from './cache-art'
import { classify, letterOf } from './route'

// ControlDash: one band above the prompt, all inside the mod (no shell hooks).
//   ROUTE   smart subagent routing on/off (click, or the `r` hotkey after ctrl+x tab, or /route);
//           saved in ~/.claude/control-dash.json
//   USAGE   7D and 5H as squares of USED percent: green under 50, amber to 79, red from 80
//   SUBS    live subagents per tier, e.g. SUBS 3 [1O·1S·1H]
//   CACHE   WARM or COLD, minutes left or idle time, next-message cost; Show / Hide folds the card
// Routing: an agent.spawn hook sets the subagent's model when the call names none.
// Zero model cost: it reads the engine's figures and draws.

const SQUARES = 10
const TICK_MS = 5_000
const GREEN = '#22C55E'
const AMBER = '#F59E0B'
const RED = '#EF4444'

const windows = atom({ plugin: 'control-dash', key: 'windows' } as const, [] as Window[])
const cache = atom({ plugin: 'control-dash', key: 'cache' } as const, null as CacheFacts | null)
const fold = atom({ plugin: 'control-dash', key: 'fold' } as const, null as Fold | null)
const subs = atom({ plugin: 'control-dash', key: 'subs' } as const, {} as LiveSubagents)

const NAMES: Record<string, string> = { seven_day: '7D', five_hour: '5H', spend_limit: 'SPEND' }
const ORDER: Record<string, number> = { seven_day: 0, five_hour: 1 }

const clean = (list: readonly Window[]): Window[] =>
  list
    .map(w => ({ kind: w.kind, percentUsed: w.percentUsed, resetsAt: w.resetsAt }))
    .sort((a, b) => (ORDER[a.kind] ?? 9) - (ORDER[b.kind] ?? 9))

/** Green under 50% used, amber from 50 to 79, red from 80. */
export const tone = (used: number): string => (used >= 80 ? RED : used >= 50 ? AMBER : GREEN)

/** Squares: filled for used, empty for what is left. */
export const squares = (used: number, cells = SQUARES): { on: string; off: string } => {
  const n = Math.max(0, Math.min(cells, Math.round((used / 100) * cells)))
  return { on: '■'.repeat(n), off: '□'.repeat(cells - n) }
}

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

/** What the cache drawings read, or null until a request and its context size are known. */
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

  on('command.run', { command: 'route' }, async ($, e, next) => {
    const now = !(await routingOf($))
    await setRouting($, now)
    $.ui.invalidate('ui.render')
    return { text: `Smart subagent routing is ${now ? 'ON' : 'OFF'}.` }
  })

  // Routing: when the call names no model and routing is on, the prompt picks one.
  // Forks inherit their model, so they are left alone. The count follows the spawn.
  on('agent.spawn', async ($, e, next) => {
    const pick = !e.model && e.subagentType !== 'fork' && (await routingOf($))
      ? classify(`${e.description}\n${e.prompt}`)
      : undefined
    const r = await next(pick ? { ...e, model: pick } : e)
    if (r.agentId) {
      const id = r.agentId
      await update($, subs, s => ({ ...s, [id]: letterOf(r.model) }))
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
      await update($, fold, () => null)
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

    const route = (
      <Box key="route" flexShrink={0} marginRight={3}>
        <Button
          key="route-btn"
          label={routing ? '[▱■] ROUTE: ON' : '[■▱] ROUTE: OFF'}
          hotkey="r"
          onPress={async () => {
            await setRouting($, !routing)
            $.ui.invalidate('ui.render')
          }}
        />
      </Box>
    )

    const usage = list.map((w, i) => {
      const used = Math.round(w.percentUsed * 10) / 10
      const d = squares(used)
      const reset = fmtReset(w.resetsAt, now)
      return (
        <Box key={`w-${i}`} flexDirection="row" flexShrink={0} marginRight={3}>
          <Text color={TEXT} bold>{(NAMES[w.kind] ?? w.kind.toUpperCase()) + ' '}</Text>
          <Text color={tone(used)}>{d.on}</Text>
          <Text color={EMPTY}>{d.off}</Text>
          <Text color={tone(used)} bold>{` ${used}% used`}</Text>
          {reset ? <Text color={MUTED}> · {reset}</Text> : null}
        </Box>
      )
    })

    const subsBox = (
      <Box key="subs" flexShrink={0} marginRight={3}>
        <Text color={MUTED} bold>{`SUBS ${live.length} [${count('O')}O·${count('S')}S·${count('H')}H]`}</Text>
      </Box>
    )

    if (!view) {
      return (
        <Box flexDirection="row" backgroundColor={BG} paddingX={1} alignItems="center">
          {route}
          {usage.length > 0 ? usage : <Text color={MUTED}>USAGE · waiting for the first reply</Text>}
          {subsBox}
        </Box>
      )
    }

    const mode = view.mode
    const cold = mode === 'cold'
    const hue = HUE[mode]
    const mine = mineModel(view)
    const stored = await read($, fold)
    const columns = e.props.bodyColumns ?? e.viewport?.columns ?? 100
    const kind = kindOf(columns)
    const open = Svg !== null && (stored && stored.mode === mode ? stored.open : cold)
    const toggle = () =>
      update($, fold, f => ({ mode, open: !(f && f.mode === mode ? f.open : mode === 'cold') }))

    const badge = Svg
      ? [
          <Svg key="robo" source={roboSvg(mode)} alt={cold ? 'Robo, frozen' : 'Robo, bobbing'} width={26} height={26} isInteractive />,
          <Text key="gap"> </Text>,
          (() => {
            const c = chipSvg(mode)
            return <Svg key="chip" source={c.source} alt={WORD[mode]} width={c.w} height={c.h} />
          })(),
        ]
      : [<Text key="chip" backgroundColor={hue} color={INK} bold>{` ${WORD[mode]} `}</Text>]

    const summary = cold
      ? [
          <Text key="idle" color={hue} bold>{` ${view.idle}`}</Text>,
          mine ? <Text key="dot" color={MUTED}> · </Text> : null,
          mine ? <Text key="cost" color={TEXT} bold>{usd(costOf(mine, mode, view.tokens))}</Text> : null,
        ]
      : [<Text key="left" color={hue} bold>{` ${Math.max(0, TTL_MIN - view.idleMin)}m left`}</Text>]

    const button = Svg ? (
      <Box key="fold" flexShrink={0} alignItems="flex-start">
        <Button key="cache-fold" label={open ? 'Hide' : 'Show'} onPress={toggle} />
      </Box>
    ) : null
    const grow = <Box key="grow" flexGrow={1} />

    const cacheRow = (
      <Box key="cache" flexDirection="row" paddingX={1} alignItems="center">
        {badge}
        {summary}
        {grow}
        {button}
      </Box>
    )

    let card = null
    if (open && Svg) {
      const c = cardSvg(view, kind, bandPx(columns))
      card = (
        <Box key="card" flexDirection="row">
          <Svg source={c.source} alt={c.alt} width={c.w} height={c.h} isInteractive={kind !== 'tight'} />
        </Box>
      )
    }

    return (
      <Box flexDirection="column" backgroundColor={BG}>
        <Box flexDirection="row" paddingX={1} alignItems="center">
          {route}
          {usage}
          {subsBox}
          {grow}
          {kind === 'tight' ? null : cacheRow}
        </Box>
        {kind === 'tight' ? cacheRow : null}
        {card}
      </Box>
    )
  })
}
