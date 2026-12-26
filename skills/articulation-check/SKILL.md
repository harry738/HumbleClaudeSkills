---
name: articulation-check
description: "Use when drafting or checking a strategy paper, Board paper, deck, exec email, Architecture Brief, briefing, LinkedIn post or talk: applies PAS, Pyramid, cross-domain synthesis and storytelling."
---

# Articulation check

**When drafting a new artefact:** use Step 1 to pick the framework and story level, apply the Step 2 checks while you write, and skip the Step 4 report.

**When checking a draft:** use this skill when the user asks to check, tighten, sharpen or "articulation-check" a draft, or before issuing a Board paper, exec email, Architecture Brief or LinkedIn content.

**Building a decision paper from scratch** (Board, ExCo or strategy paper, funding request, options paper): use `decision-paper` to frame, red-team and draft it. This skill is its final pass.

In this skill, **Org** means the organisation the author works for or writes on behalf of.

## Step 1: Classify the draft

Identify the artefact type and pick the main framework.

| Artefact | Main framework | Must open with |
| --- | --- | --- |
| Board paper or Board deck | Pyramid (Minto + SCQA) + options appraisal | The recommendation and the ask |
| Email to an executive (CTO, CISO, CIO) | Pyramid | The decision needed and the date |
| Strategy paper | Pyramid + Rumelt kernel (diagnosis, guiding policy, coherent actions) | The diagnosis in one sentence |
| Architecture Brief | Pyramid | The position or the decision |
| Spoken update or Q&A answer | PAS | The problem in one sentence |
| LinkedIn post | PAS | A pain point the reader has |
| LinkedIn article or talk | Pyramid + cross-domain | The answer |

If the type is unclear, ask one question with options and a recommended answer.

Then set the story level. Story supports the answer; it never delays it in a decision document.

| Artefact | Story level | Use |
| --- | --- | --- |
| Board paper, Board deck or exec email | Light | Answer first. Villain in the SCQA Complication; return to it in the ask |
| Strategy paper | Medium | Villain in the diagnosis; earlier answers before the guiding policy; bookend in the close |
| Architecture Brief or briefing deck | Medium | One concrete scenario after the position, brought back in the recommendation |
| AVD, ADR or options paper | Minimal | One scenario in the problem statement. No hook or suspense |
| LinkedIn, talk, video or spoken update | Full | Hook, villain and bookend |

## Step 2: Run the checks

**Pyramid (decision documents)**
1. The first sentence states the answer, the ask (money, approval) and the date.
2. SCQA opening: Situation, Complication, Question, Answer, in about four sentences.
3. Three to five supporting points. Each answers "why?" or "how?" about the top line. No overlap; together they cover the case (MECE).
4. Evidence sits under each point: data, examples, sources. Every number has a baseline, a target and a source. Claims taken from a third-party assessment cite page and section. Key numbers rest on a primary (T1) or established (T2) source, never a blog or vendor market claim; estimates show how they were built.
5. Board decision papers show options: do nothing, minimum, recommended, and the strongest alternative a sceptic would propose, each with cost, risk and benefit on the same measures.
6. The recommendation states at least two things the Org will not do as a result (non-goals).
7. Each key risk is written as "Fails if ___" and becomes a decision gate: measure, threshold, check date and action.
8. Cyber risk is shown in pounds (FAIR) or on a recognised scale.
9. Skim test: a director can decide from the top line and the first sentence of each section alone.

**PAS (short pieces)**
1. Problem: one sentence, in the reader's words.
2. Amplify: a cost, a date or a consequence. Fail it if it is only a feeling.
3. Solution: one clear action.

**Cross-domain synthesis (if a metaphor is used)**
1. The metaphor maps at least three parts of the problem. If it maps only one, recommend a plain sentence.
2. One metaphor per piece, carried through every section.
3. The solution is stated in the metaphor's terms.

**Storytelling (to the level set in Step 1)**
1. Open: the first line names the topic and raises a question. The reader soon knows where we are and who is involved. In decision documents this comes after the answer.
2. Villain: one concrete threat, never a person or a team. Build it in four steps: stack the consequences, name the outside force, list the earlier answers, say why they fall short.
3. Org limits on the villain: each consequence has a source or a FAIR figure; state what the Org owns as well as the outside force; describe earlier answers as "right for its time", not "failed".
4. Concrete words: nouns the reader can picture replace abstract terms.
5. Chekhov's gun: every risk, number and example in the opening returns later as a decision, a cost or a control. Cut the ones that do not.
6. Bookend: the close brings the opening detail back, changed.
7. Evidence: never invent a story, quote or incident. Label a made-up scenario "illustrative".

**Internal corporate readers (Org artefacts only)**
1. Contrast, if used: common belief, then what the evidence shows, then one sourced proof. Do not overstate the gap or imply that a colleague or team was wrong. Place it in the SCQA Complication (Board paper, Board deck, exec email), in the diagnosis (strategy paper) or after the position (Architecture Brief, briefing deck). Do not use it in an AVD, ADR or options paper.
2. Every sentence earns its place: cut each one the reader does not need to decide or act. Keep risks, conditions, assumptions and sources.
3. Clear next step: the reader can name the decision or action, the owner and the date. If no action is needed, the piece says "for information".
4. Spoken briefings only: mix short and medium sentences, and say the main message twice, once in full and once in plain words.
5. Fail any suspense or delayed reveal, emotional trigger words, fear or shock, and provocative claims.

**Language**
1. Sentences under 25 words; paragraphs of three sentences or fewer. ASD-STE100 style for Org artefacts.
2. UK English. No filler or AI-sounding words: leverage, robust, seamless, holistic, unlock, game-changer, delve, landscape, journey, empower, cutting-edge, in today's fast-paced world.
3. Specifics over adjectives: numbers with units, names, dates.

**Audience safety**
1. LinkedIn and public talks: no Org-internal facts, figures, names, vendors or initiative numbers.
2. Org artefacts: initiative names identical throughout; initiative IDs follow the Org naming convention.

## Step 3: Suggest Legos for thin sections

Where a section is thin, recommend one building block: pain point, personal story, statistic (with source), metaphor, quote (with citation), reframe, or a what / how / why question.

## Step 4: Output

Return, in this order and nothing else:

1. **Verdict** in one line: Ready, Minor fixes, or Restructure.
2. **Rewritten top line**: the answer-first sentence (or PAS hook) as it should read.
3. **Findings table**:

| # | Check | Result | Severity | Where | Fix |
| --- | --- | --- | --- | --- | --- |

   Result is Pass, Fail or Partial. Severity, for each Fail or Partial: High (would change or block the decision), Medium (a reader would challenge it) or Low (polish). Order by severity, highest first. Ten rows at most.
4. **One Lego to add**, if any section is thin.

Do not rewrite the whole draft unless asked. Do not add facts or figures: where a source is missing, flag it as a gap.
