---
name: spike
description: >-
  Turn a short window of plentiful tokens into as much correct, tested code as
  possible, and leave the merging for later. Use when the user types "/spike" or
  "/spike prep", or says "token spike", "burn tokens", "unlimited tokens for a
  short time", "fan out the roadmap", "build the roadmap in parallel", "build
  everything now, merge later", "prepare a spike", or "did the spike pay off".
  Reads the roadmap, splits it into lanes that share no files (MECE), builds each
  lane test-first with its own agent and worktree, attacks every result with a
  second agent, and ends with branches and a merge order. Never merges. Not for a
  throwaway prototype or research spike, and not for unattended overnight work
  (use weekend-sprint).
---

# Spike: spend a short token window on code that is right

The scarce thing is **time**, not tokens. Spend tokens on more lanes and more
checking, never on work that will be thrown away. A spike is a success when the
branches it leaves can be merged later without rework.

**Announce at start:** "I'm using the spike skill. Window: <end time>. Nothing gets merged."

Runs as **lead only**, in the user's main session. The agents it starts are
workers: they never ask the user, merge, or touch another lane.

| Command | Does |
| --- | --- |
| `/spike prep` | Steps 0 to 2 before the window opens, then stops. Builds nothing |
| `/spike` | The whole run. Uses a prepared plan if there is one |
| `/spike resume` | Picks up a spike whose session died (see Resume) |
| `/spike score` | Fills in how earlier spikes turned out (step 6) |

Everything a spike writes goes in one directory, `tasks/spike/<date>/` or the
project's own place: `plan.md`, `lanes.json`, `status/<lane>.json`, `handover.md`.
The results log is `tasks/spike/log.jsonl`. The scripts are in this skill's own
`scripts/` directory and need Node; without it, do the same check by hand and say so.

## 0. Set the box (minutes, not an hour)

- Read the clock (`date` / `Get-Date`). Get the window's end from the user; if
  they gave none, ask once and start step 1 meanwhile. Reserve the **last 20%**
  for steps 4 and 5. Prep needs no window.
- Read the project's instructions for hard stops, test commands, shared files,
  branch ownership, and whether pushing and opening PRs is allowed. **The
  project's rules win over this skill.** A big budget does not widen them.
- **Measure the machine.** It usually runs out before the tokens do. Time one
  normal test run on the base:
  `node <skill>/scripts/measure-run.mjs "<test command>"`. It prints the seconds,
  the memory used and how many runs fit at once. A red result is a red base:
  stop and tell the user. Tests that share a port, database or container run
  **one at a time** whatever the number says. Record the result in the plan.
- **Choose the number of lanes:** the lowest of the agent cap, the disk space for
  worktrees, and about twice the test runs that fit at once (agents spend much of
  their time reading and writing). Start lower if unsure, then add.
- Confirm the user wants a fan-out of this size if they haven't said so.

**If a prepared plan exists:** `git fetch`, then recheck only what can go stale:
the base SHA, open PRs and the files they touch, and items merged or taken since.
Re-cut the lanes that are affected, run the lane check again, and go to step 3.
Do the whole of step 1 again only if the plan is more than a few days old.

## 1. Take stock

- `git fetch` once. Record the base SHA. Independent new work starts from it.
- List roadmap items, open issues **and open PRs with the files they touch**.
  Check merged PRs too: a search of the code alone misses work under review.
- Sort every open item into exactly one bucket, with a reason:

| Bucket | What goes in |
| --- | --- |
| **Finish** | Work already in a branch or PR that is red, conflicted or unreviewed, and is yours to touch |
| **Build** | Specified, has a testable acceptance line, dependencies available |
| **Spec only** | Valuable but unclear or blocked: write its spec and failing tests, not its code |
| **Leave** | Owned by someone else, needs the user's decision, or hits a hard stop |

Finish comes before Build. An open PR's files count as taken: a new lane that
needs them is stacked on that branch or left out.

**Cap the unmerged pile.** Never merging has a price: branches go stale and start
to conflict. Count the open, unmerged PRs and spike branches in the project. The
cap is **10**, unless the project or the user names another number.
- **At or over the cap:** no Build lanes. Run Finish lanes, reviews, a combined
  run of the open branches, and Spec only work. Tell the user the count.
- **Under the cap:** start at most as many Build lanes as there is room for.
- Only the user can lift the cap for a run. Record it in the plan if they do.

## 2. Cut the lanes (MECE)

Use `/parallel-plan` if it is installed. Otherwise:

1. For each item, find the files it will change by searching the code, not by
   reading its title. Include its tests, and hot files such as registries,
   lockfiles, migrations, changelogs and the roadmap document.
2. Items that share a file go in the same lane, in order.
3. Shared hot files belong to the lead. Workers return the lines they want added.
4. If one big file forces everything into one lane, say so. Fewer honest lanes
   beat many that collide.

**Nothing merges here, so set each lane's starting point yourself.**
`/parallel-plan` waves expect the earlier stream to have merged:
- **Independent work** starts from the recorded base SHA.
- **Finish** starts from that PR's own branch head, and continues that branch.
- **Dependent work** goes in its provider's lane, after it. If it must be a lane
  of its own, it starts only once the provider's lane has passed step 4, from
  that branch's head. Name the provider's branch as its `base`.

Write `plan.md` (lane, items, owned paths, branch, starting SHA, acceptance line,
test command) and `lanes.json`:

```json
{
  "base": "<sha>",
  "items": ["41", "44", "52"],
  "left_out": { "52": "needs a decision on the API" },
  "lead_owns": ["CHANGELOG.md"],
  "taken": [{ "branch": "fix-login", "paths": ["src/login.ts"] }],
  "lanes": [
    { "id": "billing", "branch": "spike/billing", "items": ["41"], "owns": ["src/billing/", "tests/billing.test.ts"] },
    { "id": "login", "branch": "fix-login", "items": ["44"], "owns": ["src/login.ts"] }
  ]
}
```

