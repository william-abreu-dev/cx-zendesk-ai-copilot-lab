import crypto from "node:crypto";
import { maskPiiText } from "./lgpdMasker.mjs";
import { evaluateTriggers, runTimeAutomation } from "./zendeskRules.mjs";
import { searchKnowledgeBase } from "./ragKnowledgeBase.mjs";

export class ZendeskAiCopilot {
  constructor() {
    this.draftQueue = new Map();
    this.auditLog = [];
  }

  triageTicket(ticket) {
    if (!ticket || !String(ticket.description ?? "").trim()) {
      throw new Error("Ticket description is required.");
    }

    const ticketId = ticket.id ?? `ZD-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;

    // 1. Zendesk deterministic Triggers & SLA
    const routing = evaluateTriggers(ticket);

    // 2. Time-based Automation check (with anti-loop tag guard)
    const automation = runTimeAutomation({
      ...ticket,
      priority: routing.priority,
      tags: routing.tags,
      status: ticket.status ?? "open"
    });

    // 3. LGPD PII Masking before RAG / Copilot
    const masking = maskPiiText(`${ticket.subject ?? ""} ${ticket.description ?? ""}`.trim());

    // 4. Auditable RAG with mandatory citation (or refusal to hallucinate)
    const rag = searchKnowledgeBase(masking.sanitizedText);

    // 5. Supervised Agent Copilot Draft (never auto-sent)
    const draftId = `COP-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    const suggestedReply = rag.grounded
      ? `${routing.macro.bodyPrefix} Conforme orientacao oficial (${rag.citations.join(", ")}): ${rag.articles[0].excerpt}`
      : `[ESCALONAMENTO HUMANO OBRIGATORIO] ${rag.refusalReason}`;

    const draft = {
      draftId,
      ticketId,
      group: routing.group,
      priority: routing.priority,
      sla: routing.sla,
      macroUsed: routing.macro.id,
      grounded: rag.grounded,
      citations: rag.citations,
      suggestedReply,
      state: "pending_agent_approval",
      sentToCustomer: false,
      createdAt: new Date().toISOString()
    };

    this.draftQueue.set(draftId, draft);
    this.auditLog.push({
      step: "ticket_triaged_hitl_paused",
      ticketId,
      draftId,
      group: routing.group,
      redactedPii: masking.redactedCount,
      grounded: rag.grounded,
      citations: rag.citations,
      at: draft.createdAt
    });

    return {
      status: "pending_agent_approval",
      sentToCustomer: false,
      ticketId,
      routing,
      automation,
      masking,
      rag,
      draft
    };
  }

  reviewDraft(draftId, { decision, agentName, editedReply = null }) {
    const draft = this.draftQueue.get(draftId);
    if (!draft) {
      throw new Error(`Draft not found: ${draftId}`);
    }
    if (!agentName || !String(agentName).trim()) {
      throw new Error("Agent identifier is required for audit trail.");
    }
    if (!["approved", "edited", "rejected"].includes(decision)) {
      throw new Error("Decision must be 'approved', 'edited', or 'rejected'.");
    }

    if (decision === "approved" && !draft.grounded) {
      throw new Error("Cannot blindly approve an ungrounded draft; edit with verified human answer or reject/escalate.");
    }

    if (decision === "edited") {
      if (!editedReply || !String(editedReply).trim()) {
        throw new Error("Edited reply text is required when decision is 'edited'.");
      }
      draft.finalReply = editedReply.trim();
      draft.sentToCustomer = true;
    } else if (decision === "approved") {
      draft.finalReply = draft.suggestedReply;
      draft.sentToCustomer = true;
    } else {
      draft.finalReply = null;
      draft.sentToCustomer = false;
    }

    draft.state = decision;
    draft.reviewedBy = agentName;
    draft.reviewedAt = new Date().toISOString();

    this.auditLog.push({
      step: `agent_${decision}`,
      draftId,
      ticketId: draft.ticketId,
      reviewedBy: agentName,
      sentToCustomer: draft.sentToCustomer,
      at: draft.reviewedAt
    });

    return draft;
  }
}