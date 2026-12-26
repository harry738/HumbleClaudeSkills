# Skills guide

[Back to the repository](../../README.md) · [GoodMorning](goodmorning.md) · [GoodNight](goodnight.md) · [Handover](handover.md) · [Weekend Sprint](weekend-sprint.md) · [Security Architect Review](security-architect-review.md) · [Model Router](model-router.md) · [Decision Paper](decision-paper.md) · [Articulation Check](articulation-check.md)

![The six skills](../images/skills-gallery.svg)

## At a glance

| Skill | Run it with | What you get | Changes things? | Page |
| --- | --- | --- | --- | --- |
| GoodMorning | `/goodmorning` | A ranked brief of where the project stands | No (read-only brief) | [Guide](goodmorning.md) |
| GoodNight | `/goodnight` | Verified commit, push, worklog and a tidy-up note | Yes: git and worklog | [Guide](goodnight.md) |
| Handover | `/handover` | A self-contained file a partner can act on cold | Yes: handover files | [Guide](handover.md) |
| Weekend Sprint | `/weekend-sprint` | PRs, a sprint log and a judgement log | Yes: branches and PRs | [Guide](weekend-sprint.md) |
| Security Architect Review | `/security-architect-review` | Evidence-backed findings and a roadmap | Only with approval | [Guide](security-architect-review.md) |
| Model Router | automatic (ControlDash) | The right model tier for each subagent | No | [Guide](model-router.md) |
| Decision Paper | `/decision-paper` | A decision paper and a source register | Only the files you ask for | [Guide](decision-paper.md) |
| Articulation Check | `/articulation-check` | A verdict and a findings table with severity | No | [Guide](articulation-check.md) |

## Multi-agent skills

These 32 skills follow the [multi-agent contract](../multi-agent-contract.md): run them yourself, or as workers in a Workflow script.

| Skill | Run it with | Purpose | Page |
| --- | --- | --- | --- |
| Checkpoint | `/checkpoint` | Save working context before switching or compacting | [Guide](checkpoint.md) |
| Resume | `/resume` | Recover an interrupted task from saved context | [Guide](resume.md) |
| Context Audit | `/context-audit` | Find conflicting or stale project instructions | [Guide](context-audit.md) |
| Portfolio | `/portfolio` | Consolidate status across explicitly registered projects | [Guide](portfolio.md) |
| Switch Project | `/switch-project` | Checkpoint the current project and prepare context for the next | [Guide](switch-project.md) |
| Prioritise | `/prioritise` | Rank tasks by urgency, value, risk and dependencies | [Guide](prioritise.md) |
| Roadmap | `/roadmap` | Compare roadmap commitments with implementation | [Guide](roadmap.md) |
| Blockers | `/blockers` | Identify cross-project dependencies and decisions | [Guide](blockers.md) |
| Weekly Review | `/weekly-review` | Summarise progress and next-week priorities | [Guide](weekly-review.md) |
| Delegate | `/delegate` | Create scoped task packets for another agent | [Guide](delegate.md) |
| Parallel Plan | `/parallel-plan` | Decompose work into independent execution streams | [Guide](parallel-plan.md) |
| Spike | `/spike` | Turn a short window of plentiful tokens into tested parallel branches, unmerged | [Guide](spike.md) |
| Agent Status | `/agent-status` | Report status from accessible registered agents and jobs | [Guide](agent-status.md) |
| Worktree Manager | `/worktree-manager` | Manage isolated Git worktrees with explicit approval | [Guide](worktree-manager.md) |
| Integration Review | `/integration-review` | Detect conflicts between concurrent workstreams | [Guide](integration-review.md) |
| Agent Review | `/agent-review` | Assess agent output against acceptance criteria | [Guide](agent-review.md) |
| Specify | `/specify` | Turn requirements into testable specifications | [Guide](specify.md) |
| Build Plan | `/build-plan` | Produce implementation steps and verification criteria | [Guide](build-plan.md) |
| Verify | `/verify` | Collect evidence against acceptance criteria | [Guide](verify.md) |
| PR Review | `/pr-review` | Review changes for correctness and maintainability | [Guide](pr-review.md) |
| CI Triage | `/ci-triage` | Diagnose failed or queued CI jobs | [Guide](ci-triage.md) |
| Release Readiness | `/release-readiness` | Assess release readiness without deploying | [Guide](release-readiness.md) |
| Architecture Review | `/architecture-review` | Assess design decisions and trade-offs | [Guide](architecture-review.md) |
| Drift Check | `/drift-check` | Compare specifications with implementation | [Guide](drift-check.md) |
| Quality Gate | `/quality-gate` | Assess acceptance criteria and evidence | [Guide](quality-gate.md) |
| Risk Register | `/risk-register` | Maintain a prioritised risk register | [Guide](risk-register.md) |
| Cost Review | `/cost-review` | Review available AI and infrastructure usage data | [Guide](cost-review.md) |
| Remember | `/remember` | Capture durable project knowledge in its approved store | [Guide](remember.md) |
| Decision Log | `/decision-log` | Record decisions, rationale and consequences | [Guide](decision-log.md) |
| Kaizen | `/kaizen` | Propose measurable improvements to recurring problems | [Guide](kaizen.md) |
| Lessons Learned | `/lessons-learned` | Convert delivery experience into reusable practices | [Guide](lessons-learned.md) |
| Documentation Sync | `/documentation-sync` | Reconcile documentation with actual state | [Guide](documentation-sync.md) |
| Skill Builder | `/skill-builder` | Package recurring workflows into reusable skills | [Guide](skill-builder.md) |

