# Drift Check

[Skills guide](README.md) · [Skill file](../../skills/drift-check/SKILL.md) · [Multi-agent contract](../multi-agent-contract.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/drift-check <spec>`, or "does the code still match the spec?" |
| **Purpose** | Check every clause of one spec against the code, both ways: what the spec says that the code does not, and what the code does that the spec never says |
| **Changes** | Nothing by default. Saves a report under `tasks/drift-check/` only if you agree |
| **Stops when** | No spec is named or found, or the input is not a spec. It asks which document to use |
| **Never** | Edits the spec, the code or the tests, or decides on its own which side is wrong |
| **Pairs with** | [Roadmap](roadmap.md) checks commitments, not behaviour · [Specify](specify.md) rewrites vague clauses · [Documentation Sync](documentation-sync.md) applies approved spec edits · [Decision Log](decision-log.md) records the owner's ruling |
| **Multi-agent role** | Lead splits the spec by section; read-only workers check clauses; a second worker re-reads every cited line |

## The steps

```mermaid
flowchart TD
    A["0 · Clock + conventions<br/>spec location, owner, test command"] --> B{"One spec named?"}
    B -->|No| X(["Blocked: list candidates, ask"])
    B -->|Yes| C["1 · Fix the snapshot<br/>spec + code at origin/main, record SHA"]
    C --> D["2 · Extract clauses<br/>behaviour · interface · default · constraint · error · process"]
    D --> E["3 · Locate the code per clause<br/>git grep · caller · test and its mocks"]
    E --> F["4 · Classify<br/>match · divergent · missing · partial"]
    F --> G["Undocumented behaviour<br/>in the modules the spec covers"]
    G --> H["Fix side per gap<br/>code · spec · owner decides"]
    H --> I["5 · Report, worst drift first"]
    classDef gov fill:#fef3c7,stroke:#d97706,color:#78350f
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef stop fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    class A,C,D,E,F,G,H,I gov
    class B gate
    class X stop
```

## Verdicts

| Verdict | Means |
| --- | --- |
| Match | The code does what the clause says on every path, wired and tested, with nothing left unread. For limits it follows the value through every override, clamp and caller to the effective figure |
| Divergent | The code does something different: another value, field, order or error, or the spec says "only/never/every" and one counterexample exists |
| Missing | No implementation for the clause, or a process rule that no hook, CI job or setting enforces |
| Partial | Some cases only, behind a switch that is off, or right by default but replaced by an override. It means "unread" only when a rule has more than about 15 callers and those opened show no drift; such rows start `UNREAD:`, are counted apart from real drift and make the run partial |
| Untestable | The clause is too vague to check |
| Unverifiable | A source it could not reach, such as live config. Code it can read is always read first |

Every limit and fail-closed rule lists each caller with the value it uses and what happens when the input is missing. A spec change that would loosen a safety rule or limit is always left to the owner.

## In a multi-agent run

- The lead reads the spec and the code once at a fixed SHA and gives each
  worker one section (10-25 clauses), that SHA and the module paths.
- Each section moves through check, then verify, as soon as it is ready. The
  verifier re-checks the evidence behind every `divergent`, `missing` or
  `partial` verdict, and each `match` on a constraint, default or error clause,
  and corrects any it cannot reproduce.
- Undocumented behaviour is found once, after all sections are merged (by the
  lead or one merge-step agent), because that needs every clause. Workers
  never fetch; they all read the one SHA the lead recorded. Only the lead can
  save the report or, with your approval, open the fix.
- Workers are read-only, so they share the checkout and need no worktrees.
- Under about 25 clauses it runs as a single agent.
- Every statement in the named section gets a row, even when its code is outside the named modules. The report counts them, and a run that returns fewer rows than that count is marked partial.

## Install

```sh
mkdir -p ~/.claude/skills/drift-check
cp -r skills/drift-check/. ~/.claude/skills/drift-check/
```

Windows PowerShell:

```powershell
$target = Join-Path $HOME '.claude/skills/drift-check'
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item -Recurse skills/drift-check/* $target
```
