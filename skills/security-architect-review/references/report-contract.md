# Report contract

Default to chat; create files only when explicitly authorised. Use a unique run ID and commit SHA. Recommended report directory contents:

- executive-summary.md: scope, business impact, top risks, immediate actions, confidence, limitations and release recommendation (advisory).
- architecture.md: component/data-flow/trust-boundary diagrams, inventory, identity and deployment model, documented vs observed state, target-state design.
- threat-model.md: assets, abuse cases, STRIDE, relevant ATT&CK techniques, preventive/detective/recovery gaps.
- findings.md and findings.json: stable SAR-NNN identifiers, adjudicated findings, evidence and prioritisation.
- coverage.csv: framework, version, control/category ID, applicability, status, evidence, finding IDs, owner, target state and gap. Status: effective, partial, ineffective, not assessed, not applicable. Explain N/A; missing evidence is not a pass.
- remediation-roadmap.md: urgent containment recommendations, 0–30 / 31–90 / later work, owner suggestion, dependencies, design alternatives, acceptance criteria and retest plan.
- evidence-index.md: source path/line ranges, SHA, tool versions, redacted commands/results, independent review notes, rejected candidates, excluded surfaces and limitations.

For each finding: ID, title, type, severity, confidence, status, affected assets, source locations, evidence, failed invariant, preconditions, business impact, compensating controls, verified framework mappings, recommendation and retest criteria. Use redacted excerpts only. A CVSS vector and numeric score are optional and must agree. Never report an unverified hypothesis as confirmed. Do not provide weaponised exploit instructions.

Count coverage using applicable assessed items / applicable total within the declared inventory; show not-assessed counts and unknown denominators separately. Avoid averaging unlike frameworks or claiming overall maturity. Report assurance independence and runtime evidence limits. A clean report means no confirmed findings in assessed scope, not absence of vulnerabilities. Risk acceptance belongs to the owner.
