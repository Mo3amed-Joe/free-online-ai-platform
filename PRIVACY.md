# Privacy Policy

**Product:** Free AI Mr. Joe Platform  
**Last updated:** 2 December 2026  
**Status:** Initial self-hosted software policy. Each public deployment must publish its own controller identity, contact details, hosting region, and retention schedule before collecting personal data.

## 1. Scope and deployment model

Free AI Mr. Joe Platform is self-hostable software. This repository does not, by itself, operate a central hosted service or receive every user's prompts. For a self-hosted instance, the organization or person operating that instance determines why and how account, workspace, project, and operational data is processed and is responsible for its privacy notice and applicable legal obligations.

This document describes intended software data flows. It is not a substitute for a deployment-specific privacy notice or legal review.

## 2. Data an instance may process

Depending on enabled features and configuration, an instance may process account identifiers, protected authentication data, session records, roles and permissions, organization and project metadata, prompts and model responses, uploaded content and generated artifacts, execution logs, provider identifiers, model identifiers, API credentials, usage metadata, security events, audit records, application logs, and backups.

Operators should collect only what is necessary and define retention and deletion procedures for each category.

## 3. External AI providers and gateways

When an operator configures an external model provider or gateway, request content and associated metadata may be transmitted to that service to fulfil the request. That provider's terms, privacy policy, retention rules, data residency, and training practices apply to its processing.

The operator must review each provider before enabling it, disclose relevant transfers, and avoid sending sensitive or regulated information unless the provider and deployment are approved for that purpose. Provider availability does not mean that a model is free, private, or approved.

## 4. Credentials and security

Provider credentials are intended to use the application's protected secret-storage mechanisms. Operators must protect the encryption master key, environment files, database, backups, logs, and host access. Credentials must never be committed to source control or exposed to browser code.

Operators must apply updates, restrict network access, configure TLS for remote deployments, control administrator access, and maintain backup and incident-response procedures. No software can guarantee absolute security.

## 5. Retention and deletion

Retention is controlled by the instance operator and its configuration. Operators must document retention periods for accounts, prompts, project files, execution artifacts, audit events, logs, and backups. Deleting a live database record may not immediately remove copies in backups or external provider systems.

Users should direct access, correction, export, or deletion requests to the operator of the instance they use.

## 6. Cookies and client storage

The web application may use session cookies and essential client-side storage required for authentication and application operation. Operators should inspect their deployed build and document any additional analytics, telemetry, or non-essential tracking they enable. No analytics or advertising service should be represented as present unless it is actually configured.

## 7. International transfers

If an operator or configured provider processes data in another country, the operator is responsible for assessing and implementing required transfer safeguards and disclosures.

## 8. Children's data

The platform is not designed specifically for children. Operators must not knowingly collect children's personal data unless they have implemented the notices, permissions, safeguards, and legal basis required in their jurisdiction.

## 9. Policy changes

The operator should publish the effective date and maintain a record of material changes. A self-hosted deployment may run a version whose policy differs from this repository; users should consult the notice presented by their instance operator.

## 10. Contact details required before public launch

Before public launch, the operator must replace this section with the responsible legal entity's name, a monitored privacy contact, and a valid postal or registered address. A GitHub account name is not a substitute for a legally valid privacy contact.
