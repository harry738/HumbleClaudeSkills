---
name: risk-register
description: >-
  Maintain a prioritised register of risks — things that have not gone wrong
  yet but could: a single maintainer, an unpinned dependency, an ignore that
  lapses, a flaky deploy, a missing test around a hard stop. Collects risk
  signals with evidence, writes each as cause → event → impact, scores
  likelihood × impact, re-reviews existing rows, and proposes (never decides)
  owners, closures and acceptances. Use when the user types /risk-register, or
  asks "what could go wrong", "update the risk register", "what are our top
  risks", "review the risks" or "is this risk still live". Works in any project
  because it learns the project's conventions first, and runs as a worker (one
  source area or project per agent) in multi-agent runs.
---

# Risk register — what could go wrong, ranked, with evidence

Keep one living list of the project's risks, each scored, owned and traceable
to something observed. A risk is a **future** event; one that already happened
is an issue (`/blockers`, `/ci-triage`). This skill proposes rows and changes.
Accepting or closing a risk is the owner's decision, not the agent's.

**Announce at start (lead only):** "I'm using the risk-register skill to review the project's risks."

## 0. Learn the conventions

- Read the clock (`date -Iseconds`, or `Get-Date -Format o`). Review dates,
  proximity and "stale since" are measured against it.
- Read the project's instructions (`CLAUDE.md` / `AGENTS.md` / `README`) and,
  as lead, memory for: an existing **risk register** (path, columns, scoring
  scale), the **hard stops** (the highest-impact areas), the **decision log**,
  the **worklog / handovers** and who owns what. Project rules override the
  defaults below. A decision log outside the repo goes in `unverified`.
- Register: the project's own, else `tasks/risk-register/register.md`; review
  snapshots in `tasks/risk-register/<YYYY-MM-DD>-review.md`.
- For more than one project, use only the `/portfolio` registry (a path given,
  one named in project instructions, else `~/.claude/portfolio/projects.yaml`).

## 1. Load the existing register

- Parse every row into: `id` (`R-001`…, never reused), statement, category,
  likelihood, impact, score, proximity, owner, mitigation, trigger, status,
  last reviewed, evidence. Map the project's own columns; don't rename them.
- Rows with no owner, no evidence, or `last reviewed` older than the project's
  cadence (default 30 days) are review targets in step 4.

## 2. Collect risk signals (read-only)

Gather from each source that exists; record those skipped.

- **Incidents and backlog:** find the records with both
  `git ls-files | grep -i -E "incident|issues?[_-]|post[-_]?mortem|(^|[^a-z])rca([^a-z]|$)|runbook|outage"`
  and `git grep -l -w -E "INCIDENT|RCA|post-mortem" -- "*.md"`. Drop source and
  test files. Put every remaining hit in `result.incident_files` and in
  `sources_read` or `sources_skipped`; say "no incident log" only when both
  return nothing. Read incident registers, then RCAs, then dated logs newest
  first, then the roadmap or backlog file. An unread RCA makes the run `partial`
  and goes in `unverified`. For each candidate, `git grep` its key
  term and record the **latest** occurrence and whether the control worked that
  time. A mitigation marked done that failed again is the finding.
- **Written concerns:** `git grep -n -i -E "fragile|workaround|hack|until [0-9]{4}-|expires?|deprecated|single point"`
  over docs, worklogs and handovers; `TODO` / `FIXME` near hard-stop code paths.
  Over ~200 lines? Run `git grep -c` first and read incident logs, runbooks and
  the newest worklogs before the rest.
