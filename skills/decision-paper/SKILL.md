---
name: decision-paper
description: "Use when building a decision paper, Board or ExCo paper, strategy paper, funding request or options paper that asks a senior reader to decide something: frames the decision, red-teams it, traces every number and drafts it answer-first."
---

# Decision paper

Build a paper that gets a decision. The reader is senior, short of time and accountable. The paper must let them decide from the first page, and survive a sceptical director, an auditor and a regulator.

This skill builds the paper. `articulation-check` is the final pass on language and structure. For a deck version, hand the approved storyline to the Org deck standard skill or the deck skill in use.

## Rules that apply throughout

- **Never invent a fact, number, quote or incident.** A number without a source becomes `[?: data needed]` and goes on the gaps list.
- **Ask, don't assume.** Questions follow the wizard rules in Stage 1: multiple choice, recommended option first with a reason in a few words, asked only when the answer changes the paper.
- **The paper shows results, not workings.** The red-team, the audit and the source register shape the paper; they are not pasted into it.
- **UK English, plain words.** Follow the Language checks in `articulation-check`.

## Stage 1: Frame the decision (wizard)

Run the frame as a short interview in rounds. Before the first round, fill every field you can from the brief, attached files and project documents. Ask only about what is still open.

| Field | Test |
|---|---|
| Decision required | One sentence, starting with a verb: "Approve...", "Endorse...", "Note...". If nothing is to be decided, label the paper "For information" and stop using this skill |
| Decision maker | A named forum or role that owns the decision (Board, ExCo, Risk Committee, CTO) |
| Deadline | The date the decision is needed, and what happens if it slips |
| Success criteria | How the decision maker will judge the outcome, as measures with numbers |
| Constraints | Budget, risk appetite, regulation, contracts, people, dates |
| Out of scope | What this paper does not decide |
| Evidence in hand | The user's files first, then public sources |

**How the wizard asks**
- **Rounds, not single questions.** Each round holds every open question that can be answered now, up to five. A question that depends on an answer still open waits for a later round, so the user is never asked to guess.
- **Every question has a recommendation.** Give 2 to 4 options, the recommended one first with a one-line reason. If there is genuinely no preference, say so and give the trade-off instead. Use a question tool with selectable options if one is available; otherwise write numbered options. The user can always type their own answer.
- **Facts are your job; decisions are the user's.** Look up what can be found: contract and renewal dates, costs in the user's files, regulatory requirements, vendor facts. Ask the user only for choices. When a fact only the user holds is missing, offer where to get it (upload a file, paste it, leave it as a gap) rather than asking them to type it out.
- **No preamble before a round and no summary after it.** Open with the first question.

**The rounds**
1. **Round 1:** decision required, decision maker, deadline, and the options in play.
2. **Round 2:** constraints, success criteria, out of scope, and each of these risk questions that applies:

| Question | What it settles |
|---|---|
| Cost of being wrong | The regulatory (FCA, PRA), financial and reputational impact if the decision proves wrong |
| Third parties and contracts | Which suppliers, contracts or renewal dates the decision depends on or changes |
| Failure and delay | What happens if delivery fails or the decision slips past the deadline |

3. **Round 3:** the skeleton confirmation at Checkpoint 2.

**Hand over to `grill` when the decision itself is unsettled.** If the user cannot choose what to decide or what to recommend (they reject every option, twice, or say they do not know yet), stop the wizard. Run the `grill` skill on that open question only. When `grill` closes it, carry its decisions table into the frame and resume the wizard. Do not hand over for missing facts; they become gaps.

Then write the **one-day answer**: what you would recommend today, in three parts. Situation (what is true now), complication (what changed or is at risk), resolution (what to do). This is a hypothesis to test, not the conclusion.

**Checkpoint 1:** show the frame as a table (field, answer, and where it came from: user, file or looked up), then the one-day answer. Ask: "Is this the decision? Build on this (Recommended) / Change the decision / Change the scope."

## Stage 2: Build the skeleton (checkpoint)

