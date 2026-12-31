# Gate checks

Each gate lists what to check, how, and what counts as a pass. Adapt commands to the platform (GitHub, GitLab, other). Examples use `git` and the GitHub REST API through `gh api`; replace `{owner}/{repo}`.

## G0 Scope

- What is published: source only, or also binaries, container images, packages, model weights, datasets, docs site?
- Which directories are product code and which are internal (plans, research, reviews, customer notes, scraped material)?
- Who is the intended audience and how will it be used (library, self-hosted app, hosted service, CLI)?
- Baseline facts:

```sh
git rev-parse HEAD; git status --short | head
git for-each-ref --format='%(refname)' | wc -l
gh api repos/{owner}/{repo} --jq '{private, license: .license.spdx_id, default_branch}'
gh api "repos/{owner}/{repo}/pulls?state=all&per_page=100" --jq length   # page with &page=N
gh api "repos/{owner}/{repo}/actions/runs?per_page=1" --jq .total_count
gh api repos/{owner}/{repo}/releases --jq length
```

Pass: a written include/exclude list the user agrees with.

## G1 Ownership and right to publish

Ask the user; do not guess. Record their answers, not their contract text.

- Employment: does an employment contract, IP assignment or outside-activities policy give the employer rights over this work (made on work time, work equipment, or related to the employer's business)? Some employers require written approval to open-source.
- Clients and contractors: was any part written for a client or under a services agreement?
- Co-authors: did anyone else contribute? Have they agreed to the licence? If not, their code needs consent or removal.
- Copied code: snippets from Stack Overflow (CC BY-SA), blog posts, other repos, AI tools. Check terms of the source and of any AI tool used.
- Name: is the project name free to use? A quick search of the relevant trademark register and package registries avoids a forced rename later. A formal clearance is legal work.

Pass: user confirms they may publish under their own name (or their organisation's) and any third-party code is identified. This gate is the user's call.

## G2 Outbound licence

Recommend one, with the reason. Common choices:

| Goal | Licence | Notes |
|---|---|---|
| Maximum adoption, simple | MIT | Short; no explicit patent grant |
| Adoption plus a patent grant | Apache-2.0 | Needs NOTICE handling; section 6 grants no trademark rights |
| Changes to the code must stay open | GPL-3.0-or-later | Copyleft on distribution |
| Network service changes must stay open | AGPL-3.0-or-later | Copyleft also on network use |
| File-level copyleft, mixes with proprietary | MPL-2.0 | |
| Docs, images, non-code content | CC BY 4.0 | Not for code |

- Check compatibility with G3: for example, GPL dependencies linked into an Apache-2.0 or MIT project can force the combined work to GPL when distributed.
- Use the exact SPDX identifier and the full, unmodified licence text from the official source (<https://spdx.org/licenses/>, <https://choosealicense.com/>).
- Decide whether contributors sign a CLA or a DCO, or contribute "inbound = outbound" under the licence (simplest; Apache-2.0 section 5 covers it).
- Name and logo: say in THIRD_PARTY_NOTICES or README that the licence does not grant trademark rights, if the user wants to keep the brand.

Pass: one SPDX licence chosen by the user, compatible with the inventory.

## G3 Licence inventory

Build a table: component, version, how it is used (bundled, linked, installed at build time, downloaded by the user, dev only), licence, source of the licence information, issue.

- Package dependencies: read licences from lock files and package metadata (`pip-licenses`, `npm ls --all` with `license-checker`, `cargo deny`, `go-licenses`, or the registry). Only runtime/shipped dependencies matter for distribution; list dev tools separately.
- Vendored code, copied files, fonts, icons, images, sample data, test fixtures. Fixtures that are real customer documents or personal data must go.
- Binaries and container base images: a published container image distributes every package inside it.
- **AI models and weights**: check the model card licence for each default model. Several popular models carry research-only or non-commercial terms, or acceptable-use policies. If the software downloads a model at run time, the user's software does not ship it, but the default choice still affects users; state the model licence in THIRD_PARTY_NOTICES.
- Datasets: check licence and whether personal data is inside.
- Flags: copyleft in a permissive project, non-commercial, no licence at all ("all rights reserved"), field-of-use limits, unknown.

Pass: no incompatible or non-commercial component in the default build, or a documented decision to keep it optional.

## G4 Confidentiality and secrets

Scan **everything that will become public**: every branch, tag, PR head, and all history, not just the current tree. If a clean snapshot is chosen, scan the snapshot too.

```sh
# fetch every ref, including PR heads (GitHub)
git fetch origin '+refs/heads/*:refs/remotes/origin/*' '+refs/tags/*:refs/tags/*' '+refs/pull/*/head:refs/pull/*/head'
gitleaks git --redact --log-opts="--all" .
# trufflehog prints the raw secret, so keep only its location (needs jq)
trufflehog git file://. --no-verification --no-update --json |
  jq -c '{detector: .DetectorName} + (.SourceMetadata.Data.Git | {commit, file, line})'
```

`--no-verification` matters: by default trufflehog tests each secret it finds against the provider's live service. Ask before turning that on.

Then search for project-specific leaks that secret scanners miss:

| Look for | Example check |
|---|---|
| Personal email in commits | `git log --all --format='%ae %ce' \| sort \| uniq -c` |
| Private links in commit messages and PR bodies | `git log --all --format=%B \| grep -Ei 'https?://[^ ]*(internal\|corp\|private\|chat\|session)'` |
| Personal names, client names, employer names, in every version of every file | `git log --all -m -i -G'<name>' --format='%h' --name-only` (text files only) |
| The same names in commit messages and authors | `git log --all --format='%h %an %cn %s %b' \| grep -i '<name>'` |
| The same names in file names | `git log --all -m --format= --name-only \| sort -u \| grep -i '<name>'` |
| Local paths and hosts | `C:\Users\<name>`, `/home/<name>`, private IP ranges, internal hostnames |
| Internal documents | plans, reviews, roadmaps, research, customer notes, meeting notes |
| Third-party text | scraped pages, copied documentation, competitor material |
| Image metadata | `exiftool -a -G1` on every image in history: GPS, author, software, C2PA, XMP |
| Office/PDF metadata | author, company, last modified by, comments, tracked changes |
| CI | Actions logs and artifacts, if history and runs move with the repo |

- Report counts and locations, never secret values.
- Any real secret: tell the user to rotate it now, whatever the history decision.
- PR bodies, issues, review comments and wiki pages are public too if the existing repository is flipped.

Pass: no secrets, personal data or confidential material in what will be published, verified by tool output.

## G5 History decision

See [history-and-snapshot.md](history-and-snapshot.md). Pass: user has chosen, and the chosen path has been scanned.

## G6 Governance files

Minimum for any public repo: LICENSE, README (what it is, status, install, use, licence), SECURITY.md, CONTRIBUTING.md, CODE_OF_CONDUCT.md.

Add where relevant:

- PRIVACY.md: the software handles user data or files, or has optional network features.
- RESPONSIBLE_USE.md: the software can be misused, or gives results people might over-trust (detectors, scanners, AI output).
- THIRD_PARTY_NOTICES.md (and NOTICE for Apache-2.0): bundled or default third-party components, models, assets, brand terms.
- Issue and PR templates; `.github/ISSUE_TEMPLATE/config.yml` pointing security reports to private reporting.
- `.gitignore` entries for local overrides, `.env`, real sample files; `.dockerignore` if there is a Dockerfile.
- README: remove internal wording ("the owner's server", private hostnames, internal ticket IDs).

Pass: minimum set present and filled in, no unfilled placeholders.

## G7 Security CI and repository settings

See [security-ci.md](security-ci.md).

- Tests and lint run on every PR.
- Branch protection or a ruleset on the default branch: require PRs and passing checks, block force pushes and deletion. Turn this on **now**, even while private.
- Secret scanning and push protection, private vulnerability reporting, dependency alerts (free on public GitHub repos; enable immediately after the flip).
- Code scanning (for example CodeQL) for the project's languages.
- Commit email privacy: maintainers use a noreply address; block pushes that expose a private email.

Pass: protection on, tests green, the security settings listed for after launch.

## G8 Supply chain

- Lock files with hashes or integrity fields; reproducible installs.
- Workflow `permissions:` set to read-only by default; write scopes only per job.
- Third-party actions pinned to a full commit SHA; `persist-credentials: false` on checkout where pushing is not needed.
- No `pull_request_target` running untrusted code; no secrets exposed to fork PRs.
- Dependency update bot (Dependabot or Renovate) for packages, actions and base images.
- Container image scan (Grype or Trivy) if images are built.
- Later, not blocking for a small project: SBOM in releases, signed tags or artifacts, provenance attestations, OpenSSF Scorecard.

Pass: pinning and least-privilege permissions in place.

## G9 Release

Follow [launch-checklist.md](launch-checklist.md). Every step that publishes or changes visibility is **ASK FIRST**.