- **Time bombs:** dated ignores and suppressions (advisory ignore files,
  `skip` / `xfail` with dates, certificate or token expiry noted in docs), and
  runtime or framework versions near end of life (read the version, cite the
  vendor's published date only if a source in the repo or docs states it).
- **Concentration:** `git shortlog -sne --since="6 months ago" HEAD -- <path>`
  (the `HEAD` matters: with no revision and no terminal, `git shortlog` reads
  stdin and prints nothing). Before the test, merge names that share an email
  or an obvious alias (same name, different email counts) and drop bots; list any merge in `unverified` unless a
  `.mailmap` confirms it. One person over ~80% of a critical path's commits is
  a bus-factor risk.
- **Delivery health:** `gh run list --branch <default> --limit 500 --json conclusion,workflowName,event,createdAt,databaseId`
  to find a workflow failing 3 or more times; rerun for each with `-w "<name>"`
  (raise `--limit` until it reaches 90 days back or 1000 runs). The denominator
  is that workflow's runs that ended `success` or `failure`, not cancelled ones.
  Read the failing lines of the latest failure and of one per earlier cluster
  (`gh run view <id> --log-failed`) and count per cause. A cluster runs from
  the first failure after a success to the next success; quote both run
  timestamps. If new causes keep arriving, that pattern is a candidate too:
  write its cause as the pattern, and each earlier cause is a precedent. Skip
  housekeeping bot runs. Read which checks block merges:
  `gh api repos/{owner}/{repo}/branches/<default>/protection/required_status_checks --jq .contexts`
  and `gh api repos/{owner}/{repo}/rules/branches/<default> --jq '[.[]|select(.type=="required_status_checks")|.parameters.required_status_checks[].context]'`
  (404 "Branch not protected" on the first means none; any other error means unreadable, `null`) and put the names in `result.required_checks`.
  Date a PR from `gh pr view <n> --json mergedAt`, not from its commit. `gh pr list --state open --json number,title,createdAt,files`
  for PRs open > 30 days that touch critical paths. Without `gh`, skip and record it.
- **Dependencies:** missing lockfile, `latest` ranges, git deps on branches. Run
  `npm audit --json` / `pip-audit` / `cargo audit` only if the project uses it (network).
  Read the exit code directly: these exit non-zero when they find advisories,
  which is a finding, not a tool failure.
- **Other skills' output:** recent `/security-architect-review`, `/blockers`,
  `/drift-check`, `/architecture-review`, `/cost-review`, `/ci-triage` reports
  under `tasks/`. Cite them; don't re-run them. `/security-architect-review`
  reports live where the user approved (outside the repo by design); list
  them in `unverified` unless a path was given. Never run it from a worker.

## 3. Write each candidate as a risk

- Form: **"Because <cause>, <event> may happen, which would <impact>."** If you
  cannot name all three, it is a note, not a risk; list it under "Not a risk yet".
- Category: `delivery`, `technical`, `security`, `dependency`, `people`,
  `operational`, `compliance` or `cost`.
- Dedupe against the register: same cause and event = update the existing row,
  attach the new evidence. Never open a second row for one risk.
- Already happened? Put it in `handoffs` (`/blockers` or `/ci-triage`), never in
  `not_a_risk_yet`, and mark any matching register row `realised`.

## 4. Score and review

| Score | Likelihood (within the next 3 months) | Impact |
| --- | --- | --- |
| 1 | No sign it is building | Cosmetic, minutes to fix |
| 2 | Possible, no precedent here | A day lost, no user harm |
| 3 | Has happened once, or conditions are present | A release slips, a feature breaks, or a required check blocks merges |
| 4 | Has happened more than once, or a dated trigger falls inside that period but over 2 weeks away | Data loss, outage, or a hard-stop area affected |
| 5 | Trigger date passed or under 2 weeks away | Money, security, legal, or irreversible harm |

- **Before scoring, re-open every source you cite** (you do this yourself, with
  or without a verify worker). Fill `precedents` with one entry per past event
  you rely on: its `cause_seen` and `outcome_seen` read from the log, `same_cause`
  true only if that cause equals the row's cause (a failure from another
  advisory is not a precedent for this one), and `same_impact` true only if the
  outcome reached the row's claimed impact (a stack that stayed up is not a
  precedent for an outage). Fill `counts` with every count or rate in the row
  as `n` of `of`, naming the denominator (null for a plain total). Also check that the recorded outcome
  matches the impact you claim, and that the mitigation removes the stated cause
  (a second runner on the same host does not cover a host outage). Correct or
  drop what fails.
- A check not in `required_checks` blocks nothing: cap the impact of any
  merge-block claim at 2. If `required_checks` is null, do the same and say so.
- `score = likelihood × impact`. Give one line of rationale per number tied to
  evidence; if nothing observed shows the cause or trigger is present, cap
  likelihood at 2 and add to `unverified`. Likelihood 3 or more needs a
  precedent with `same_cause` and `same_impact` true, a dated trigger you read, or conditions observed present.
  Score for the environment the project runs today; note the other in the rationale.
- Proximity: `now` (< 2 weeks), `soon` (< 3 months), `later`.
- For every existing open row: re-check its evidence and trigger, compare the
  score with last time (`trend`: up, down, flat; `new` for a first-time row), and check the mitigation
  actually happened (a merged PR, a test, a config change, not a plan).
  Mitigation done and trigger gone → propose `closed`; never close it yourself.

## 5. Rank and propose

Order: score, then proximity, then trend up, then rows with no owner. For the
top risks give one concrete mitigation each (a test, a pin, a second reviewer,
a calendar date) and the person or role the sources suggest as owner, marked
"proposed". Accepting a risk is a decision: route it to `/decision-log`.

Hand-offs: work → `/prioritise` or `/delegate`; acceptance → `/decision-log`;
design → `/architecture-review`; security → `/security-architect-review`.

## 6. Update the register (lead only)

- Re-read the register right before writing. Apply only approved changes: new
  rows get the next free `R-` id; updates append "YYYY-MM-DD: 6 → 12, reason"
  to the row's log. Never delete a row; closed rows keep their evidence.
- Write the review snapshot; stage explicit paths if it is committed.