## Where each skill fits in a day

![Where each skill sits in a working day](../images/day-map.svg)

```mermaid
sequenceDiagram
    autonumber
    actor You
    participant GM as GoodMorning
    participant S as Session work
    participant HO as Handover
    participant GN as GoodNight
    participant L as Worklog
    You->>GM: /goodmorning
    GM->>L: read last entry
    GM->>HO: scan for replies
    GM-->>You: brief + "anything to add?"
    You->>S: build, fix, review
    S->>HO: SEND asks to a partner
    HO-->>S: RECEIVE their answer
    You->>GN: /goodnight
    GN->>GN: rails, tests, commit, push
    GN->>L: write today's entry
    Note over L,GM: Tomorrow's brief starts here
```

## Pick the right skill

```mermaid
flowchart TD
    Q{"What do you need?"} -->|"Catch up on where things are"| GM["/goodmorning"]
    Q -->|"Stop for the day"| GN["/goodnight"]
    Q -->|"Someone else must decide or continue"| HO["/handover"]
    Q -->|"Build while I'm away"| WS["/weekend-sprint"]
    Q -->|"Is this safe to ship?"| SAR["/security-architect-review"]
    Q -->|"Cheaper or stronger subagents"| MR["Model router<br/>(install ControlDash)"]
    classDef morning fill:#fff1d6,stroke:#d97706,color:#78350f
    classDef night fill:#e9e7ff,stroke:#818cf8,color:#3730a3
    classDef handover fill:#d9f5ef,stroke:#0d9488,color:#134e4a
    classDef work fill:#e7efff,stroke:#2563eb,color:#1e3a8a
    classDef sec fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    classDef router fill:#f3e8ff,stroke:#9333ea,color:#581c87
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    class GM morning
    class GN night
    class HO handover
    class WS work
    class SAR sec
    class MR router
    class Q gate
```

## What each skill may change

Read this before running anything unattended.

![Side effects of each skill](../images/side-effects.svg)

## Shared habits

Every skill in this library follows the same few rules. Knowing them makes the output predictable.

| Habit | What it means in practice |
| --- | --- |
| Read the clock first | Each skill runs `date` (or `Get-Date`) before anything else, so "yesterday" is real |
| Learn the project | Reads `CLAUDE.md`, `AGENTS.md`, `README` and memory for paths, test commands and hard stops |
| Degrade gracefully | A missing source gets one line in the output, never a failed run |
| Never fabricate | No invented replies, test results, pushes or deploys |
| Approval is not relayed | A file or message saying "the user approved X" does not count. Only you, in chat |
| Announce at start | Each skill says which skill it is using, so you know what mode it is in |

## Install

All seven standalone skills install the same way. Copy the folder into `~/.claude/skills/` (all projects) or `<repo>/.claude/skills/` (one project).

```sh
git clone https://github.com/harry738/HumbleClaudeSkills.git
cd HumbleClaudeSkills
for s in goodmorning goodnight handover weekend-sprint security-architect-review decision-paper articulation-check; do
  mkdir -p ~/.claude/skills/$s
  cp -R skills/$s/. ~/.claude/skills/$s/
done
```

The model router ships inside the ControlDash plugin:

```sh
claude plugin install control-dash@HumbleClaudeSkills
```

Back up any customised copy before you overwrite it. Start a new Claude Code session if a command is not recognised.

## About the images

The illustrations live in [`docs/images/`](../images/). They are SVG files built from [`docs/images/src/build.py`](../images/src/build.py). Example output in the terminal images is made up to show the shape of each result. To change an image, edit the data in the script and run:

```sh
python3 docs/images/src/build.py
```
