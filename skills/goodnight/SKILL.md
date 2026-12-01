---
name: goodnight
description: End-of-session wind-down. Use when the user types /goodnight or says they're closing the session for the day. Commits outstanding work to the current branch (never main), pushes it, writes the day's worklog entry if the project keeps one, and leaves a short tidy-up summary so tomorrow's /goodmorning can pick up cleanly. Works in any project — it adapts to that project's conventions rather than assuming a fixed setup.
---

# Goodnight — end-of-session wind-down

The write side of the day: the counterpart to /goodmorning. Run the steps in
order. **Stop and ask the user** at any rail that trips — never push through a
hard stop just to "get it committed."

**Announce at start:** "I'm using the goodnight skill to wind down the session."

## 0. Read the clock, learn the conventions

- Get today's date and time from the system (`date`, or `Get-Date` on Windows).
  Don't trust your own sense of the date; the worklog entry is filed under it.
- Read the project's instructions (`CLAUDE.md` / `AGENTS.md` / `README`) and any
  project memory for: the **test command(s)**, **commit message conventions**,
  **protected branches**, **settings that must never reach a commit** (e.g. a
  live/production flag), a **daily log / journal / worklog** convention (path +
  format), and any **handoff** convention (a reviewer or partner who reads the
  log). Project rules override the defaults below.

## 1. Survey

- `git status --short` and `git --no-pager diff --stat` — everything uncommitted
  or untracked.
- If the tree is clean, skip to step 5 (still write the log and the summary).

## 2. Safety rails (HARD STOPS — ask before going on if any trip)

- **Branch, not the default branch.** If on `main`/`master` (or any branch the
  project marks protected), do NOT commit. Say so and offer to create a branch.
- **No secrets.** Scan the diff for API keys, tokens, passwords, private keys,
  or a tracked `.env`. If found, unstage and warn — do not commit.
- **No forbidden settings.** If the project names a value that must never be
  committed (e.g. a live-trading or production flag), grep the diff for it.
- **Look before you stage.** Read the diff. Stage explicit paths, not
  `git add -A`. If a change looks accidental, destructive, or unrelated (a
  deleted test, a weakened check, someone else's work), surface it instead of
  sweeping it in.

## 3. Verify green

- Run the project's test command (from step 0). If the diff touches a second
  language/service with its own suite, run that too.
- Read the exit code directly, not through a pipe.
- If tests fail: report the failures and ask whether to make a clearly labelled
  WIP commit or stop. Default to **not** committing broken work silently.

## 4. Commit + push

- Follow the project's commit conventions. Otherwise use conventional prefixes
  (`feat:`, `fix:`, `docs:`, `chore:`), with a body saying what changed and why.
- One commit if the work is one logical unit; split unrelated concerns.
- Add any co-author trailer the session's attribution instructions give.
- `git push` to the current branch (`git push -u origin HEAD` if it has no
  upstream yet). `--force-with-lease` only on a branch you own that nobody else
  uses — never on the default or a shared branch.

## 5. Worklog entry

- If the project keeps a daily log/journal (found in step 0), write today's
  entry in its format. Without a set format, use: **TL;DR / Shipped / Open &
  blockers / Decisions / Next**.
- Keep it high-level: what shipped, what's blocked and on whom, decisions made,
  where to restart. Link rather than re-explain.
- If today's file already exists (another person, session, or cron may have
  written it), **append** under the right sections — never overwrite others'
  lines. Re-read it right before writing.
- If the project has no log convention, or the log location isn't reachable
  from this machine, skip this step and say so in the summary — don't fail the
  wind-down.

## 6. Tidy-up summary for tomorrow

Print a short report, a handful of lines:
- **Committed:** hash + one line each, and confirmation the push landed.
- **Still open:** work deliberately left uncommitted, failing tests, any
  TODO/FIXME touched today.
- **Loose ends:** scratch files, a half-done refactor, anything to pick up
  first thing.
- **Waiting on others:** decisions or reviews blocking the next step.

Goal: the user closes the laptop knowing nothing is lost and exactly where to
restart.

## Notes

- **Never fabricate.** Don't report a push, a test result, or a log entry you
  didn't actually see succeed. If a step was skipped, say which and why.
- **Don't start new work.** This is a wind-down. Fixes found along the way go
  in "Loose ends", not into tonight's commit.