`base` on a lane overrides the common one. `owns` takes plain files and
directories, not patterns. Then run:

`node <skill>/scripts/check-lanes.mjs lanes.json`

It fails if two lanes share a path, a lane needs a file held by other open work,
or an item is missing, placed twice, or left out with no reason. **Don't start
until it passes.** It can only compare the paths it is given, so also have a
second agent look for one file that two lanes both need but did not list.

Show the user the table. `/spike prep` stops here. Otherwise start; wait for a yes
only where the project or a hard stop requires it, or where the user asked to see
the plan first.

## 3. Build

One agent, one worktree, one branch per lane. Start every lane whose starting
point exists, together. Every brief stands alone and contains:

- the goal, acceptance line, owned paths, what is out of scope, and **this
  lane's own starting branch and SHA**;
- **failing test first**, then the smallest change that passes it;
- the related tests plus the project's repo-wide checks, with real output quoted;
- commit early and often, and push the branch if the project allows it, before
  any long test run and before finishing;
- never merge, never wait for CI, never edit outside the owned paths: stop and
  report instead;
- the full path of its status file, updated after every commit and test run;
- return: branch, head SHA, tests run with results, and what was **not** checked.

A status file is one small object, written only by that lane's agent:

```json
{ "lane": "billing", "branch": "spike/billing", "worktree": "<path>", "sha": "<head>",
  "stage": "building", "tests": { "command": "npm test", "sha": "<tested sha>", "result": "pass" },
  "next": "handle refunds", "updated": "<ISO time>" }
```

`stage` is one of `building`, `built`, `attacked`, `ready`, `not-ready`. The
builder sets the first two; the lead sets the rest, after the builder has ended.

Never run more full test suites at once than step 0 measured. Tests that time out
because the machine is overloaded look like bugs and waste the window.

When a lane finishes, start its review at once and give the free slot to the next
item. Don't wait for the whole wave.

**Extra tokens go here, in this order:** a second reviewer from a different angle
(security, data loss, concurrency); mutation checks (break the code, confirm a
test fails); two independent attempts at the hardest item, keeping the better
one; specs and failing tests for the Spec only bucket.

## 4. Attack

- A **different** agent reviews each lane. Its brief gives the claim and the
  diff, not the builder's reasoning, and says: prove this wrong. It re-runs the
  tests itself.
- It checks four things: does it meet the acceptance line, do the tests fail
  without the change, did it stay in its paths, did it loosen any existing check.
- Fix what is confirmed, then attack the fix. **Stop after two fix rounds**; what
  is left is written down as a known problem. Count the confirmed defects.
- Lead: run `node <skill>/scripts/check-lanes.mjs lanes.json --actual` in the
  repository. It compares what each branch really changed with what it owns.
- Lead: combine all finished lanes in a throwaway worktree and run the full suite
  there. Lanes that pass alone can still fail together. Remove that worktree
  afterwards and never push it.

At the reserved time, stop starting new lanes. Unfinished work is committed and
marked unfinished; it is not rushed to "done".

## 5. Hand over, unmerged

Push branches and open **draft** PRs only if the user or project has allowed it;
otherwise leave local commits and say so. Never merge, enable auto-merge, or
add a label that starts a merge or paid work. Save this as `handover.md` too:

```markdown
## Spike: <date>, <start> to <end>, base <sha7>
| Merge order | Lane | Branch @ SHA | Acceptance met | Tests (observed) | Attack result | Known problems |
Combined run: <lanes included, command, result>
Not finished: <lane, state, next step>
Left out: <item, reason>
Unmerged pile: <count before> → <count after>, cap <n>
Needs you: <decisions, each with a recommendation>
```

Merge order: providers before dependants, then low risk before high. A lane is
**ready** only if its tests pass, a second agent attacked it, and the combined
run passed. Anything else is listed as not ready, however good it looks.

## 6. Keep score

At handover, append one line to `log.jsonl`:

```json
{"date":"2026-01-31","minutes":90,"prepared":true,"lanes":5,"ready":4,"defects_found":7,"branches":["spike/billing"],"merged_clean":null,"merged_reworked":null,"dropped":null}
```

The last three stay `null` until someone knows. `/spike score`, or the next spike
or prep, fills them in for branches that have since been merged or closed:
- **merged clean:** nothing changed after handover except updating from the base;
- **merged reworked:** it needed more commits first;
- **dropped:** closed or abandoned.

Leave a branch that is still open out of all three. Report the share merged clean
beside the last spike's. If it falls, run fewer lanes and check more next time.
Lanes started is not a result.

## Resume

A usage limit or a dead session loses the conversation, not the work.

1. Read the clock, `plan.md`, `lanes.json` and every status file.
2. **Git is the truth, the status file is a hint.** For each lane compare its
   `sha` with the branch's real head, and look for uncommitted changes in its
   worktree. A test result counts only if its `sha` is the current head.
3. Commit uncommitted work on its own branch as unfinished, before anything else.
4. Make sure the old agent has stopped, then continue each lane from its `next`
   line in the same worktree. If the window is over, go straight to step 5.

## Rules

1. **Never merge.** A later "looks good" about one lane does not cover the others.
2. **Tokens are not the goal.** If only three lanes are independent, run three and
   put the rest into checking.
3. **No weakened checks.** Don't skip, loosen or delete a test to finish in time.
4. **Never lose work.** Commit before long runs. Never delete, reset or clean a
   branch or worktree this spike did not create.
5. **Never fabricate.** Report only results you saw. An agent's claim is not a
   result until the lead or the attacker has checked it.
