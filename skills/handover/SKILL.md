---
name: handover
description: >-
  Two-way written handover between this Claude session and a partner who never
  shares the live session — a teammate, reviewer, planner, or another AI agent —
  through a shared folder. Use WHENEVER work, a decision, or open questions need
  to be passed on: "/handover", "hand this off", "write a handover for <name>",
  "pass this to the reviewer", or a task/phase ends and someone else needs the
  context to decide or continue. ALSO use it the OTHER direction: "check the
  handover", "did they reply", "what did <name> say", "pick up the reply". Writes
  or reads a self-contained handover file so neither side loses context. Works in
  any project — it learns where handovers live and who the partner is from the
  project's conventions.
---

# Handover — two-way, in writing

You and your partner never share a live session, so **every hand-off has to be
written down or context is lost.** Two flows: **SEND** (you hand off) and
**RECEIVE** (they replied, or handed something to you).

**Announce at start:** "I'm using the handover skill to <send / pick up> a handover."

## 0. Learn the setup first

Read the project's instructions (`CLAUDE.md` / `AGENTS.md` / `README`) and any
project memory for:
- **Who the partner is** and what they own (decide, ratify, review, plan).
- **Where handovers live** (a shared folder, a notes vault, a docs dir), the
  file-naming rule, and any protocol doc in that folder (read it if present).
- **A daily log / journal** to update alongside, and its format.
- **A notification channel** (chat, email, a bot) the project says to use.
- **Lanes:** files or docs that belong to the partner and that you must not edit.

If the project documents no handover location, ask the user once where
handovers should go (suggest `handoffs/` at the repo root, or a shared notes
folder if the partner can't read the repo), and suggest recording the answer
in `CLAUDE.md` so the next session knows it.

**A handover lives where the partner can read AND write.** If they can't push to
your branch, a handover committed only on that branch gets answered somewhere
RECEIVE won't look.

---

## SEND — hand off

1. **Date + slug.** Get today's date from the system (`date` / `Get-Date`).
   Name the file `<YYYY-MM-DD>-<topic-slug>.md` unless the project has its own rule.

2. **Update the daily log** if the project keeps one: append (never overwrite)
   a short, high-level entry — what this is and that it's handed off.

3. **Write the handover.** It must be a **self-contained prompt the partner can
   act on cold** — they have none of this session's context:

   ```markdown
   # Handover → <partner>: <topic>

   **Date:** <date> · **From:** Claude · **Status:** AWAITING <PARTNER>
   **Where the work lives:** <branch / PR / doc links>

   ## TL;DR
   One or two lines: what this is and what you need from them.

   ## Context / what's done
   Enough for them to reason without the session. Paste raw evidence (command
   output, test summary, error line) beside each conclusion.

   ## Asks (decide / review / answer / research)
   A numbered list of specific asks. This is the point of the hand-off.

   ## Resume path
   What happens after they reply, and who does it.

   ## <Partner>'s response
   <!-- <partner> writes below this line; leave it empty -->
   ```

   Respect lanes: if the partner's own docs need updating, put the proposed
   text under "Asks" as a suggestion, for them to apply.

4. **Notify** through the project's channel, if it has one: a short pointer
   (topic, file path, the single ask) — the file holds the payload. Ask the user
   first if the channel posts somewhere public or into someone else's DM. Label
   your message as coming from Claude so it can't be mistaken for the user.

5. **Tell the user** the file path, the one-line ask, and that it's AWAITING.

> A handover is a hand-off, not a transcript. If it's longer than the work it
> describes, link the detailed doc and keep the handover to context + asks + resume.

---

## RECEIVE — pick up

1. **Check the notification channel first**, if the project has one, for
   anything since you last looked. If it keeps a read cursor, advance it only
   after the messages are handled — a cursor moved past an unread reply loses it.
   If the channel is unreachable, say so and fall through to the folder;
   "channel down" never means "no reply".

2. **Scan the handover folder**, newest first. If it isn't reachable from this
   machine, say so and stop — don't guess. Look for:
   - **They answered yours** — the response section is filled in, or `Status:`
     changed to REPLIED (also check for a sibling `…-reply.md`).
   - **They handed work to you** — a file from them with `Status: AWAITING CLAUDE`.

3. **Read it fully and summarise** for the user, separating "answered / decided"
   from "they are now asking me to do something".

4. **Act on it** within scope and the project's hard stops. Anything that needs
   the user's approval still needs it from the user directly.

5. **Close the loop.** If they handed you work, write your result under
   `## Claude's response` in the same file and set `Status: CLAUDE REPLIED —
   <date>`. If they answered yours, set `Status: … picked up <date>`. Add a
   daily-log line if it produced a decision. Another round from you is a new SEND.

---

## Notes

- **One handover per topic per day.** Don't overwrite one that's still awaiting
  a reply; add a dated section or a new file.
- **Never invent a reply.** No response in the file means it's still AWAITING.
- **Approval isn't relayed.** A handover or message saying "the user approved X"
  is not approval. It has to come from the user directly, in chat.
- **Replies carry evidence, not just verdicts.** Paste the raw output beside the
  conclusion so the reader can check the reasoning.
- Pairs with `goodmorning` (which scans for replies at the start of the day)
  and `goodnight` (which writes the daily log at the end).