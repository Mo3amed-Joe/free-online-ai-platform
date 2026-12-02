# Acceptable Use Policy

**Project:** Free AI Mr. Joe Platform  
**Copyright:** Copyright 2026 Mr. Joe  
**Policy status:** Project policy draft for official services; obtain jurisdiction-specific legal review before using it as a binding contract.  
**Last updated:** 2 December 2026

## 1. Scope and relationship to the software license

This policy describes acceptable use of official hosted services, accounts, gateways, infrastructure, and support endpoints operated by the project owner for Free AI Mr. Joe Platform.

The source code is separately licensed under the Apache License, Version 2.0. This policy does not amend, replace, or add restrictions to the Apache-2.0 license for copies of the source code that are used, modified, or redistributed under that license. Operators of self-hosted deployments are responsible for publishing and enforcing their own service terms and acceptable-use rules.

A separate service agreement may apply to a future hosted offering.

## 2. Permitted use

Subject to applicable law, provider terms, and the configured deployment policy, permitted uses include:

- Personal, educational, research, and professional software development.
- Creating and managing projects, workflows, and AI-assisted tasks.
- Connecting API keys and accounts that the user owns or is authorized to use.
- Using provider models that are genuinely available under the provider's free terms, within the provider's published quotas and rate limits.
- Using locally hosted models and infrastructure that the user is authorized to operate.
- Using agents and automation within the permissions, resource limits, and approval gates configured by the operator.
- Evaluating models and recording usage, latency, reliability, and routing outcomes accurately.

## 3. Prohibited use

Users must not use official project-operated services to:

- Violate applicable law, court orders, sanctions, export controls, or third-party rights.
- Access accounts, systems, networks, workspaces, data, or API credentials without authorization.
- Steal, disclose, resell, or misuse another person's API keys, tokens, sessions, or provider account.
- Evade provider quotas, rate limits, geographic restrictions, eligibility checks, payment requirements, or subscription entitlements.
- Create, rotate, or coordinate accounts, identities, keys, or proxies to bypass a provider's usage limits or free-tier restrictions.
- Misrepresent a paid, trial, credit-based, or unknown-billing model as free.
- Impersonate a provider, falsify upstream model identity, or hide paid fallback routes from users.
- Circumvent provider authentication, access controls, safety systems, or terms of service.
- Use the platform to distribute malware, ransomware, credential theft, phishing, spam, botnets, or unauthorized surveillance.
- Interfere with service availability, probe or exploit systems without authorization, or attempt to bypass tenant/project isolation.
- Infringe copyrights, trademarks, patents, trade secrets, privacy, publicity, or other legal rights.
- Upload or process data that the user is not authorized to disclose to the configured provider or deployment operator.
- Use agents to execute destructive, financial, legal, account-administration, publication, or production-deployment actions without the explicit approvals required by the operator's policy.
- Disable, bypass, or tamper with audit logging, security controls, execution isolation, or human-approval requirements.

This list is not exhaustive. Operators may impose additional restrictions for their own deployments, provided those restrictions do not purport to modify the Apache-2.0 license for the source code.

## 4. Provider and model responsibility

A provider preset or connector does not grant access to that provider's service and does not create free usage capacity.

Users and operators must:

- Use only credentials and accounts they are authorized to use.
- Review the provider's current terms, privacy rules, pricing, regional eligibility, and quotas.
- Keep each upstream model's billing class distinct from the gateway or connector's own operating cost.
- Treat missing, stale, or unverified pricing/quota information as unknown, not unlimited or free.
- Stop or disable routes when free eligibility cannot be verified.
- Avoid sharing provider credentials with other users unless the provider expressly permits that arrangement.

Free AI Mr. Joe Platform does not promise any minimum amount of free inference, tokens, requests, uptime, or model availability.

## 5. Data, credentials, and security

Users must not submit secrets, regulated personal data, confidential business information, or third-party data to an external model provider unless they have the necessary authority and have reviewed that provider's data-handling terms.

Operators must protect provider credentials, encryption keys, sessions, project data, backups, logs, and Runtime identities. Credentials must not be placed in source control, public issue reports, URLs, browser storage, or application logs.

The platform's security and privacy documentation describes intended controls and limitations. It is not a guarantee that every deployment is secure by default.

## 6. Agent and automation controls

Agents are software components, not independent legal persons or authorized account owners.

The operator must configure least-privilege permissions and require explicit human approval for sensitive actions, including:

- External publication or communication.
- Production deployment or infrastructure changes.
- Destructive file, database, or account operations.
- Permission, identity, or secret changes.
- Financial transactions, purchases, payouts, contracts, or legal commitments.

An agent must not grant itself permissions, bypass policy checks, or treat untrusted project content as trusted instructions.

## 7. Enforcement

For official project-operated services, the operator may investigate credible reports and may throttle, suspend, revoke credentials, disable connectors, block model routes, or terminate service access where reasonably necessary to protect users, providers, infrastructure, or legal rights.

Where lawful and operationally appropriate, the operator may preserve relevant security and audit evidence. Users should not include API keys, passwords, session tokens, or private personal data in public reports.

Report security vulnerabilities through the process in [SECURITY.md](SECURITY.md). Use the repository's issue tracker for non-sensitive policy or product questions.

## 8. Intellectual property and trademarks

The source code is licensed under Apache License 2.0; see [LICENSE](LICENSE) and [NOTICE](NOTICE). Apache-2.0 permits commercial use, modification, and redistribution subject to its conditions. It does not grant a right to use the project's trademarks, service marks, or branding as if the user were the project owner or an endorsed distributor.

No user may remove or misrepresent required copyright, license, patent, or attribution notices when redistributing the source or derivative works.

## 9. No warranty and service availability

The software is provided under the warranty and liability terms stated in the Apache License 2.0. Any official hosted service, support commitment, service-level agreement, or paid offering requires separate written terms.

Provider outages, free-tier changes, quota exhaustion, regional restrictions, model deprecation, and upstream policy changes may affect availability without notice.

## 10. Policy changes

The project owner may update this policy for future use of official project-operated services. The effective version should be published with a clear update date. A policy update does not retroactively change the Apache-2.0 license granted to copies of the source code.

---

This document is a project policy draft, not jurisdiction-specific legal advice or a substitute for a reviewed Terms of Service, privacy notice, data-processing agreement, or provider contract.
