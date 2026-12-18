# Launch checklist

Copy into the chat or a private runbook and fill in. Steps marked **ASK FIRST** change something outside the session or cannot be undone: get the user's explicit go-ahead for each one at the time, and let the user do them if they prefer.

## Before launch

| # | Step | Owner | Done |
|---|---|---|---|
| 1 | Protect the default branch now (PRs and checks required, no force push) | User or Claude (**ASK FIRST**) | [ ] |
| 2 | Confirm right to publish: employer, clients, co-authors (G1) | User | [ ] |
| 3 | Choose the licence (G2) and add LICENSE with the full text | User decides, Claude drafts | [ ] |
| 4 | Licence inventory done, no incompatible or non-commercial default components (G3) | Claude | [ ] |
| 5 | Secret and confidentiality scan of all refs, PR heads and history, results recorded (G4) | Claude | [ ] |
| 6 | Rotate any secret that was ever pushed | User | [ ] |
| 7 | Decide clean snapshot or publish history (G5) | User | [ ] |
| 8 | Governance files filled in, no placeholders (G6) | Claude, user reviews | [ ] |
| 9 | Security CI and dependency updates added, actions pinned (G7, G8) | Claude, user reviews | [ ] |
| 10 | README reads well for an outsider: what, status, install, use, limits, licence | Claude, user reviews | [ ] |
| 11 | Merge the prep PR | User | [ ] |

## Publish

| # | Step | Owner | Done |
|---|---|---|---|
| 12 | Build the snapshot (if chosen) and review its file list | Claude or user | [ ] |
| 13 | Rename the old repository, if needed (**ASK FIRST**) | User | [ ] |
| 14 | Create the new repository **private**, push the snapshot (**ASK FIRST**) | User or Claude | [ ] |
| 15 | CI green on the new repository | Claude checks | [ ] |
| 16 | Branch protection and maintainer email privacy on the new repository | User | [ ] |
| 17 | Final review of the repo page, README render, About text and topics | User | [ ] |
| 18 | **Change visibility to public (ASK FIRST; cannot be fully undone)** | User | [ ] |
| 19 | Turn on private vulnerability reporting, secret scanning, push protection, Dependabot alerts, code scanning | User | [ ] |
| 20 | Tag and publish the first release, marked pre-release if below 1.0 (**ASK FIRST**) | User or Claude | [ ] |
| 21 | Publish packages or container images, if any (**ASK FIRST**) | User | [ ] |

## After launch

- Watch the first CI runs, Dependabot PRs and code scanning alerts.
- Check the repository's Insights, Community Standards page for missing files.
- Keep internal notes in the private repository.
- Later: trademark search, SBOM, signed releases, scorecard, fuzzing.

Not legal advice: get qualified advice where a step depends on a legal question.
