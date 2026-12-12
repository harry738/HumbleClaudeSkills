# usage-meter

A one-line band above the prompt in every Claude Code session on this PC (desktop app Code tab and terminal).

```
Context █░░░░░ 20% 199k/1M │ 5-hour ░░░░░░ 2% (98% left) · Wed 03:00 (4h 15m) │ Weekly ██░░░░ 34% (66% left) · Sun 07:00 (4d 8h)
```

On a narrower window it drops detail to fit: `Ctx █░░░░ 20% │ 5h ░░░░░ 2% · Wed 03:00 (4h 15m) │ Wk ██░░░ 34% · Sun 07:00 (4d 8h)`, then no bars.

| Part | Shows | Source |
| --- | --- | --- |
| Context | tokens used of the model's window, as a bar and % | `$.session.usage().context` (the status line's figures) |
| 5-hour | plan limit % used, % left, reset time and countdown | `rateLimits` `five_hour`, as the last API reply reported it |
| Weekly | the same for the 7-day limit | `rateLimits` `seven_day` |
| Next reset | the nearest reset is in bold | earliest `resetsAt` above |

- Bars go green, amber (70%+), red (90%+) using the theme's own colours, so light and dark mode both work.
- Refreshes after every reply and every 30 seconds (for the countdowns).
- Plan limits only arrive with a reply. In a new session the band shows the last reading from any session, marked "limits as of HH:MM", until this session's first reply. API-key sessions have no plan limits, and the band says so.
- No network calls, no files read, no secrets.

## Switch it off

- Hide for now: click `[-]` on the band (or ctrl+x ctrl+a in a terminal).
- Turn off everywhere: `claude plugin disable usage-meter@HumbleClaudeSkills` (back on: `claude plugin enable usage-meter@HumbleClaudeSkills`).
- Remove: `claude plugin uninstall usage-meter@HumbleClaudeSkills`, then `claude plugin marketplace remove HumbleClaudeSkills`, then delete this folder.


Changes take effect in new sessions (or after `/reload-plugins` in a terminal session).

## Edit it

This folder is the installed copy: edit `hooks/register.tsx`, then start a new session. Check with `claude plugin validate .` and `claude plugin test .`.

## Install

```
/plugin install usage-meter --marketplace harry738/HumbleClaudeSkills
```
