# Cost Review

[Skills guide](README.md) · [Skill file](../../skills/cost-review/SKILL.md) · [Multi-agent contract](../multi-agent-contract.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/cost-review`, or "what are we spending?", "why did the AI bill jump?" |
| **Purpose** | Total AI, CI and infrastructure spend from the data you can actually reach, check it against budgets, flag anomalies and propose savings with the arithmetic shown |
| **Changes** | Nothing outside its own report. It writes `tasks/cost-review/<date>-cost-review.md` (lead only) |
| **Stops when** | It would call a billing API or cloud CLI, read outside the repository or registry, share figures, or act on a saving. It asks you first |
| **Never** | Estimates a figure it cannot see, converts currency without a sourced rate, or changes a plan, cap, key or resource |
| **Pairs with** | /prioritise (rank savings), /risk-register (cost risks), /kaizen (recurring overspend), /ci-triage (failing jobs that bill), /decision-log (record a budget) |
| **Multi-agent role** | Worker per data source (collect and normalise; questions go in `needs_lead`). Lead reconciles, checks budgets and reports |

## The steps

```mermaid
flowchart TD
    A["0 · Clock + conventions<br/>budgets, currency, spend records, billing owner"] --> B["1 · Inventory sources<br/>project records · figures quoted in docs · exports · CI · cloud"]
    B --> C{"Any data reachable?"}
    C -->|No| X(["Blocked: ask which export or table to use"])
    C -->|Yes| D{"Source needs a billing API call?"}
    D -->|Yes| Y(["Ask you first<br/>account + per-call fee"])
    D -->|No| E["2 · Collect per source<br/>coverage, granularity, currency"]
    Y -->|Approved| E
    E --> F["3 · Normalise<br/>line items with confidence"]
    F --> G["4 · Reconcile + check<br/>double counts · budgets · anomalies"]
    G --> H["5 · Savings<br/>action · arithmetic · risk"]
    H --> R["Report + hand-offs"]
    classDef step fill:#e0f2fe,stroke:#0284c7,color:#075985
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef stop fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    class A,B,E,F,G,H,R step
    class C,D gate
    class X,Y stop
```

## What it checks

| Check | Flags |
| --- | --- |
| Overlap and double counting | The same spend in two sources is counted once, using the provider figure. A higher provider figure means untracked spend; a source that sums the same spend twice is double counting |
| Budgets | Spent, percent used, and a month-end projection labelled as a projection, with its formula |
| Spikes | Jumps above 50% (or your threshold) against the previous period |
| Budget conflicts | Caps that disagree between documents are all listed with `file:line`; code defaults and the env example outrank prose |
| Idle resources | Spend with no recent use, such as a runner with zero jobs |
| Coverage gaps | Sources that cover only part of the period. Gaps are reported, never scaled up |

## In a multi-agent run

- A single worker holding every source fills totals, budgets and anomalies too.
  Otherwise one worker per data source (provider export, spend table, CI host, cloud
  account) collects and normalises line items.
- A second worker re-runs each query or re-sums each export as results arrive
  (pipeline). Reconciliation waits for every source (barrier), because double
  counting only shows across sources.
- A source that cannot be reached makes the run `partial`. Every agent is
  read-only, so no worktrees are needed. Only the lead approves billing calls,
  writes the report or asks you anything.
- Output validates against
  [`schemas/output.schema.json`](../../skills/cost-review/schemas/output.schema.json).

## Tips

- Figures quoted in committed logs, plans and YAML count as `low`-confidence sources when the ledger is a database the run cannot query. Among prose statements of a cap or balance the newest dated one wins; older ones are listed as superseded, and a budget's `spent_as_of` says how old its figure is.
- CI wall time includes queueing, so it is reported as "elapsed including queue". Runner minutes are summed from job times on a sample of runs.
- A cap found only in prose is searched for in code first; a stated burn rate goes in the budget's `burn_rate`.
- State budgets and the reporting currency in `CLAUDE.md`. Step 0 reads them.
- Drop provider billing exports in a known folder and name it. Invoices beat
  derived estimates every time.