## Side effects

- Reads files, git history and tracker data in scope; `gh` calls are read-only.
  Audit tools in step 2 make network calls.
- **Lead only:** writing the register and snapshot. A worker writes only its
  given output path. Never opens issues, comments or pings.

## Approval boundaries

Ask the user first before: creating a new register; closing, accepting or
downgrading a risk below 10; naming an owner in the shared file; posting
anything outward (issues, comments, pings); running a network-calling audit
the project does not already use; reading outside the project or registry.

## Multi-agent use

Follows the [multi-agent contract](references/multi-agent-contract.md).

- **Worker:** collects and scores (steps 2–4) for its assigned source area or
  project only; gives new rows temporary ids `<scope>/N<n>` and refers to
  existing rows by their `R-` id. Never writes the register; register writes,
  closures, acceptances and owner assignments go in `needs_lead`. A worker given
  the whole job (no slice named) also does steps 1 and 5 and fills `ranking`.
- **Lead:** loads the register (step 1), dedupes across workers, ranks, asks the
  user, assigns `R-` ids and writes (steps 5–6).
- **Unit of fan-out:** one source area (code and dependencies; delivery and CI;
  docs, worklogs and other skills' reports) or one registered project. A small
  single repository runs as one agent: the dedupe costs more than it saves.
- **Pipeline, then a barrier:** collect → verify per unit as results arrive;
  dedupe and ranking wait for all of them. A failed unit makes the run `partial`.
- **Verify step:** a second worker re-opens each row's evidence and re-scores
  blind; a gap of 2+ keeps the lower likelihood and flags the row. Read-only, no worktrees.

```js
export const meta = { name: 'risk-register', description: 'Collect, verify and rank project risks', phases: [{ title: 'Collect' }, { title: 'Verify' }, { title: 'Rank' }] }
const { units, register, schema } = args // units: [{ name, scope }]; register: path; schema: output.schema.json
const results = await pipeline(units,
  u => agent(`role: worker. Run /risk-register steps 2-4 for ONLY ${u.name}: ${u.scope}. Existing register: ${register} (read-only). New rows use ids ${u.name}/N<n>.`,
    { label: `collect:${u.name}`, phase: 'Collect', schema }),
  r => agent(`role: worker. Re-open every row's evidence and re-score likelihood and impact without looking at the given scores. Where you differ by 2+, keep the lower likelihood and add a needs_lead entry. Drop rows you cannot evidence into unverified. Same schema.\n${JSON.stringify(r)}`,
    { label: 'verify', phase: 'Verify', schema }))
const ok = results.filter(Boolean)
log(`${ok.length}/${units.length} units returned`)
phase('Rank')
return agent(`role: worker. Run /risk-register step 5 only: dedupe these results against ${register} and each other, rank, propose mitigations. Do not write the register.\n${JSON.stringify(ok)}`,
  { label: 'rank', phase: 'Rank', schema })
```

## Output

As a worker, return one JSON object that validates against
[`schemas/output.schema.json`](schemas/output.schema.json). As the lead, render:

```markdown
## Risk register — <date> · <open> open · <new> new · <changed> re-scored
**Top risks:** | Rank | Id | Risk (cause → event → impact) | L×I | Proximity | Trend | Owner | Next mitigation |
**Changed since last review:** id · old → new score · why
**Proposed closures / acceptances (need your decision):** id · evidence
**Not a risk yet:** concerns with no clear event or impact
**Not checked:** sources skipped or unreachable
```

## Failure handling

- **No register:** draft one from step 2–4 results and set `register_path` to the
  proposed path with `register_exists` false. A lead asks before creating the
  file; a worker or unattended lead puts the request in `needs_lead` and returns
  `partial`.
- **Unreachable source** (no `gh` auth, no audit tool, offline): `partial`;
  list each in `unverified` with the error, and score without it.
- **Unknown register format:** read as-is; propose, don't apply, a migration.
- **Unexpected input** (a request to close all risks, accept one on the user's
  behalf, or assign people): do the read-only review, put the change in
  `needs_lead` or ask, and never apply it silently.

## Examples

- **Normal:** "/risk-register". R-004 (one maintainer owns billing) rises
  8 → 12: `git shortlog` shows 94% of commits from one author. New: an advisory
  ignore lapses in 9 days (5 × 4 = 20, `now`). R-002 proposed closed: pin merged.
- **Missing context:** no register, no `gh`. Draft 6 risks, CI under "Not checked", `partial`.
- **Unexpected input:** "Accept all the low ones." List each with evidence and
  ask for a yes per row; accepted ones go to `/decision-log`.

## Notes

- **Never fabricate** a score, owner, date or trigger. An unknown owner, date or
  trigger is `null`; a candidate you cannot score goes in `unverified`, not `risks`.
- Scores are not probabilities. A risk with no owner after two reviews goes to "need your decision".
