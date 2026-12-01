---
name: goodmorning
description: Start-of-day daily brief. Use when the user types /goodmorning, or asks for a catch-up, daily brief, "what did we do", or "where are we" at the start of a session. Reloads recent work, current state, and priority-ranked blockers from whatever context the project keeps (worklog/journal, git, handoff notes, live health), then asks what to add to today's priorities. Works in any project — it adapts to that project's conventions rather than assuming a fixed setup.
---

# Goodmorning — daily brief

A start-of-day context reload. **Read-only: this is a briefing, not a work
session.** Don't fix, commit, merge, deploy, or otherwise act on anything you
find — surface it, then let the user decide. (A natural follow-on request from
them is fine; just don't fold action into the brief itself.)

**Announce at start:** "I'm using the goodmorning skill to pull together today's brief."

## 0a. Read the clock

Get today's date and time from the system (\`date\`, or \`Get-Date\` on Windows)
before anything else. Don't trust your own sense of the date: a resumed
session doesn't know how long it was asleep. "Yesterday", "last session" and
"today's window" all depend on this.

## 0. Learn this project's conventions first

This skill is project-agnostic — it does NOT assume a fixed vault, teammate,
or dashboard. Before gathering, spend a moment learning how *this* project
keeps its context, so the brief pulls from real sources instead of guessing:

- Read the project's instructions (\`CLAUDE.md\` / \`AGENTS.md\` / \`README\`) and
  any project memory for: a **daily log / journal / worklog** convention, a
  **handoff / review / inbox** convention (a planning partner, reviewer, or
  shared knowledge base the project hands work to), and how the project's
  **running state** is checked (a health endpoint, a launch/compose config, a
  status command).
- If the project documents none of these, that's fine — fall back to the
  universal sources (git history, recent session memory) and say so in the
  brief. A project with no journal still gets a useful brief.

## 1. Gather context

Pull from whichever of these the project actually has. Degrade gracefully — if
a source is missing or unreachable, note it in one line and move on; never fail
the whole brief over one source.

- **Most recent worklog / journal entry** — if the project keeps one (found in
  step 0), read the latest entry in full; it's the primary "what did we do"
  source. Find it by date, and don't assume it's literally yesterday's —
  weekends and gaps happen; a 3-day-old entry is still "the last session."
- **Handoff / review inbox** — if the project uses one, scan newest-first for
  replies that came back (and haven't been picked up) or new asks directed at
  you. This is a lightweight scan for the brief; if something needs real
  follow-through, that's a separate action the user can request.
- **Git state** — \`git status --short\` (leftover uncommitted work),
  \`git log --oneline -5\`, and (if there's a remote) \`git fetch --all --prune\` then
  \`git log --oneline HEAD..@{u}\` — did anything land upstream since the last
  session that the worklog doesn't mention yet?
- **Running state** — a quick, cheap check only, not an audit: hit the health
  endpoint / run the status command / \`docker compose ps\` if the project has
  one. If there's no running service, or you can't reach it from here, say so
  in a line and move on.
- **Test baseline** — do NOT re-run the suite as a default step; it's redundant
  with the last commit's own verification and slows the brief. Run it only if
  the git check surfaced something uncommitted or otherwise surprising.

## 2. Present the brief

Fixed shape, in this order. Keep each section tight — the whole thing should
read in well under a minute.

### TL;DR
One or two sentences: what shipped last session, and the single most important
thing to know before starting today.

### Last session, in brief
The headline items from the worklog's own "what shipped" (condensed further if
long) — or, if there's no worklog, from recent git history. Bullet them; link
back rather than re-explaining each in full.

### Current state
- **Running system:** up/healthy or degraded (from the health check), or "no
  running service / couldn't reach it from here."
- **Repo:** branch, clean or dirty, in sync with or ahead/behind its remote.
- **Anything that came back from a teammate/reviewer overnight** — surface the
  actual content of the reply, not just "they replied"; the user shouldn't have
  to go read it themselves for the headline.

### Blockers — priority order
**Rank, don't just list.** In this order:
1. **Time / calendar-gated** — anything tied to a specific window (a market
   open, a scheduled run, an expiring approval, a meeting) that will be missed
   or go stale if not acted on today. If the gated event isn't today, say so
   plainly ("tomorrow, not today").
2. **Blocking the user specifically** — a decision, approval, or ratification
   only they can make, where work is otherwise stuck waiting.
3. **Standing / optional** — parked items, deferred hardening, nice-to-haves.
   Mention briefly; don't let these crowd out 1 and 2.

For each: what it is, why it blocks (or that it's just standing), and the
one-line next action if there's an obvious one.

### Today's likely priorities
A short, ranked suggestion — inferred from the blockers plus any open/pending
decisions in the worklog. Frame it as "here's what I'd tackle first," not a
committed plan; invite the user to redirect. If it's a genuinely light day
(everything shipped, the big thing is gated to later), say that honestly rather
than manufacturing busywork.

## 3. Ask what to add

Close every brief with an explicit, open invitation — this is the one point
where the brief expects a reply rather than just informing:

> "Anything you want to add to today's priorities before we start?"

Wait for the answer before moving into work. Once the brief + this question are
delivered, the skill's job (context reload) is done; if the user adds
something, treat it as a normal new request from there.

## Notes

- **Read side of the day.** This is the counterpart to any end-of-session
  wind-down / handoff the project uses: goodmorning reloads what the last
  session left behind and surfaces anything an inbox would otherwise need a
  separate check for.
- **A note is a report about the thing, not the thing.** A worklog that says
  "deployed" or "merged" is a claim. Where a cheap check exists (git log, the
  health endpoint), let the check win, and point out any mismatch in the brief.
- **Never fabricate.** Don't invent a teammate's reply, a health result, or a
  worklog entry you didn't actually read. If you can't reach a source, say so.
- **Don't stalely mislead.** If the most recent worklog is days old (a real
  gap, not just a quiet weekend), flag it as old rather than presenting it as
  current.
