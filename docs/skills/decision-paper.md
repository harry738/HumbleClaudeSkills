# Decision Paper

[Skills guide](README.md) · [Skill file](../../skills/decision-paper/SKILL.md) · Pairs with: [Articulation Check](articulation-check.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/decision-paper`, or "use decision-paper for the [topic] paper" |
| **For** | Board, ExCo or strategy papers, funding requests and options papers that ask a senior reader to decide |
| **How it runs** | A wizard: rounds of up to five questions, each with options and a recommended answer, then two approval checkpoints |
| **Writes** | The paper (in the format you ask for) and a source register for every number |
| **Changes things?** | Only the files it is asked to create |
| **Pairs with** | `grill` when the decision itself is unsettled; [Articulation Check](articulation-check.md) as the final pass |

## The six stages

```mermaid
flowchart TD
    A["1 Frame the decision<br/>Wizard rounds"] --> B{"Checkpoint 1<br/>Is this the decision?"}
    B -->|Yes| C["2 Skeleton<br/>Governing thought, non-goals, headings"]
    B -->|"Can't decide what to recommend"| G["grill<br/>on that question only"]
    G --> A
    C --> D{"Checkpoint 2<br/>Draft from this?"}
    D -->|Yes| E["3 Evidence<br/>Source register with tiers"]
    E --> F["4 Red-team<br/>Fails if, costs, strongest alternative, gates"]
    F --> H["5 Draft<br/>Answer first"]
    H --> I["6 Check and deliver<br/>articulation-check + severity checklist"]
    classDef work fill:#e7efff,stroke:#2563eb,color:#1e3a8a
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef assure fill:#d9f5ef,stroke:#0d9488,color:#134e4a
    class A,C,E,H work
    class B,D gate
    class F,I,G assure
```

## What makes it different

| Idea | What it does |
| --- | --- |
| Wizard with recommendations | Fills what it can from your files, then asks only what is open, each question with a recommended answer |
| Facts are its job | Looks up dates, costs and regulatory points itself; asks you only for decisions |
| Skeleton before prose | You approve the argument (governing thought and headings) before any drafting |
| Source register | Every number has a source, a tier (T1 to T4) and an excerpt; gaps show as `[?: data needed]` |
| Red-team | Steelmans each load-bearing claim, then attacks it; recomputes the case with every known cost; tests the strongest alternative |
| Decision gates | Each "Fails if" becomes a gate: measure, threshold, check date and action |
| Non-goals | The paper states what the organisation will not do |

## Tips

- Attach your own files (business case, cost model, risk register). Your records count as primary sources.
- Spend your time at the two checkpoints. Changing the argument there costs one message.
- Name the alternative you expect people to raise, so the red-team tests that option.
- Use compile mode when you already have a finished analysis: "use decision-paper in compile mode on [file]".

## Credits

Ideas adapted from public skills reviewed in December 2026: the decision audit and source traceability in brianlee0113/hire-your-mck (MIT), the red-team method in phuryn/pm-skills `strategy-red-team` (MIT), the non-goals rule in mohitagw15856/pm-claude-skills `strategy-memo` (MIT), and the critic stage in sruthir28/enterprise-ai-skills. No code was copied.
