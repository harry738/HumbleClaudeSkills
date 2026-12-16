# Security Architect Review

[Skills guide](README.md) · [Skill file](../../skills/security-architect-review/SKILL.md) · [Architecture and HSF integration](../security-architecture.md) · Previous: [Weekend Sprint](weekend-sprint.md) · Next: [Model Router](model-router.md)

![Security Architect Review banner](../images/banner-security-architect-review.svg)

## At a glance

| | |
| --- | --- |
| **Command** | `/security-architect-review` (manual only: `disable-model-invocation: true`) |
| **Scope** | The whole authorised solution, a focus area, a diff, or a retest |
| **Default mode** | Local static review. No code execution, installs, live calls or uploads |
| **Frameworks** | OWASP Top 10:2025, ASVS 5.0.0, API Top 10:2023, NIST CSF 2.0, MITRE ATT&CK |
| **Output** | Executive summary and ranked risks in chat. Report files only with your approval |
| **Does not** | Fix code, accept risk, certify compliance, or promise absolute security |

## Four ways to run it

| Invocation | Use it for |
| --- | --- |
| `/security-architect-review` | Full local architecture and security review |
| `/security-architect-review focus API and tenant isolation` | A focused review of one area |
| `/security-architect-review diff against main` | Change-focused review before merge |
| `/security-architect-review retest findings SAR-001 and SAR-002` | Check whether fixes landed |

## What you get in chat

![Example executive summary](../images/terminal-security-architect-review.svg)

## The seven stages

```mermaid
flowchart TD
    A["0 · Authority and scope<br/>SHA, branch, exclusions, data sensitivity"] --> B["1 · Baseline + architecture<br/>inventory, trust boundaries, Mermaid data-flow"]
    B --> C["2 · Threat model<br/>STRIDE · abuse cases · ATT&CK"]
    C --> D["3 · Inspect and corroborate<br/>domain checklist, safe scanners"]
    D --> E["4 · Independent challenge<br/>reopen evidence, adjudicate"]
    E --> F["5 · Framework coverage<br/>+ target state"]
    F --> G["6 · Report + verify<br/>schema check, redaction"]
    G --> H(["You approve fixes<br/>as separate work"])
    H -. "retest" .-> D
    classDef sec fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    classDef assure fill:#d9f5ef,stroke:#0d9488,color:#134e4a
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    class A,B,C,D sec
    class E,F,G assure
    class H gate
```

## Specialist review lanes

When subagents are available, each lane is a separate read-only reviewer with its own evidence and no shared checkout. Without them, the skill runs sequential passes and says independence was reduced.

```mermaid
mindmap
  root((Lead security architect))
    Architecture, IAM, data
      Trust boundaries
      Identity and tokens
      Tenant isolation
    Application and API
      Input and output
      SSRF, files, forgery
      Business invariants
    Infrastructure and cloud
      IaC and network
      Cloud IAM
      Containers
    Dependencies and CI
      Lockfiles, SBOM
      CI token scope
      Branch protection
    Operations and resilience
      Detection
      Backup and restore
      Incident playbooks
    AI and agent security
      CLAUDE.md, hooks, MCP
      Tool allowlists
      Handover trust
```

The full checklist has 12 domains. See [review-domains.md](../../skills/security-architect-review/references/review-domains.md).

## How a finding is judged

![Security review finding states and severities](../images/sar-status.svg)

| Status | Meaning |
| --- | --- |
| Confirmed | Evidence proves the weakness |
| Probable | Credible, but material evidence is missing |
| Unverified | A hypothesis only |
| Rejected | Kept in the evidence index, not reported |
| Resolved | Fix evidence has been reviewed |

Severity (critical to informational) is a separate call from status, based on exposure, privileges, data, blast radius, likelihood and compensating controls. CVSS 4.0 is used only when the vector inputs are supported.

## What it will and will not do

| Allowed by default | Needs separate approval |
| --- | --- |
| Read tracked source, configs, IaC, CI, docs | Run target code or tests |
| Run trusted local scanners after checking their config | Install or download tools |
| Draw architecture and data-flow diagrams | Contact live services or upload data |
| Report in chat | Write report files (to a folder you approve) |
| Recommend fixes and retest criteria | Change source, commit, push, open issues, deploy |

Suspected live compromise or exposed credentials: flagged urgently in chat with containment advice. No live remediation.

## Report set (when file output is approved)

```mermaid
flowchart LR
    R["Run ID + SHA"] --> ES["executive-summary.md"]
    R --> AR["architecture.md"]
    R --> TM["threat-model.md"]
    R --> FI["findings.md + findings.json"]
    R --> CO["coverage.csv"]
    R --> RM["remediation-roadmap.md"]
    R --> EV["evidence-index.md"]
    classDef sec fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    classDef out fill:#ffffff,stroke:#dc2626,color:#7f1d1d
    class R sec
    class ES,AR,TM,FI,CO,RM,EV out
```

`findings.json` validates against [findings.schema.json](../../skills/security-architect-review/schemas/findings.schema.json). Details in the [report contract](../../skills/security-architect-review/references/report-contract.md).

## Reference files

| File | What it holds |
| --- | --- |
| [frameworks.md](../../skills/security-architect-review/references/frameworks.md) | Framework versions and how each is used |
| [review-domains.md](../../skills/security-architect-review/references/review-domains.md) | The 12-domain checklist |
| [tooling.md](../../skills/security-architect-review/references/tooling.md) | Optional scanners and their caveats |
| [report-contract.md](../../skills/security-architect-review/references/report-contract.md) | Report files and finding fields |
| [evaluations.md](../../skills/security-architect-review/references/evaluations.md) | Test scenarios for the skill |
| [sources.md](../../skills/security-architect-review/references/sources.md) | Upstream research and design notes |

## Install

Copy the whole folder, including `references/` and `schemas/`:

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
