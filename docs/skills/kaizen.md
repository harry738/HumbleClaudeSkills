# Kaizen

[Skills guide](README.md) · [Skill file](../../skills/kaizen/SKILL.md) · [Multi-agent contract](../multi-agent-contract.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/kaizen`, "this keeps happening", or `/kaizen check` to re-measure earlier proposals |
| **Purpose** | Prove a problem recurs, measure it, find the shared cause, and propose the smallest change that moves the number |
| **Changes** | One proposal or check file in `tasks/kaizen/`. No code, CI or instruction edits |
| **Stops when** | Fewer than two occurrences (no proposal; points to `/lessons-learned`), or a countermeasure would relax a guard, test or limit: that one waits for your answer, the others go on |
| **Never** | Implements the fix, blames a person as the root cause, or reports a baseline it did not measure |
| **Pairs with** | `/lessons-learned` feeds it and takes one-offs · `/decision-log` records the countermeasure you adopt · `/build-plan` or `/delegate` builds it · `/skill-builder` for a manual workflow that recurs |
| **Multi-agent role** | Worker per candidate problem, lead ranks across problems. Single agent for one named problem |

## The steps

```mermaid
flowchart TD
    A["0 · Clock + conventions<br/>RCA, lessons, worklog homes, earlier proposals"] --> B{"/kaizen check?"}
    B -->|Yes| K["7 · Re-measure past proposals<br/>adopt · extend · abandon"]
    B -->|No| C["1 · Frame the symptom<br/>named, or top candidates"]
    C --> D["2 · Collect occurrences<br/>git log · gh run list · issues · logs"]
    D --> E{"Two or more<br/>on different days?"}
    E -->|No| X(["Not recurring yet<br/>hand to /lessons-learned"])
    E -->|Yes| F["3 · Baseline<br/>one metric + the command that measures it"]
    F --> G["4 · Shared root cause<br/>cited whys, confidence"]
    G --> H["5 · Countermeasures<br/>eliminate > automate > default > checklist > document"]
    H --> I{"Relaxes a guard,<br/>test or limit?"}
    I -->|Yes| Y(["Hold that one<br/>ask you"])
    I -->|No| J["6 · Write proposal<br/>target, check command, review date"]
    J --> Z(["You pick one<br/>/decision-log · /build-plan"])
    classDef kaizen fill:#dcfce7,stroke:#16a34a,color:#14532d
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef stop fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    classDef done fill:#e0f2fe,stroke:#0284c7,color:#0c4a6e
    class A,C,D,F,G,H,J,K kaizen
    class B,E,I gate
    class X,Y stop
    class Z done
```

## Countermeasure strength

| Level | Example | Why it ranks here |
| --- | --- | --- |
| eliminate | Delete the manual step that fails | Nothing left to forget |
| automate | A CI check that fails when a schema change has no migration | Fails loudly every time |
| default | A script or template that does the right thing | The easy path is the right path |
| checklist | A line in the PR template or an existing skill | Still relies on someone reading it |
| document | A rule in `CLAUDE.md` | Weakest; proposed alone only when nothing stronger fits |

Every countermeasure carries a target, a check command and a review date. One without a check command is dropped. The target comes from replaying the change against the occurrences already found: a change that would have prevented fewer than half of them ranks lower or is labelled instrumentation only. A failed CI run is checked for every failed job, not just the first error.

The baseline also records a current value (the last 28 days). Every target must beat that current rate, and `/kaizen check` compares against it. If it is under half the window average, the main episode is already over. A change that only helps a future gate is marked "Future only" and ranks last. Held (safety-relaxing) countermeasures rank after the rest, and exactly one of the others is marked recommended. Unnamed candidates are ranked by whether they block work and still happen, not by raw count. A cause counts only the rows where it explains everything that failed in that job; the rest are reported as unexplained.

The baseline names its unit (failing run, failing day, advisory) and its measured period. If a source is younger than the 90-day window, the rate is divided by its real age. The baseline command prints the value itself, over fixed dates; the check re-runs it from the day the change landed. The default review date is at least 4 weeks out.

## In a multi-agent run

- The lead frames candidate problems and hands one to each worker.
- Workers collect occurrences, set the baseline, trace the cause and propose countermeasures for their problem only, returning JSON valid against [the output schema](../../skills/kaizen/schemas/output.schema.json).
- Per-problem analysis runs as a pipeline. Ranking across problems is a barrier: it compares baselines and effort together.
- A second agent re-runs each baseline command and re-counts occurrences. A number it cannot reproduce moves to `unverified`.
- Only the lead writes the proposal file and asks you which countermeasure to adopt.

## Install

```sh
mkdir -p ~/.claude/skills/kaizen
cp -r skills/kaizen/. ~/.claude/skills/kaizen/
```

Windows PowerShell:

```powershell
$target = Join-Path $HOME '.claude/skills/kaizen'
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item -Recurse skills/kaizen/* $target
```
