# Architecture & Right-Sized Complexity (CX & Zendesk Copilot)

## Why deterministic rules + supervised AI beat autonomous bots
In high-volume CX and ITSM operations, letting an LLM reply directly to customers creates three real operational risks: SLA misrouting, hallucinated policies, and LGPD/PII leaks.

| Layer | Design Choice | Operational Benefit |
|---|---|---|
| **Triggers & SLA** | Deterministic rules inside Zendesk | Predictable routing, instant group assignment, and auditable SLA targets. |
| **Time Automations** | Mandatory anti-loop guard tag (`sla_warning_sent`) | Prevents notification storms and infinite automation cycles. |
| **LGPD Masking** | Regex PII redaction before RAG/LLM | Keeps CPF, CNPJ, emails, phones, cards, and auth tokens out of external LLM calls. |
| **Auditable RAG** | Mandatory KB citation + confidence threshold | Refuses to fabricate answers when no Help Center article covers the question. |
| **Agent Copilot (HITL)** | Internal note (`public: false`) until agent approves | Cuts agent search time while keeping human accountability on every public reply. |