# Skill Builder

[Skills guide](README.md) · [Skill file](../../skills/skill-builder/SKILL.md) · [Multi-agent contract](../multi-agent-contract.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/skill-builder`, or "turn this into a skill" |
| **Purpose** | Package a workflow that has already recurred into a short, tested SKILL.md |
| **Changes** | A draft in `tasks/skill-builder/`. A skills directory only after you approve the install |
| **Stops when** | Fewer than two past occurrences, or an existing skill already covers it. It routes or proposes an extension instead |
| **Never** | Puts a command in a skill without provenance, installs without approval, or encodes a way round a hard stop |
| **Pairs with** | `/kaizen` and `/lessons-learned` propose skills · `/remember` takes one-line rules · `/goodnight` commits the installed skill |
| **Multi-agent role** | Worker per candidate workflow drafts and is replay-tested by another agent; lead compares names and installs. Single agent for one request |

## The steps

```mermaid
flowchart TD
    A["0 · Clock + conventions<br/>skill dirs, required sections, limits"] --> B["1 · Prove it recurs<br/>git log · gh pr list · logs"]
    B --> C{"Two or more<br/>occurrences?"}
    C -->|No| X(["Reject<br/>offer /checkpoint or /remember"])
    C -->|Yes| D["2 · Check existing skills<br/>descriptions, trigger phrases"]
    D --> E{"Skill, rule,<br/>hook or script?"}
    E -->|Not a skill| R(["Route<br/>/remember · hook · script · /kaizen"])
    E -->|Overlaps a skill| P["Propose extension diff"]
    E -->|New skill| F["3 · Extract real procedure<br/>commands tagged observed / verified"]
    F --> G["4 · Choose shape<br/>name, scope, description, fan-out"]
    G --> H["5 · Draft SKILL.md<br/>+ schema if it fans out"]
    H --> I["6 · Test<br/>static · replay · edge cases"]
    I --> J{"You approve<br/>install?"}
    P --> J
    J -->|Yes| K["7 · Install<br/>explicit paths, no commit"]
    J -->|No| L(["Draft stays in tasks/"])
    classDef build fill:#e6f4ea,stroke:#16a34a,color:#14532d
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef stop fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    class A,B,D,F,G,H,I,K,P build
    class C,E,J gate
    class X,R,L stop
```

## What counts as evidence

| Command provenance | Meaning | Allowed in the skill |
| --- | --- | --- |
| `observed` | Seen in a commit, log or transcript of a past run | Yes |
| `verified` | Read now (a script's source, `package.json` scripts, Makefile), or a read-only command run once. `--help` is enough only for a command that writes | Yes |
| `observed_not_rerun` | A push, delete or deploy seen in a past run, deliberately not run now | Only inside an approval boundary |
| `unverified` | Plausible but not seen | No |

A project script is never run to learn its flags: it may ignore `--help` and do real work.
Asked for the most repeated workflow, it lists at least three candidates with counts.
Counts are of commit subjects (no merges), with each hit opened and duplicates or mere mentions dropped, and each candidate carries its `count_command`.
Each occurrence is followed to its outcome (what finally changed, what failed) with the user's approval quoted or "none recorded". Read-only commands are run once before they are tagged verified. Cron or script runs do not count as occurrences. If no separate agent can replay the draft,
the replay is `not_run` and the status is `partial`. Either way the author records one test per occurrence (what the run did, what the draft would do; a mismatch fails) and checks each writing step against the draft's own approval boundaries.

## In a multi-agent run

- Each worker gets one candidate workflow and one draft directory,
  `tasks/skill-builder/<date>-<id>/`. It never installs or edits an existing skill in place.
- A second agent that did not write the draft replays it read-only against a
  recorded past run and fills in the test results.
- After all drafts arrive, the lead compares names and trigger phrases across
  drafts and installed skills, so two skills never fight for the same phrase.
  The comparison comes back as schema-valid JSON (clashes in `overlaps`, installs in
  `needs_lead`), so the clashes reach your install decision.
- Install is lead-only and needs your approval. Output follows
  [`schemas/output.schema.json`](../../skills/skill-builder/schemas/output.schema.json).

## Tips

- Name your skills directory and required sections in `CLAUDE.md`; step 0 reads them.
- Run it after the second time you do something by hand, not the first.