Write the argument before any prose.

1. **Governing thought:** one sentence that answers the decision. It gives the recommendation and the main reason.
2. **The bet and its non-goals:** what the recommendation is betting on being true, and two to four things the organisation will explicitly not do as a result. A strategy that gives nothing up is a list of goals.
3. **Executive summary:** three to five numbered points. Each is a full sentence that says something significant, and each becomes a section. Read alone, the points tell the whole case.
4. **Section headings are arguments:** each heading is a complete claim, not a label. "Option C costs less over three years because it removes two contracts" passes. "Cost analysis" fails.
5. **Title-only test:** read only the governing thought and the headings in order. If the logic has a gap, or a heading only describes what follows, fix it now.
6. **MECE check:** the points do not overlap, and together they cover the case.
7. **Evidence plan:** under each heading, list the evidence it needs and where it will come from. Mark evidence you do not have yet.

**Checkpoint 2 (wizard round 3):** show the skeleton. In the same round, ask any skeleton choice still open (which non-goals to commit to, the order of sections), each with a recommendation. Then ask: "Draft from this (Recommended) / Change the story or order / Add or drop a section." Do no drafting before this answer. This is the cheapest point to change the argument.

## Stage 3: Collect and trace the evidence

Keep a **source register** (a table, saved beside the draft) for every number and factual claim:

| ID | Claim or value | Source | Tier | Locator or excerpt | Date | Derived from |
|---|---|---|---|---|---|---|

