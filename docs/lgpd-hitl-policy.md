# LGPD & Human-in-the-Loop Policy (CX Operations)

1. **Pre-LLM Sanitization:** All incoming ticket text passes through deterministic PII redaction before knowledge lookup or response drafting.
2. **Internal Note by Default:** Copilot outputs are always written as private internal notes (`public: false`) in Zendesk, never sent directly to customers.
3. **No Blind Approval on Ungrounded Drafts:** If the RAG layer does not find an official KB source, blind approval is blocked in code; the agent must author a verified answer or escalate to N2/specialist.
4. **Full Audit Trail:** Every triage, PII redaction count, citation ID, and agent decision (`approved`, `edited`, `rejected`) is timestamped.