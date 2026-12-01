# Optional tools and execution controls

No tool is required to begin. Do not auto-install or execute repository-supplied wrappers. Verify trusted executable path/version and safe arguments; inspect scanner configuration for custom scripts, plugins, network transmission and secret exposure before running. Prefer static reads in the authorised workspace.

| Purpose | Candidate tools | Caveat |
|---|---|---|
| Source static analysis | Semgrep, CodeQL | Avoid build modes that execute target code without approval |
| Dependencies / SBOM | OSV-Scanner, Syft, Grype, Trivy | Offline data may be stale; external lookups need approval if they disclose project data |
| Secrets | Gitleaks, TruffleHog | Disable live credential verification; redact all values |
| IaC / container config | Checkov, Trivy | No remote modules or image pulls without approval |
| CI workflows | zizmor, actionlint | Inspect untrusted PR context and permissions |
| Language-specific checks | Bandit, gosec, cargo audit, npm audit, pip-audit | Network/build side effects vary; inspect before use |
| Dynamic testing | Existing approved test harness | Separate explicit permission, disposable environment, synthetic data |

Record versions, database dates, configuration, target, exit status, errors and actual coverage. Never confuse a scan failure or missing tool with a clean result. Do not run commands on production or transmit credentials. No dependency on upstream skills; optional integrations must be separately installed and reviewed by the user.
