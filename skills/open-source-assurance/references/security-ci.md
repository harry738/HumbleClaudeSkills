# Security CI and repository settings

## Workflows to add

| File | Purpose | Template |
|---|---|---|
| `.github/workflows/codeql.yml` | Code scanning for the project's languages | [templates/github/codeql.yml](../templates/github/codeql.yml) |
| `.github/workflows/container-scan.yml` | Build the image and fail on fixable high/critical CVEs | [templates/github/container-scan.yml](../templates/github/container-scan.yml) |
| `.github/dependabot.yml` | Weekly updates for packages, actions, base images | [templates/github/dependabot.yml](../templates/github/dependabot.yml) |
| `.github/PULL_REQUEST_TEMPLATE.md` | What, why, how tested, checklist | [templates/github/PULL_REQUEST_TEMPLATE.md](../templates/github/PULL_REQUEST_TEMPLATE.md) |
| `.github/ISSUE_TEMPLATE/config.yml` | Send security reports to private reporting | [templates/github/issue-config.yml](../templates/github/issue-config.yml) |

Keep the existing test workflow; make sure it runs on `pull_request` and has `permissions: contents: read`.

## Pinning actions

Templates reference actions by tag so they do not carry stale SHAs. Before committing, replace each tag with the full commit SHA of that release and keep the tag in a comment:

```sh
gh api repos/actions/checkout/git/ref/tags/v4 --jq .object.sha   # follow annotated tags with git/tags/<sha>
```

```yaml
- uses: actions/checkout@<40-char-sha> # v4.x.y
```

Dependabot's `github-actions` ecosystem keeps the SHAs current.

## Private repositories

Some security features need a paid plan on private repositories (on GitHub, code scanning uploads and secret scanning need Advanced Security). Guard such jobs so they do not fail before launch:

```yaml
if: ${{ !github.event.repository.private }}
```

## Settings to apply (GitHub)

Before launch, while private:

- Branch protection or ruleset on the default branch: require a PR, require the status checks, block force pushes and deletion.

Right after the repository is public (free on public repositories):

- Private vulnerability reporting.
- Dependabot alerts and security updates.
- Secret scanning and push protection.
- Code scanning default or advanced setup.

Maintainer account:

- Settings, Emails: keep email private and block command-line pushes that expose it.
- Local clones: `git config user.email <id>+<login>@users.noreply.github.com`.
- Two-factor authentication on.

Check with:

```sh
gh api repos/{owner}/{repo} --jq .security_and_analysis
gh api repos/{owner}/{repo}/branches/{branch}/protection   # 404 means none
gh api repos/{owner}/{repo}/rulesets
```

## Proportionate extras (later)

SBOM attached to releases, signed tags, build provenance attestations, OpenSSF Scorecard, fuzz tests for parsers, CODEOWNERS for multi-maintainer projects, coverage targets tied to risky code paths rather than a global number.
