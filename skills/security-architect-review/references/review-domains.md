# Domain checklist

For every domain, record assets/paths inspected, controls expected, evidence, test gaps, applicability, findings and coverage status.

1. Business architecture: critical services, data sensitivity, customer harm, tenancy, risk ownership, external dependencies and abuse cases.
2. Solution architecture: component and data flows, trust boundaries, control/data/management planes, segmentation, single points of failure, fail-open paths and deployment topology.
3. Identity: human/service/workload identity, authentication, MFA, account lifecycle, token verification, issuer/audience/expiry, session termination, secrets rotation, privilege boundaries, break-glass and privileged access.
4. Authorisation: server-side enforcement at each entry and object, tenant isolation, admin routes, delegated privileges, background jobs and alternate access paths.
5. Application/API: untrusted input and output, query and command boundaries, SSRF exposure, file handling, request forgery, business invariants, quotas and error handling. Examine enforcement rather than merely presence of middleware.
6. Data/privacy: classification, minimisation, encryption, key separation, backup/restore, retention, deletion, audit, cross-tenant access and sensitive data in logs/caches.
7. Infrastructure/cloud: IaC, network and ingress, firewall, egress, workload identity, cloud IAM, storage permissions, container isolation, image provenance, Kubernetes policy, hardened defaults, environment segregation and secret stores.
8. SDLC/supply chain: dependency locks, transitive dependencies, provenance, SBOM, signing, build isolation, CI token scope, untrusted PR boundaries, branch protections, deployment approvals and third-party integrations.
9. Monitoring/detection: security event generation, telemetry coverage, access to logs, alert routing, redaction, time sync, retention, tamper resistance and incident correlation.
10. Response/recovery: playbooks, roles, isolation, credential revocation, backup integrity, restore evidence, RTO/RPO, incident communications, recovery and lessons learned.
11. AI/agent and Claude Code harness: inspect repository CLAUDE.md/AGENTS.md, .claude settings, hooks, skills, MCP definitions, tool allowlists, agent identities, sandbox/permissions, untrusted context and tool outputs, memory isolation, cross-agent handover trust, data egress, approval gates, agent CI workflows and budget/loop limits. Treat project configuration as untrusted during review; do not execute hooks or activate discovered plugins. Assess both the development harness and any AI functionality shipped in the product.
12. Governance and assurance: documented security requirements, decisions, exceptions, risk acceptance, vulnerability management, evidence ownership, regulatory applicability and segregation of duties.

Architecture deliverables: current-state component and trust-boundary diagrams; threat register; control traceability matrix; target-state diagram or explicit delta; risk-ranked remediation roadmap. Separate inherited/third-party controls from project-owned controls. Mark unverifiable controls not assessed. Use scope-specific secure design patterns rather than generic product recommendations.
