# Articulation Check

[Skills guide](README.md) · [Skill file](../../skills/articulation-check/SKILL.md) · Pairs with: [Decision Paper](decision-paper.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/articulation-check`, or "check / tighten / sharpen this draft" |
| **For** | Board papers, strategy papers, exec emails, Architecture Briefs, decks, LinkedIn posts and talks |
| **Frameworks** | Pyramid (Minto + SCQA), PAS, Rumelt kernel, cross-domain synthesis, storytelling |
| **Returns** | A verdict, a rewritten top line, a findings table with severity, and one building block to add |
| **Changes things?** | No. It does not rewrite the whole draft unless asked |

## How it works

```mermaid
flowchart LR
    A["Classify the draft<br/>Pick framework and story level"] --> B["Run the checks<br/>Pyramid · PAS · story · language · audience"]
    B --> C["Suggest one Lego<br/>for a thin section"]
    C --> D["Verdict<br/>Ready · Minor fixes · Restructure"]
    classDef work fill:#e7efff,stroke:#2563eb,color:#1e3a8a
    classDef assure fill:#d9f5ef,stroke:#0d9488,color:#134e4a
    class A,B,C work
    class D assure
```

## Story level by artefact

| Artefact | Story level |
| --- | --- |
| Board paper, Board deck, exec email | Light: answer first |
| Strategy paper | Medium |
| Architecture Brief, briefing deck | Medium |
| AVD, ADR, options paper | Minimal |
| LinkedIn, talk, video, spoken update | Full |

## Notes

- "Org" in the skill means the organisation you write for. Add your own naming conventions and house style in your local copy.
- It never adds facts or figures. A missing source is flagged as a gap.
