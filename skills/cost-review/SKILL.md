---
name: cost-review
description: >-
  Review the AI and infrastructure usage data that is actually available: LLM
  spend tables or logs the project keeps, provider billing exports the user has
  downloaded, CI minutes, and cloud cost reports. Totals spend per period,
  category and project, checks it against stated budgets, flags spikes, idle
  resources, double counting and untracked spend, and proposes savings with the
  arithmetic shown. Use when the user types /cost-review, or asks "what are we
  spending", "why did the AI bill jump", "are we over budget", "how many CI
  minutes did we burn" or "where can we cut cost". Read-only, and it never
  guesses a number it cannot see. Works in any project because it learns the
  project's conventions first, and runs as a worker (one data source per agent)
  in multi-agent runs.
---

# Cost review — what was spent, against what budget, and why

Answer three questions from data, not memory: **what did we spend, is it within
budget, and what changed?** Every figure carries its source and period. A figure
you cannot point to is not a figure: it goes in `unverified`. This skill reports
and recommends. It never changes a plan, a limit, a resource or a key.

**Announce at start:** "I'm using the cost-review skill to review the usage data we can reach."

## 0. Learn the conventions

- Read the clock in UTC (`date -u +%FT%TZ`; PowerShell
  `(Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')`)
  and use it as `as_of`. The review period (default: this calendar month to date,
  plus last month for comparison) is computed from it.
- Read the project's instructions (`CLAUDE.md` / `AGENTS.md` / `README`) and
  memory (skip any path the run forbids; note it in `unverified`) for: **budgets or spend caps** (per provider, per month, per agent
  run), the **reporting currency**, where the project **records its own spend**
  (a table such as `llm_usage`, a usage log, a metrics endpoint), which
  **providers and accounts** are in use, and **who owns billing**. If the
  statements disagree, list every value with `file:line`, rank code defaults and
  the env example above prose, and raise a `budget-conflict` anomaly.
- If the user asks for more than this repository, use the **project registry**
  `/portfolio` reads (a path given, one named in project instructions, else
  `~/.claude/portfolio/projects.yaml`). Never review a project not listed in it.
- Artifacts go in `tasks/cost-review/<YYYY-MM-DD>-cost-review.md` unless the project says otherwise.

## 1. Inventory the sources

List every candidate and mark each one: `reachable`; `needs-approval` (the user
could allow it); `excluded` (exists, but this run's instructions forbid it, so
do not ask); `unreachable` (tried, error seen); or `absent`.

