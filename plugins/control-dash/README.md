# ControlDash

A band above the Claude Code prompt, by Harry Singh. Built on the ribbon mod's layout and prompt-cache card (MIT, robonuggets/ribbon).

- **ROUTE** `[▱■] ROUTE: ON` / `[■▱] ROUTE: OFF`: click it, type `/route`, or press `r` after ctrl+x tab. Saved in `~/.claude/control-dash.json`.
- **USAGE** 7D and 5H as squares of percent used: green under 50%, amber 50 to 79%, red 80% and up.
- **SUBS** `SUBS <total> [<O>O·<S>S·<H>H]`: live subagents per model tier.
- **CACHE** WARM or COLD, minutes left or idle time, next-message cost. Show / Hide folds the card.

Smart routing runs inside the mod: an `agent.spawn` hook sets `model` (haiku, sonnet or opus) when the call names none. See `skills/model-router/SKILL.md`.

## Install

```
claude plugin install control-dash@HumbleClaudeSkills
```

## Tests

```
claude plugin test plugins/control-dash
```

## Licence

MIT.
