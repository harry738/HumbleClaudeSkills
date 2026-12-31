# ControlDash

A band above the Claude Code prompt, by harry738. Built on the ribbon mod's layout and prompt-cache card (MIT, robonuggets/ribbon).

Current version: **2.0.2**

## What it shows

| Part | Shows | Detail |
| --- | --- | --- |
| **ROUTE** | `[▱■] ROUTE: ON` / `[■▱] ROUTE: OFF` | Smart subagent routing. Click it, type `/route`, or press `r` after ctrl+x tab. Saved in `~/.claude/control-dash.json`. |
| **USAGE** | 7D and 5H block gauges | Percent used. Green under 50%, amber 50 to 79%, red 80% and up. |
| **SUBS** | `SUBS <total> [<O>O·<S>S·<H>H]` | Live subagents per model tier (Opus, Sonnet, Haiku). |
| **CACHE** | Prompt cache state | Warm: orange flame and minutes left, gauge drains toward teal. Cold: teal ice icon and idle time. |
| **Show / Hide** | Fold toggle | Folds the card to one strip. |

Smart routing runs inside the mod: an `agent.spawn` hook sets `model` (haiku, sonnet or opus) when the call names none. See `skills/model-router/SKILL.md`.

## Install

Run once, in a terminal:

| Step | Command |
| --- | --- |
| 1. Add the marketplace | `claude plugin marketplace add harry738/HumbleClaudeSkills` |
| 2. Install at user scope | `claude plugin install control-dash@HumbleClaudeSkills --scope user` |
| 3. Load it | Quit and restart Claude Code |

- User scope means the band shows in every project on this machine.
- Check it loaded: the band appears above the prompt in a new session.

## Update

| Step | Command |
| --- | --- |
| 1. Refresh the marketplace | `claude plugin marketplace update HumbleClaudeSkills` |
| 2. Update the plugin | `claude plugin update control-dash@HumbleClaudeSkills` |
| 3. Load it | Quit and restart Claude Code |

- Check the installed version with `claude plugin list`. If the band looks unchanged, the restart was missed.

## Switch it off

- Turn off: `claude plugin disable control-dash@HumbleClaudeSkills` (back on with `enable`).
- Remove: `claude plugin uninstall control-dash@HumbleClaudeSkills`.

## Tests

```
claude plugin test plugins/control-dash
```

## Changelog

| Version | Date | Changes |
| --- | --- | --- |
| 2.0.2 | 2026-12-31 | Shows the full version number. Layout regression tests and a version check in CI. |
| 2.0.1 | 2026-12-16 | Card fills the full width of the band. |
| 2.0.0 | 2026-12-16 | Terminal-style card: block gauges for 7D and 5H, cache gauge runs hot to cold. |
| 1.0.9 | 2026-12-16 | Card shown at 70% size. Route button above the card removed (`/route` and the card's pill stay). Saving line shortened to "saves ~$X vs Sonnet". |
| 1.0.8 | 2026-12-16 | Card takes the full display width. Hide and Expanded move to a row above the card. |
| 1.0.7 | 2026-12-16 | ROUTE button removed from the footer; `/route` still toggles routing. |
| 1.0.6 | 2026-12-16 | Compact card (640 x 272px). Brand line moved to the bottom. |
| 1.0.5 | 2026-12-15 | Card drawn at native size (max 760px), larger type, 7D and 5H always shown ("no data yet" until reported). |
| 1.0.4 | 2026-12-14 | Rebuilt to the approved mockup. Folded strip shows reset times. Test checks every mockup label is drawn. |
| 1.0.3 | 2026-12-14 | Tighter spacing, no overlaps. Show, Hide and ROUTE in one footer row. |
| 1.0.2 | 2026-12-14 | Folded card is one usage and cache strip. Expanded card cut from 296px to 224px tall. |
| 1.0.1 | 2026-12-14 | Folded card shows usage only. Usage rows divided. |
| 1.0.0 | 2026-12-13 | Matches the card design: ACTIVE orchestrator badge, ROUTE switch, WARM/COLD chips, triage line, saving estimate. Fits narrow widths. |
| 0.3.1 | 2026-12-13 | Fix folded card overlapping its footer. |
| 0.3.0 | 2026-12-13 | Full card build for desktop, VS Code and mobile. Routing moved into the mod. |

## Licence

MIT.
