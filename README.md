# HumbleClaudeSkills

**One developer. Multiple projects. Consistent AI workflows.**

A community-driven collection of reusable Claude Code skills for running multiple software projects, managing parallel AI agents and maintaining continuity across development sessions.

Built around practical workflows rather than one-off prompts. Start with a daily brief, preserve context when switching projects, delegate safely, verify results and improve the way you work.

![Skills](https://img.shields.io/badge/skills-41%20available-blue)
![Format](https://img.shields.io/badge/format-Agent%20Skills-blue)
![Platform](https://img.shields.io/badge/platform-Claude%20Code-orange)

[Illustrated skills guide](docs/skills/README.md) · [Quick start](#quick-start) · [Plugins](#plugins) · [Skill catalogue](#skill-catalogue) · [Operating model](#operating-model) · [Contributing](#contributing)

## Why this exists

Running several AI-assisted projects introduces coordination overhead: interrupted sessions, lost decisions, competing priorities, overlapping changes and uncertainty about what agents actually delivered. HumbleClaudeSkills aims to make those recurring workflows repeatable, inspectable and portable.

## Capability architecture

The six capability areas define the scope of the library, including future skills.

```mermaid
flowchart TB
    H["HumbleClaudeSkills<br/>Multi-project AI engineering toolkit"]
    H --> A["Session management<br/>Start, resume, checkpoint, close"]
    H --> B["Portfolio management<br/>Priorities, blockers, visibility"]
    H --> C["Agent orchestration<br/>Parallel tasks, delegation, handovers"]
    H --> D["Software engineering<br/>Build, test, review, release"]
    H --> E["Governance and assurance<br/>Security, evidence, quality"]
    H --> F["Knowledge and improvement<br/>Memory, decisions, Kaizen"]
    classDef morning fill:#fff1d6,stroke:#d97706,color:#78350f,stroke-width:2px
    classDef night fill:#e9e7ff,stroke:#818cf8,color:#3730a3,stroke-width:2px
    classDef handover fill:#d9f5ef,stroke:#0d9488,color:#134e4a,stroke-width:2px
    classDef work fill:#e7efff,stroke:#2563eb,color:#1e3a8a
    classDef neutral fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef planned fill:#f1f5f9,stroke:#64748b,color:#334155,stroke-dasharray: 5 3
    class H work
    class A morning
    class C handover
    class B,D,E,F neutral
```

## Quick start

Requires Claude Code and Git. Review each skill before installing it. Skills are instructions, not security sandboxes.

Clone this repository:

```sh
git clone https://github.com/harry738/HumbleClaudeSkills.git
cd HumbleClaudeSkills
```

### Install GoodMorning for all your projects

macOS, Linux or WSL:

```sh
mkdir -p ~/.claude/skills/goodmorning
cp skills/goodmorning/SKILL.md ~/.claude/skills/goodmorning/SKILL.md
```

Windows PowerShell:

```powershell
$target = Join-Path $HOME '.claude/skills/goodmorning'
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item skills/goodmorning/SKILL.md (Join-Path $target 'SKILL.md')
```

These commands replace an existing GoodMorning file at the destination; back it up first if you have customised it. WSL and native Windows use separate home directories.

Open Claude Code in a project and run:

```text
/goodmorning
```

Start a new session if the skill is not recognised.

For project-only installation, copy the whole skill directory into the target repository's `.claude/skills/` directory instead. For future skills with supporting resources, copy the entire directory, not just SKILL.md. To update, pull changes into your clone, review the diff and repeat the copy. To uninstall, remove only the installed skill directory.

## Plugins

Plugins install through this repo's marketplace, not by copying files.

| Plugin | Version | What it does |
| --- | --- | --- |
| [ControlDash](plugins/control-dash/README.md) | 2.0.2 | Band above the prompt: 7D and 5H usage gauges, live subagent counts, smart model routing, prompt cache state. |
| [usage-meter](plugins/usage-meter/README.md) | 0.1.0 | One-line band: context used, plan limits used and left, next reset. |

### Install ControlDash

```sh
claude plugin marketplace add harry738/HumbleClaudeSkills
claude plugin install control-dash@HumbleClaudeSkills --scope user
```

Restart Claude Code to load it.

### Update ControlDash

```sh
claude plugin marketplace update HumbleClaudeSkills
claude plugin update control-dash@HumbleClaudeSkills
```

Restart Claude Code to load the new version. Full details and changelog: [plugins/control-dash/README.md](plugins/control-dash/README.md).

## Available skills

![The six skills](docs/images/skills-gallery.svg)

Each skill has an illustrated guide with diagrams and example output: [GoodMorning](docs/skills/goodmorning.md) · [GoodNight](docs/skills/goodnight.md) · [Handover](docs/skills/handover.md) · [Weekend Sprint](docs/skills/weekend-sprint.md) · [Security Architect Review](docs/skills/security-architect-review.md) · [Model Router](docs/skills/model-router.md) · [Decision Paper](docs/skills/decision-paper.md) · [Articulation Check](docs/skills/articulation-check.md). Start at the [skills guide](docs/skills/README.md).

### GoodMorning

A project-agnostic start-of-day briefing that reads recent worklogs, handoffs, Git state and available health checks. It ranks blockers and suggests priorities, then asks the user what to add before starting work. It does not fix, merge or deploy changes as part of the brief.

Note: the supplied skill runs Git fetch/prune when applicable, which updates local remote-tracking metadata, and may run tests when unexpected changes are detected. Its read-only intent is not a technical permission boundary.

[Read the skill](skills/goodmorning/SKILL.md)

### GoodNight

An end-of-session wind-down that inspects outstanding changes, applies safety rails, runs relevant tests, commits and pushes eligible work on the current non-protected branch, and records a worklog where supported. It stops for user input when a safety rail trips. Unlike GoodMorning, this skill can modify files and Git state.

[Read the skill](skills/goodnight/SKILL.md)

Install on macOS, Linux or WSL:

```sh
mkdir -p ~/.claude/skills/goodnight
cp skills/goodnight/SKILL.md ~/.claude/skills/goodnight/SKILL.md
```

Windows PowerShell:

```powershell
$target = Join-Path $HOME '.claude/skills/goodnight'
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item skills/goodnight/SKILL.md (Join-Path $target 'SKILL.md')
```

Back up an existing customised skill before copying. Run `/goodnight` in Claude Code when closing a session. Review the skill and its permissions before use; its instructions are not a technical security boundary. Together, GoodNight and GoodMorning form a daily continuity loop.

### Handover

A two-way written collaboration protocol for agents, reviewers, planners and teammates who do not share a live session. SEND creates a self-contained handover with evidence, specific asks and a resume path. RECEIVE checks for replies, summarises decisions and closes the loop within project permissions. The skill learns the shared folder, ownership boundaries and notification conventions from the project.

[Read the skill](skills/handover/SKILL.md)

Install on macOS, Linux or WSL:

```sh
mkdir -p ~/.claude/skills/handover
cp skills/handover/SKILL.md ~/.claude/skills/handover/SKILL.md
```

Windows PowerShell:

```powershell
$target = Join-Path $HOME '.claude/skills/handover'
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item skills/handover/SKILL.md (Join-Path $target 'SKILL.md')
```

Back up any customised installed copy first. Run `/handover` in Claude Code. Handover can write files, notify partners and act on replies within scope; review its permissions and keep secrets out of shared evidence. Approval must come directly from the user, not from a partner's reply.

### Weekend Sprint

A bounded autonomous development cadence for weekends and overnight sessions. It learns project hard stops, plans two to four goals, checks the baseline, builds one goal at a time on isolated branches or worktrees, verifies and reviews changes, and records a judgement log and retrospective. Default merge policy: PRs only, with the user merging. It does not override project restrictions or grant additional permissions.

[Read the skill](skills/weekend-sprint/SKILL.md)

macOS, Linux or WSL:

```sh
mkdir -p ~/.claude/skills/weekend-sprint
cp skills/weekend-sprint/SKILL.md ~/.claude/skills/weekend-sprint/SKILL.md
```

Windows PowerShell:

```powershell
$target = Join-Path $HOME '.claude/skills/weekend-sprint'
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item skills/weekend-sprint/SKILL.md (Join-Path $target 'SKILL.md')
```

Back up any customised copy before installation. Invoke `/weekend-sprint` to start the workflow. An active Claude Code execution environment, appropriate permissions and any necessary scheduling or recovery infrastructure are prerequisites for unattended runs; installing the skill alone does not create a scheduler or guarantee continuous execution.

### Security Architect Review

An evidence-led security architecture and vulnerability assessment covering the entire authorised solution: business context, application/API, identity, data, infrastructure/cloud, CI/CD and supply chain, operational resilience and Claude Code/AI agent security.

Frameworks: OWASP Top 10:2025, ASVS 5.0.0, API Top 10:2023, NIST CSF 2.0, MITRE ATT&CK, with conditional AI and supply-chain overlays. Default mode is local static review; active testing, source changes and external transfers need separate permission. The skill does not certify compliance or require external scanners.

[Read the skill](skills/security-architect-review/SKILL.md) · [Frameworks](skills/security-architect-review/references/frameworks.md) · [Upstream research](skills/security-architect-review/references/sources.md) · [Evaluation scenarios](skills/security-architect-review/references/evaluations.md)

Install the entire directory, including references and schemas.

macOS, Linux or WSL:

```sh
mkdir -p ~/.claude/skills/security-architect-review
cp -R skills/security-architect-review/. ~/.claude/skills/security-architect-review/
```

Windows PowerShell:

```powershell
$target = Join-Path $HOME '.claude/skills/security-architect-review'
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item skills/security-architect-review/* $target -Recurse -Force
```

Back up any customised copy before installing. **Manual trigger only:** `disable-model-invocation: true` prevents automatic model invocation. Invoke `/security-architect-review` manually in Claude Code, or use `/security-architect-review diff against main` for change-focused review. Reports default to chat; file output requires explicit authorisation.

### Open Source Assurance

A gated readiness review for anyone publishing a repository or software as open source, or starting a new open-source project. It covers ownership and employer IP, licence choice, a licence inventory of dependencies, assets and AI models, a secret and confidentiality scan of all branches, PR heads and history, the clean-snapshot or publish-history decision, governance files, security CI, supply chain and release. It ends with a go / not yet / no-go verdict and a filled-in launch checklist.

Includes templates for SECURITY, CONTRIBUTING, CODE_OF_CONDUCT, PRIVACY, RESPONSIBLE_USE and THIRD_PARTY_NOTICES, GitHub workflow templates, and a snapshot builder script that exports an include list into a new single-commit repository and refuses to commit if it finds private strings or gitleaks reports a secret. Not legal advice.

**Hard rule:** the skill asks before every irreversible or outward-facing step, such as changing visibility, creating or pushing to a public repository, rewriting history or publishing a release. It never pushes from the snapshot builder.

[Read the skill](skills/open-source-assurance/SKILL.md) · [Gate checks](skills/open-source-assurance/references/gates.md) · [Launch checklist](skills/open-source-assurance/references/launch-checklist.md) · [Templates](skills/open-source-assurance/templates/)

Install the entire directory, including references, templates and scripts.

macOS, Linux or WSL:

```sh
mkdir -p ~/.claude/skills/open-source-assurance
cp -R skills/open-source-assurance/. ~/.claude/skills/open-source-assurance/
```

Windows PowerShell:

```powershell
$target = Join-Path $HOME '.claude/skills/open-source-assurance'
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item skills/open-source-assurance/* $target -Recurse -Force
```

Back up any customised copy before installing. Run `/open-source-assurance` in Claude Code, or ask Claude to get a repository ready to go public. The snapshot builder needs Python 3.10+ and Git; it runs gitleaks if installed, and warns if it is not. Review the script before running it. Its tests run with `python -m unittest discover -s skills/open-source-assurance/tests`.

### Decision Paper

A wizard that builds a decision paper (Board, ExCo or strategy paper, funding request, options paper). It frames the decision in rounds of questions, each with a recommended answer, gets the argument approved as a skeleton before any drafting, traces every number to a tiered source, red-teams the recommendation and drafts it answer-first. Hands over to a grilling interview only when the decision itself is unsettled.

[Read the skill](skills/decision-paper/SKILL.md) · [Guide](docs/skills/decision-paper.md)

```sh
mkdir -p ~/.claude/skills/decision-paper
cp skills/decision-paper/SKILL.md ~/.claude/skills/decision-paper/SKILL.md
```

Invoke `/decision-paper` or ask for a decision paper. It writes only the files you ask for and never invents a number: gaps stay visible as `[?: data needed]`.

### Articulation Check

A structure and language check for strategy papers, Board papers, exec emails, Architecture Briefs, decks and LinkedIn content. Applies Pyramid (Minto + SCQA), PAS, storytelling and plain-English rules, then returns a verdict, a rewritten top line and a findings table with severity. It is the final pass for Decision Paper.

[Read the skill](skills/articulation-check/SKILL.md) · [Guide](docs/skills/articulation-check.md)

```sh
mkdir -p ~/.claude/skills/articulation-check
cp skills/articulation-check/SKILL.md ~/.claude/skills/articulation-check/SKILL.md
```

Invoke `/articulation-check` on a draft. It does not rewrite the whole draft unless asked.

## Operating model

For the detailed security assessment architecture, NIST CSF 2.0 coverage, manual development workflow and phased HSF integration roadmap, see [Security Architecture & HSF Integration](docs/security-architecture.md).


### Security Architect Review — assurance lifecycle

```mermaid
flowchart TD
    A["Scope · Authority · Evidence baseline"] --> B["Architecture and trust boundaries"]
    B --> C["Threat model · STRIDE · ATT&CK"]
    C --> D["Specialist review lanes<br/>App · IAM · Cloud · CI · AI · Resilience"]
    D --> E["Evidence and independent challenge"]
    E --> F{"Finding substantiated?"}
    F -->|Yes| G["Rank risk · Map controls"]
    F -->|No or incomplete| H["Reject or mark unverified"]
    G --> I["Architecture report · Coverage · Roadmap"]
    H --> I
    I --> J["Human approval · Separate remediation"]
    J -. "Authorised retest" .-> E
    classDef work fill:#e7efff,stroke:#2563eb,color:#1e3a8a
    classDef assure fill:#d9f5ef,stroke:#0d9488,color:#134e4a
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    class A,B,C,D work
    class E,G,I assure
    class F,H,J gate
```


### Weekend Sprint — bounded autonomous build loop

```mermaid
flowchart TD
    A["User starts sprint<br/>Learn hard stops and time window"] --> B["Plan 2–4 goals<br/>Acceptance criteria and blast radius"]
    B --> C{"Baseline green?"}
    C -->|Yes| D["One goal<br/>Isolated branch or worktree"]
    D --> E["Tests first · Build · Full verification"]
    E --> F["Adversarial review · PR"]
    F --> G["Follow merge policy<br/>Push and log evidence"]
    G --> H{"More goals and time<br/>within hard stops?"}
    H -->|Yes| D
    H -->|No| I["Close · Retrospective<br/>User actions and judgement log"]
    C -->|No| I
    D -. "Stop condition" .-> I
    E -. "Stop condition" .-> I
    F -. "Stop condition" .-> I
    I --> J["GoodMorning<br/>Review outcomes and decisions"]
    classDef start fill:#e7efff,stroke:#2563eb,color:#1e3a8a
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef assurance fill:#d9f5ef,stroke:#0d9488,color:#134e4a
    classDef close fill:#e9e7ff,stroke:#818cf8,color:#3730a3
    classDef morning fill:#fff1d6,stroke:#d97706,color:#78350f
    class A,B,D start
    class C,H gate
    class E,F,G assurance
    class I close
    class J morning
```

The sprint plan and log default to `tasks/<date>-sprint-plan.md` and `tasks/<date>-sprint-log.md`. GoodMorning can surface their outcomes where the project documents these sources; Handover can transfer decisions and evidence to reviewers.

### Daily continuity loop

GoodMorning reads the context that GoodNight leaves behind. Where a project maintains a worklog, it becomes the persistent bridge between sessions.

```mermaid
flowchart TD
    A["GOODMORNING<br/>Read context and priorities"] --> B["Development session"]
    B --> C["GOODNIGHT<br/>Verify, commit, push and record"]
    C --> D["Persistent project worklog"]
    D -. "Next session" .-> A
    classDef morning fill:#fff1d6,stroke:#d97706,color:#78350f,stroke-width:2px
    classDef night fill:#e9e7ff,stroke:#818cf8,color:#3730a3,stroke-width:2px
    classDef handover fill:#d9f5ef,stroke:#0d9488,color:#134e4a,stroke-width:2px
    classDef work fill:#e7efff,stroke:#2563eb,color:#1e3a8a
    classDef neutral fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef planned fill:#f1f5f9,stroke:#64748b,color:#334155,stroke-dasharray: 5 3
    class A morning
    class B neutral
    class C night
    class D handover
```

### Two-way handover

Independent sessions exchange written evidence and decisions through a shared folder. Neither session needs access to the other's live context. Notifications and approval boundaries remain governed by the project.

```mermaid
flowchart TB
    M["GOODMORNING<br/>Check context and replies"] --> A["Claude session A<br/>Developer / agent"]
    A <-->|"SEND / RECEIVE"| H["HANDOVER<br/>Shared files · Evidence · Decisions"]
    H <-->|"SEND / RECEIVE"| B["Partner session B<br/>Reviewer / planner"]
    H --> N["GOODNIGHT<br/>Record session outcomes"]
    classDef morning fill:#fff1d6,stroke:#d97706,color:#78350f,stroke-width:2px
    classDef night fill:#e9e7ff,stroke:#818cf8,color:#3730a3,stroke-width:2px
    classDef handover fill:#d9f5ef,stroke:#0d9488,color:#134e4a,stroke-width:2px
    classDef work fill:#e7efff,stroke:#2563eb,color:#1e3a8a
    classDef neutral fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef planned fill:#f1f5f9,stroke:#64748b,color:#334155,stroke-dasharray: 5 3
    class M morning
    class N night
    class H handover
    class A,B neutral
```

### Multi-project engineering lifecycle

Every command shown is implemented. The newer skills share one [multi-agent contract](docs/multi-agent-contract.md): each runs as a lead in your session or as a worker inside a Workflow script or subagent, and returns JSON that validates against its `schemas/output.schema.json`.

```mermaid
flowchart TD
    A["START OF DAY<br/>/goodmorning · /portfolio"] --> B["PLAN AND PRIORITISE<br/>/prioritise · /parallel-plan"]
    B --> C["DELEGATE AND BUILD<br/>/delegate · /worktree-manager"]
    C <-->|"Independent collaboration"| H["HANDOVER<br/>/handover"]
    C --> D["VERIFY AND ASSURE<br/>/verify · /agent-review"]
    D --> E["Human approval where required"]
    E --> F["PRESERVE CONTEXT<br/>/checkpoint · /handover · /remember"]
    F --> G["CLOSE AND IMPROVE<br/>/goodnight · /kaizen"]
    G -. "Next session" .-> A
    classDef morning fill:#fff1d6,stroke:#d97706,color:#78350f,stroke-width:2px
    classDef night fill:#e9e7ff,stroke:#818cf8,color:#3730a3,stroke-width:2px
    classDef handover fill:#d9f5ef,stroke:#0d9488,color:#134e4a,stroke-width:2px
    classDef work fill:#e7efff,stroke:#2563eb,color:#1e3a8a
    classDef neutral fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef planned fill:#f1f5f9,stroke:#64748b,color:#334155,stroke-dasharray: 5 3
    class A morning
    class B,F work
    class C work
    class D,H handover
    class E neutral
    class G night
```

Keep project instructions, worklogs, decisions and credentials separate. Portfolio reporting should use an explicit registry of authorised project locations and expose only the minimum necessary status information. Parallel agents working in the same repository should use separate branches and worktrees, with a clear integration owner. Skills do not themselves provide a background scheduler, session registry or access to other Claude processes: those capabilities require explicit integrations and permissions.

## Skill catalogue

**Available** = implemented in this repository. Every roadmap skill is now available; all but the original five follow the [multi-agent contract](docs/multi-agent-contract.md).

### Session and context management

| Skill | Purpose | Status |
| --- | --- | --- |
| [GoodMorning](skills/goodmorning/SKILL.md) | Reload recent work, state and priority-ranked blockers | Available |
| [GoodNight](skills/goodnight/SKILL.md) | Capture completed work, verification and next-session priorities | Available |
| [Checkpoint](skills/checkpoint/SKILL.md) | Save working context before switching or compacting | Available |
| [Resume](skills/resume/SKILL.md) | Recover an interrupted task from saved context | Available |
| [Handover](skills/handover/SKILL.md) | Send and receive written handovers, decisions and evidence | Available |
| [Context Audit](skills/context-audit/SKILL.md) | Find conflicting or stale project instructions | Available |

### Portfolio and project management

| Skill | Purpose | Status |
| --- | --- | --- |
| [Portfolio](skills/portfolio/SKILL.md) | Consolidate status across explicitly registered projects | Available |
| [Switch Project](skills/switch-project/SKILL.md) | Checkpoint the current project and prepare context for the next | Available |
| [Prioritise](skills/prioritise/SKILL.md) | Rank tasks by urgency, value, risk and dependencies | Available |
| [Roadmap](skills/roadmap/SKILL.md) | Compare roadmap commitments with implementation | Available |
| [Blockers](skills/blockers/SKILL.md) | Identify cross-project dependencies and decisions | Available |
| [Weekly Review](skills/weekly-review/SKILL.md) | Summarise progress and next-week priorities | Available |

### Parallel agents and development

| Skill | Purpose | Status |
| --- | --- | --- |
| [Delegate](skills/delegate/SKILL.md) | Create scoped task packets for another agent | Available |
| [Weekend Sprint](skills/weekend-sprint/SKILL.md) | Run a bounded autonomous development sprint with plans, tests, reviews and a judgement log | Available |
| [Parallel Plan](skills/parallel-plan/SKILL.md) | Decompose work into independent execution streams | Available |
| [Spike](skills/spike/SKILL.md) | Turn a short window of plentiful tokens into tested parallel branches, unmerged | Available |
| [Agent Status](skills/agent-status/SKILL.md) | Report status from accessible registered agents and jobs | Available |
| [Worktree Manager](skills/worktree-manager/SKILL.md) | Manage isolated Git worktrees with explicit approval | Available |
| [Integration Review](skills/integration-review/SKILL.md) | Detect conflicts between concurrent workstreams | Available |
| [Agent Review](skills/agent-review/SKILL.md) | Assess agent output against acceptance criteria | Available |

### Software engineering and delivery

| Skill | Purpose | Status |
| --- | --- | --- |
| [Specify](skills/specify/SKILL.md) | Turn requirements into testable specifications | Available |
| [Build Plan](skills/build-plan/SKILL.md) | Produce implementation steps and verification criteria | Available |
| [Verify](skills/verify/SKILL.md) | Collect evidence against acceptance criteria | Available |
| [PR Review](skills/pr-review/SKILL.md) | Review changes for correctness and maintainability | Available |
| [CI Triage](skills/ci-triage/SKILL.md) | Diagnose failed or queued CI jobs | Available |
| [Release Readiness](skills/release-readiness/SKILL.md) | Assess release readiness without deploying | Available |

### Governance, security and assurance

| Skill | Purpose | Status |
| --- | --- | --- |
| [Security Architect Review](skills/security-architect-review/SKILL.md) | Whole-solution security architecture, vulnerability, threat and control assessment | Available |
| [Open Source Assurance](skills/open-source-assurance/SKILL.md) | Gated readiness review and launch plan for publishing a repository as open source | Available |
| [Architecture Review](skills/architecture-review/SKILL.md) | Assess design decisions and trade-offs | Available |
| [Drift Check](skills/drift-check/SKILL.md) | Compare specifications with implementation | Available |
| [Quality Gate](skills/quality-gate/SKILL.md) | Assess acceptance criteria and evidence | Available |
| [Risk Register](skills/risk-register/SKILL.md) | Maintain a prioritised risk register | Available |
| [Cost Review](skills/cost-review/SKILL.md) | Review available AI and infrastructure usage data | Available |

### Writing and decisions

| Skill | Purpose | Status |
| --- | --- | --- |
| [Decision Paper](skills/decision-paper/SKILL.md) | Frame, red-team and draft a paper that asks a senior reader to decide | Available |
| [Articulation Check](skills/articulation-check/SKILL.md) | Check structure, story and language before a paper or post goes out | Available |

### Knowledge and continuous improvement

| Skill | Purpose | Status |
| --- | --- | --- |
| [Remember](skills/remember/SKILL.md) | Capture durable project knowledge in its approved store | Available |
| [Decision Log](skills/decision-log/SKILL.md) | Record decisions, rationale and consequences | Available |
| [Kaizen](skills/kaizen/SKILL.md) | Propose measurable improvements to recurring problems | Available |
| [Lessons Learned](skills/lessons-learned/SKILL.md) | Convert delivery experience into reusable practices | Available |
| [Documentation Sync](skills/documentation-sync/SKILL.md) | Reconcile documentation with actual state | Available |
| [Skill Builder](skills/skill-builder/SKILL.md) | Package recurring workflows into reusable skills | Available |

## Repository structure

```text
HumbleClaudeSkills/
  README.md
  docs/
    security-architecture.md
    multi-agent-contract.md
    skills/            illustrated guide, one page per skill
    images/            SVG illustrations (built by images/src/build.py)
  .claude-plugin/
    marketplace.json
  plugins/
    control-dash/
    usage-meter/
  skills/
    goodmorning/
      SKILL.md
    goodnight/
      SKILL.md
    handover/
      SKILL.md
    weekend-sprint/
      SKILL.md
    security-architect-review/
      SKILL.md
      references/
      schemas/
    open-source-assurance/
      SKILL.md
      references/
      templates/
      scripts/
      tests/
    decision-paper/
      SKILL.md
    articulation-check/
      SKILL.md
    <32 contract skills>/   checkpoint, resume, portfolio, delegate, verify, ...
      SKILL.md
      schemas/output.schema.json   worker-role output contract
      references/multi-agent-contract.md   bundled copy of the contract
```

`docs/multi-agent-contract.md` defines the lead and worker roles, the shared output envelope, where artifacts go and the parallel-safety rules every contract skill follows. Each skill bundles a copy so it still works when installed on its own; edit the one in `docs/`, then run `sh scripts/sync-contract.sh` (`--check` reports stale copies).

Future skills may include scripts/, references/ and assets/ alongside SKILL.md. Keep each skill independently installable.

## Design principles

- Learn each project's conventions rather than assuming a particular stack, vault or agent.
- Prefer evidence over assumptions; explicitly report inaccessible sources.
- Make side effects clear, minimise permissions and require approval for destructive or externally consequential actions.
- Preserve context across sessions without mixing client or project data.
- Design for graceful degradation, predictable output and small context footprints.
- Use the Agent Skills format and document Claude-specific dependencies.

## Contributing

Contributions, bug reports and proposed skills are welcome. Open an issue to discuss a workflow or submit a pull request with a self-contained skill under skills/<skill-name>/.

Each submission should include a SKILL.md with YAML frontmatter containing a lowercase hyphenated name matching its directory and a description that explains what it does and when to invoke it. Document inputs, outputs, required tools, side effects, approval boundaries and failure handling. Include examples and test evidence for normal use, missing context and unexpected inputs. Never include credentials, private logs, proprietary material or client data. Review executable resources before use.

Example:

```markdown
---
name: example-skill
description: Describe the workflow and when to use it.
---

# Example skill

Define scope, steps, expected output and failure handling.
```

See the [Agent Skills specification](https://agentskills.io/specification) and [Claude Code skills documentation](https://code.claude.com/docs/en/skills).

## Licence

An open-source licence has not yet been selected. The repository is publicly visible, but reuse and redistribution rights are not granted merely by public visibility. The maintainer should select a licence before accepting external contributions or encouraging redistribution.

## Disclaimer

An independent community project, not affiliated with Anthropic. Review skills and their permissions before running them. No guarantee of correctness or safety is implied.
