# CX & Zendesk AI Copilot Lab

**Independent Engineering Lab by William Abreu**

Practical architecture for high-volume Customer Experience (CX) and ITSM support operations combining **Zendesk Suite governance** (Triggers, Anti-Loop Automations, SLA Policies, Macros), **LGPD PII masking**, **citation-enforced RAG** with anti-hallucination refusal, and a **Human-in-the-Loop (HITL) Agent Copilot**.

- **Interactive Live Simulator (GitHub Pages):** https://william-abreu-dev.github.io/cx-zendesk-ai-copilot-lab/
- **Zendesk Blueprint (Triggers, Automations & SLAs):** `zendesk-config/triggers-automations-sla.json`
- **Postman API Collection:** `postman/zendesk-tickets-api.postman_collection.json`
- **Supply Chain Hygiene:** Zero external npm dependencies (`0 vulnerabilities`).

---

## Architecture Flow

```mermaid
flowchart LR
    A[Incoming Ticket] --> B[Zendesk Triggers + SLA Policy]
    B --> C[Time Automation with Anti-Loop Tag Guard]
    C --> D[LGPD PII Masking Pre-LLM]
    D --> E[Auditable RAG Knowledge Lookup]
    E -->|Grounded + KB Citation| F[Copilot Internal Draft public=false]
    E -->|No Source Found| R[Refusal Guardrail + Human Escalation]
    F --> G[Agent Human-in-the-Loop Review]
    G -->|Approved or Edited| H[Audited Public Customer Reply]
    G -->|Rejected| R
```

---

## Verified Engineering Guardrails

| Guardrail | Implementation | Verified By |
|---|---|---|
| **LGPD by Design** | Deterministic redaction of CPF, CNPJ, email, BR phone, credit card, and Bearer tokens before RAG/Copilot. | `tests/copilot-guardrails.test.mjs` |
| **Zendesk Triggers & SLA** | Deterministic group routing (`N2`, `Financeiro`, `VIP`, `N1`) and priority-based FRT/NRT SLA assignment. | `tests/copilot-guardrails.test.mjs` |
| **Anti-Loop Automation** | Pre-breach SLA warning stamps `sla_warning_sent` and prevents repeated notifications. | `tests/copilot-guardrails.test.mjs` |
| **Anti-Hallucination RAG** | Mandatory KB article citation (`KB-101..104`); refuses to invent answers when topic is out of scope. | `tests/copilot-guardrails.test.mjs` |
| **Human-in-the-Loop (HITL)** | Draft stays private (`sentToCustomer: false`) until explicit agent review; blind approval on ungrounded drafts is blocked. | `tests/copilot-guardrails.test.mjs` |

---

## Quick Start (Local)

```bash
npm test
npm run build:pages
```

---

## Documentation
- [Architecture & Right-Sized Complexity](docs/architecture.md)
- [LGPD & Human-in-the-Loop Policy](docs/lgpd-hitl-policy.md)
- [Zendesk Explore Operational KPIs](docs/zendesk-explore-metrics.md)