- **In-project records:** spend or token tables (query read-only with the
  project's own DB client), usage logs, budget-guard settings. Find them with
  `git grep -n -i -E "spend|cost|usage|tokens|budget"` over config and schema.
- **Figures quoted in committed prose** (logs, plans, README, handovers):
  `git grep -n -i -E '(\$|£|€) ?[0-9]|\b(USD|EUR|GBP)\b' -- '*.md' '*.txt' '*.yaml' '*.yml'`
  (single quotes: in double quotes bash rewrites `$[`). That returns hundreds of
  lines, so pipe it through `grep -i -E "spend|spent|used|left|remaining|credit|burn|per day|/day|MTD|budget|cap"`.
  Date each hit from its text, its file name or `git log -1 --format=%cs -- <file>`,
  and open the newest first. Make each amount spent a `low` line item
  (source `kind` `project-record`) with its `file:line` and the period the text
  states (null if none, with `stated_on` set to the file's date), never as the
  current total.
- **Exports the user supplied:** CSV/JSON billing exports from an LLM provider,
  cloud console or SaaS invoice, at a path the user named.
- **CI usage:** `gh run list --limit 1000 --created ">=<period start>" --json databaseId,workflowName,startedAt,updatedAt,conclusion,attempt`
  gives run counts and wall time (`updatedAt − startedAt`). Wall time includes
  queueing, so it is never usage or capacity: label it "elapsed including
  queue", `low`. Runner minutes are the sum over jobs of `completed_at − started_at`
  from `gh api "repos/{owner}/{repo}/actions/runs/<id>/jobs?per_page=100" --jq '[.jobs[]|select(.completed_at)|((.completed_at|fromdate)-(.started_at|fromdate))]|add/60'`.
  Read them for the 20 longest runs plus an even sample of at least 30 others,
  and report the measured ratio and sample size in `evidence`. If the wall total
  exceeds runners × minutes in the period, it is queue time. Job `labels` and
  `runner_name` separate self-hosted from hosted minutes (check `gh variable list`
  for `runs-on`); only hosted minutes bill, and the host's billing endpoint needs
  admin rights, so mark exact billing `needs-approval` or `absent`. Count
  `failure` and `timed_out` as failed, and name any other conclusion separately.
  Set `period_start` and `period_end` from the oldest and newest run actually
  returned, not the bounds you asked for. If the row count equals `--limit`, halve the period
  (`--created "<start>..<middle>"`, then the rest), keep halving any piece that
  still equals the limit, merge by `databaseId`, and report a gap only for a
  single day that hits it. Newest run well before `as_of`: put "no runs, or
  clone/auth cutoff" in `unverified`.
- **Cloud CLIs, if installed and signed in:** `aws ce get-cost-and-usage`
  (Cost Explorer charges per request), `az consumption usage list`, and for GCP
  a BigQuery query over the billing export if one is set up (`gcloud billing`
  lists accounts and links, not costs). Every one is an external call on the
  user's account, so all are `needs-approval`.
- **Agent session cost:** only the user can run `/cost` (current session only). Ask; do not estimate.

## 2. Collect, per source

For each reachable source record: coverage start and end, granularity (per
call, day, month), currency, and the raw rows or the exact query used. Keep
quantities (tokens, minutes, GB-hours) beside amounts. Never convert currency
without a rate from a source; report each currency separately otherwise. A
source that covers only part of the period is reported with its gap, never
scaled up to "estimate" the rest.

## 3. Normalise into line items

One row per source × service × project × period: `category` (`ai`, `ci`,
`infra`, `saas`, `other`), `service` (model, runner, instance type), `amount`,
`quantity` + `unit`, and `confidence` (`high` = invoice or provider export,
`medium` = project's own records, `low` = quoted in prose, or derived from counts
× a published price, with the price and its date cited). When only a quantity is
known, leave `amount` null here and in `totals`, and total `quantity` + `unit`
(and `previous_quantity` for the comparison period).

## 4. Reconcile and check

- **Overlap between sources:** the same spend often appears twice (provider
  export and the app's own table). Count it once: the provider figure is the
  total, the app's rows are detail. If the provider is higher, the gap is an
  `untracked-spend` anomaly; if the app's records are higher, flag the gap as a
  `coverage-gap` to explain. Raise `double-count` only when one source sums the
  same spend twice (or a report added both sources).
- **Budgets:** for each stated cap, spent so far, percent used, and the
  month-end projection, labelled as one, with its formula. A cap set in code or
  config outranks prose (step 0), but a seeded default is not a live value: read
  the live row if reachable, else say so in `reason`. For every cap found only in
  prose, search all source for the constant before listing it
  (`git grep -n -i -E "(budget|cap|stop|limit)[a-z_]*usd|usd[a-z_]*(budget|cap|limit)" -- . ":!*.md"`);
  if none is found, `limit` is null and the prose figure goes in `reason`. Before
  calling a spend pool separate from the main ledger, open the code that writes
  its spend and cite the line. A rate (burn per day) goes in the budget's
  `burn_rate`, never in `line_items`. Among prose statements of one cap or prepaid
  balance the newest dated wins: list older ones in `reason` as superseded, and
  raise `budget-conflict` if the limit differs. `spent_as_of` is the date the
  spent figure was stated; if that is before the review period, leave
  `percent_used` and `projection` null, give the old figure, percentage and date
  in `reason`, and put it in the headline if it was over 80%.
- **Anomalies:** day-over-day or month-over-month jumps above 50% (or the
  project's threshold), a new service or model with no prior rows, resources
  with spend but no recent use (a runner with zero jobs, an idle database),
  failed or retried runs that still billed, and gaps in coverage.

## 5. Recommend and hand over

Each opportunity states the action, the saving with its arithmetic ("move
summarisation from model A to B: 1.2M tokens × (price A − price B) = 14 USD per
month"), the source of every price, and the risk (quality, latency, lost
redundancy). Rank by saving × confidence. Do not apply any of them.

Hand-offs: ranking savings into work → `/prioritise`. A cost risk not yet
realised → `/risk-register`. A recurring overspend pattern → `/kaizen`. Agreeing
a new budget → `/decision-log` after the user decides. CI waste from failing
jobs → `/ci-triage`.

## Side effects

- Reads files, git history and read-only queries against the project's own
  stores; `gh` calls are read-only with the user's existing auth.
- Cloud billing CLIs are external calls on the user's account, some billed per
  request: only after approval (below).
- **Lead only:** writing `tasks/cost-review/<date>-cost-review.md`. A worker
  writes only the output path it was given, or nothing.
- It never changes plans, quotas, budgets, keys, settings or resources, and
  never posts or emails the report.

## Approval boundaries

Ask the user first before:

- Calling any billing API or cloud CLI, naming the account and any per-call fee.
- Reading an export or project outside the current repository or registry.
- Writing cost figures anywhere shared (a worklog, a channel, a dashboard).
- Any action from step 5: downgrading a model, stopping a resource, changing a cap.

## Multi-agent use

Follows the [multi-agent contract](references/multi-agent-contract.md).

- **Worker:** only the source (or project) it was given; runs steps 1–3 for it,
  returns `sources` and `line_items` with `evidence_refs`. If it holds every
  reachable source (or was given the whole job) it also fills `totals`,
  `budgets` (`spent` null when unknown, with `reason`), `anomalies` and
  `opportunities`; a fan-out worker leaves those empty. Approvals, and every
  question the lead would ask the user (which export, whether to record a
  budget), go in `needs_lead`; a worker never asks.
- **Lead:** owns the source list, approvals, step 4–5 reconciliation, the
  report file and every question to the user.
- **Unit of fan-out:** one data source (provider export, spend table, CI host,
  cloud account) per worker; per project when reviewing a portfolio. With one
  or two sources, run as a single agent.
- **Pipeline, then a barrier:** collect and verify are pipelined per source;
  reconciliation needs every source together, because double counting is only
  visible across them. A failed source makes the run `partial`.
- **Verify step:** a second worker re-runs each query or re-sums each export and
  checks the totals match to the cent; mismatches are downgraded to `low` or
  moved to `unverified`. All agents are read-only, so no worktrees.

```js
export const meta = { name: 'cost-review', description: 'Review AI and infrastructure usage data', phases: [{ title: 'Collect' }, { title: 'Verify' }, { title: 'Reconcile' }] }
const { sources, period, schema } = args // sources: [{ name, kind, location }] the lead approved; schema: cost-review output.schema.json
const results = await pipeline(sources,
  s => agent(`role: worker. Run /cost-review steps 0-3 for ONLY source ${s.name} (${s.kind}) at ${s.location}, period ${period}. Read-only. No billing API calls unless listed as approved.`,
    { label: `collect:${s.name}`, phase: 'Collect', schema }),
  r => agent(`role: worker. Re-run every query or re-sum every export behind these line items. Downgrade or move to unverified anything that does not match. Return the same schema.\n${JSON.stringify(r)}`,
    { label: `verify:${r?.result?.sources?.[0]?.name ?? 'source'}`, phase: 'Verify', schema }))
const ok = results.filter(Boolean)
log(`${ok.length}/${sources.length} sources returned`)
phase('Reconcile')
return agent(`role: worker. Run /cost-review steps 4-5 only (dedupe, budgets, anomalies, savings) over these verified results. Do not re-collect. Missing sources go in unverified.\n${JSON.stringify(ok)}`,
  { label: 'reconcile', phase: 'Reconcile', schema })
```

## Output

As a worker, return one JSON object that validates against
[`schemas/output.schema.json`](schemas/output.schema.json). As the lead, render
it as markdown:

```markdown
## Cost review — <period> · as of <date> · <n> sources (<unreachable> not reached)
**Headline:** <total per currency> · <change vs last period> · <budgets at risk>
| Category | Service | Project | Amount | Quantity | Source | Confidence |
**Budgets:** cap · spent · % · month-end projection (formula)
**Anomalies:** kind · what · amount · evidence
**Savings:** action · saving (arithmetic) · risk · confidence
**Not covered:** sources unreachable, excluded, needing approval, or with coverage gaps
```

## Failure handling

- **No usage data at all** (after the prose search in step 1): say so, list where
  you looked, and ask which export or table to use (a worker puts that question in `needs_lead`). Return
  `blocked`; never fill the table with estimates.
- **Unreachable, unauthorised or excluded source:** `partial`; list it in `unverified`
  with the error or the rule that excluded it, and carry on with the rest.
- **No budget stated:** report spend and trend only; the lead asks whether to
  record one (that is `/decision-log`, not this skill).
- **Unexpected input** (a request to cut a resource, rotate a key, or read
  another team's account): don't act; name it, put it in `needs_lead`, and
  finish the read-only review.

## Examples

- **Normal:** "/cost-review". The app's spend table shows 212 USD of LLM calls
  this month against a 300 USD cap; the provider export shows 241 USD, so 29 USD
  is `untracked-spend` (a script bypassing the logger). CI wall time doubled
  after a matrix change. Top saving: move a classifier to a cheaper model, with
  the per-token arithmetic and a quality risk noted.
- **Missing context:** no exports, no `gh` auth, no budget. Report the spend table only; list the rest under "Not covered", `partial`.
- **Unexpected input:** "/cost-review and shut down anything idle." Review and
  list idle resources with evidence, then ask before touching any of them.

## Notes

- **Never fabricate** a price, rate or total. Cite the price page and its date,
  or leave the figure `null`.
- Never put account ids, keys or client invoice detail in the report.