- **Tier every source.** T1: primary (regulator, official statistics, filings, the organisation's own records). T2: established research firms and industry bodies. T3: reporting on someone else's number; find the primary and cite it instead. T4: blogs, vendor marketing about a market, statistics aggregators; never cite them for a number.
- **The value must appear in its excerpt.** Copy excerpts from the page or file you opened, not from memory or a search snippet.
- **Same definition:** the source measures the same thing as the claim (currency, period, population, scope).
- **Latest edition:** a source four or more years old needs a reason it still holds.
- **Calculated numbers** list their inputs and formula. **Estimates** are labelled as estimates, list every assumption, and show their basis in the paper ("12 sites × £40k per site").
- **Key numbers** (in the governing thought, executive summary or recommendation) need a second, independent source where one exists. If the two differ by more than 2%, say which you used and why.
- **Cyber and operational risk** in pounds (FAIR) or on the organisation's risk scale, never as adjectives.

## Stage 4: Red-team the recommendation

Attack the recommendation the way a sceptical director would. If you can start a subagent, give it the skeleton and the source register only, and ask it to argue against the recommendation; it must not see your reasoning. Otherwise do this as a separate pass.

**A. Load-bearing claims**
1. List every claim the recommendation rests on. Keep only the load-bearing ones: if false, the recommendation fails.
2. **Steelman, then attack.** State the strongest reason each claim might be true, then attack that version. Never invent a weakness. Say plainly which claims are well supported.
3. Write each surviving risk as **"Fails if ___"**: concrete and testable.
4. Rank by impact if wrong × likelihood of being wrong × how cheap it is to test. Keep the top three to five.

**B. The numbers**
1. **Constraints and known costs:** recompute the headline number with every constraint and every cost the evidence already names (price rises, one-off costs, exit fees, staff time). If the case holds only without one of them, that is the finding.
2. **Strongest alternative:** name the option a sceptic would propose instead, usually a smaller, staged or pilot version. Test it with the same numbers. Either show why the recommendation still wins, or change the recommendation.
3. **Failure threshold:** find the input the answer is most sensitive to and the value at which the recommendation stops being right. Give the headline as low, base and high.
4. **Consistency:** the governing thought, executive summary and headings claim no more than the evidence supports.

**C. Turn findings into the plan**
1. **Close the gap:** if the base case misses a target or breaks a constraint, size the options that would close it and say what the decision maker must approve. If nothing closes it, say what target the evidence does support.
2. **Base and stress case:** show the headline number in both, and whether the recommendation still holds under stress.
3. **Decision gates:** turn each top "Fails if" into a gate: the measure to watch, the threshold (taken from the analysis, not a round guess), the check date, and the action if it is crossed (pause, scale back, switch to the alternative).

**Triage every finding:** *body* if it changes or conditions the decision; *appendix* if it is a real objection that does not change the answer; *drop* if the evidence cannot test it. If the red-team changes the governing thought, update the skeleton and tell the user what changed and why.

## Stage 5: Draft

Use this order unless the organisation has its own template; if it does, map these parts onto it.

1. **Header:** title, forum, date, author, sponsor, classification, and the label: For decision / For endorsement / For information.
2. **Decision required:** the exact wording the forum will approve, with the cost and date.
3. **Executive summary:** the governing thought, then the three to five points. A director can decide from this page alone.
4. **Context:** situation and complication, no more than the reader needs.
5. **Options appraisal:** do nothing, minimum, recommended, and the strongest alternative from Stage 4. Same measures for each: cost (one-off and running, over the same period), benefit, risk, time to deliver, what it rules out. A table, then one paragraph on why the recommendation wins.
6. **Recommendation:** the bet, the non-goals, and the base and stress case.
7. **Financials:** totals, phasing and funding source, with every figure traced to the register.
8. **Risk, regulatory and dependencies:** top risks with owners; regulatory and contractual points that bear on the decision (for UK financial services: FCA and PRA expectations, operational resilience, outsourcing and third-party risk, where relevant); what this depends on.
9. **Decision gates and next steps:** each gate, then actions with owner and date.
10. **Appendices:** method, assumptions, source register, options considered and set aside, appendix-level red-team findings.

Drafting rules:
- Answer first in every section: the heading states the claim, the first sentence proves it, the rest is evidence.
- Every number in the text appears in the source register. Placeholders stay visible as `[?: data needed]`.
- Every risk, number or example raised early returns later as a decision, cost, control or gate. Cut the ones that do not.

## Stage 6: Check, then deliver

1. Run `articulation-check` on the draft and fix every Fail.
2. Run the checklist below. Rate each failure **High** (would change or block the decision), **Medium** (a reader would challenge it) or **Low** (polish). Fix all High and Medium.

| Check | Pass when |
|---|---|
| Decision first | Page one states what to decide, by whom, by when, at what cost |
| Title-only test | Headings in order tell the whole case |
| Options fair | The strongest alternative is in the appraisal and judged on the same measures |
| Numbers traced | Every number is in the register with a tier; no T4 sources; estimates show their basis |
| Red-team reflected | Every body finding is in the paper; claims go no further than the evidence |
| Non-goals stated | At least two explicit "we will not" statements |
| Gates real | Each gate has a measure, threshold, date and action |
| Gaps visible | Every `[?]` is listed in the delivery note with the data needed and where to get it |

3. **Deliver:** the paper in the format the user asked for (a Docs artifact by default; Word if they name it), the source register, and a short note covering: the decision asked, open gaps, any change to the governing thought after the red-team, and the High or Medium findings you could not fix.

## Compile mode

When the user gives a finished analysis and asks for it as a decision paper, the analysis is the source of truth.
- List every decision-relevant unit (the answer, each recommendation and its conditions, assumptions, ranges, alternatives, gates, next steps) and map each to its place in the paper. Critical units go in the body, never only in an appendix.
- Trace each number to the evidence if it was supplied. A number you cannot trace stays, marked as the analysis's own unverified figure, and goes on the gaps list.
- Change the meaning only to correct an error you can prove from the evidence. Log every correction with the old value, the new value and the proof.
- Skip Stage 4 unless the user asks for a red-team.

## Never

- Never present an estimate as a fact, or a T3 or T4 figure as a key number.
- Never hide a cost, constraint or failed check to make the recommendation read better.
- Never describe a colleague or team as having failed; describe earlier choices as right for their time.
- Never put internal names, figures or initiative numbers in a paper meant for an outside audience.
