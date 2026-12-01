# Framework selection and coverage

Pin the following baseline editions; record the edition actually used and verify identifiers from the authoritative source where available. Do not silently substitute editions.

## OWASP web application Top 10:2025

Assess each category, even if the conclusion is not applicable or not assessed. These are risk themes, not a complete test specification.

- A01 Broken Access Control: server-side authorisation, object ownership, tenant isolation, privilege changes, default denial.
- A02 Security Misconfiguration: defaults, debug exposure, network/service settings, configuration precedence.
- A03 Software Supply Chain Failures: dependency integrity, provenance, build trust, update controls.
- A04 Cryptographic Failures: data protection, key lifecycle, transport, approved algorithms and randomness.
- A05 Injection: untrusted data reaching interpreters, query construction, rendering, parsing.
- A06 Insecure Design: missing security invariants, abuse cases, trust boundary and architecture flaws.
- A07 Authentication Failures: identity proof, sessions, MFA, recovery, token validation.
- A08 Software or Data Integrity Failures: integrity checks, trusted updates, deserialisation and artefact authenticity.
- A09 Security Logging and Alerting Failures: audit events, alert routing, sensitive log handling.
- A10 Mishandling of Exceptional Conditions: fail-safe errors, resource limits, rollback, transaction integrity.

Verify official naming at https://top10.owasp.org/2025/ .

ASVS 5.0.0: select applicable verification requirements and target level with rationale. Record exact requirement IDs only after checking the official catalogue at https://asvs.owasp.org/ . Cover authentication, access control, sessions, validation, cryptography, communications, APIs, configuration, data protection and error handling. Record evidence per applicable requirement rather than claiming ASVS compliance from Top 10 coverage.

OWASP API Top 10:2023: object and function authorisation, authentication, property-level authorisation, resource consumption, sensitive business flows, SSRF risk, misconfiguration, API inventory and third-party API consumption. https://owasp.org/API-Security/

## NIST CSF 2.0

Evaluate relevant outcomes from every function; use official categories/subcategories as the denominator for a scoped profile. Record current state, evidence, target state, gaps, owner and action. Mark business/organisation controls not observable from code as not assessed. Do not invent maturity or tier ratings.

| Function | Categories to consider |
|---|---|
| Govern | GV.OC, GV.RM, GV.RR, GV.PO, GV.OV, GV.SC |
| Identify | ID.AM, ID.RA, ID.IM |
| Protect | PR.AA, PR.AT, PR.DS, PR.PS, PR.IR |
| Detect | DE.CM, DE.AE |
| Respond | RS.MA, RS.AN, RS.CO, RS.MI |
| Recover | RC.RP, RC.CO |

Source: https://www.nist.gov/cyberframework and https://csrc.nist.gov/projects/cybersecurity-framework/filters .

## MITRE ATT&CK

Use Enterprise for applicable software/cloud environments; choose other matrices only when scope warrants. Record catalogue version, tactic, exact technique/subtechnique ID and source, relevance to asset and threat, existing prevention, detection telemetry, response and gap. Validate IDs against https://attack.mitre.org/ and version history. Prioritise identity, initial access, execution, persistence, privilege escalation, credential access, discovery, lateral movement, collection, exfiltration and impact where relevant. Do not assume all tactics apply; do not calculate a universal coverage percentage. No live attack simulation by default.

## Additional overlays (conditional)

- OWASP LLM Top 10:2026 and Agentic Applications Top 10:2026; MITRE ATLAS for AI-specific threats. Review agent permissions, prompt injection, tool and memory trust, human approval, inter-agent identities and output handling. Verify exact editions and IDs at https://genai.owasp.org/ and https://atlas.mitre.org/ .
- NIST SSDF SP 800-218, SLSA and OpenSSF Scorecard for secure SDLC and supply chain. https://csrc.nist.gov/projects/ssdf ; https://slsa.dev/ ; https://scorecard.dev/
- CIS Benchmarks for the actual platform/version; cloud provider security guidance, Kubernetes Pod Security Standards where appropriate. https://www.cisecurity.org/cis-benchmarks ; https://kubernetes.io/docs/concepts/security/pod-security-standards/
- NIST SP 800-207 for zero-trust design, NIST SP 800-53 as an optional detailed control overlay if specifically requested. https://csrc.nist.gov/
- Privacy/regulatory controls (e.g. UK GDPR, PCI DSS) only when scope and obligations are known; no legal compliance certification.

Use CWE for weakness classification and CVSS 4.0 for technical severity when evidence supports the vector. https://cwe.mitre.org/ ; https://www.first.org/cvss/v4.0/
