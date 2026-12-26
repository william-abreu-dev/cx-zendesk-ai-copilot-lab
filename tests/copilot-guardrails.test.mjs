import assert from "node:assert/strict";
import test from "node:test";
import { maskPiiText } from "../src/lgpdMasker.mjs";
import { evaluateTriggers, runTimeAutomation } from "../src/zendeskRules.mjs";
import { searchKnowledgeBase } from "../src/ragKnowledgeBase.mjs";
import { ZendeskAiCopilot } from "../src/copilotEngine.mjs";

test("1. LGPD Masker redacts CPF, email, phone, card and Bearer tokens before RAG/Copilot", () => {
  const raw =
    "Cliente CPF 123.456.789-01 email ana@cliente.com.br tel (11) 98877-6655 cartao 4532 1234 5678 9012 header Bearer secret.jwt.token";
  const result = maskPiiText(raw);

  assert.equal(result.sanitizedText.includes("123.456.789-01"), false);
  assert.equal(result.sanitizedText.includes("ana@cliente.com.br"), false);
  assert.equal(result.sanitizedText.includes("98877-6655"), false);
  assert.equal(result.sanitizedText.includes("4532 1234 5678 9012"), false);
  assert.equal(result.sanitizedText.includes("secret.jwt.token"), false);
  assert.ok(result.redactedCount >= 5);
});

test("2. Zendesk Triggers route API outages to N2 with Urgent SLA (15m FRT)", () => {
  const routing = evaluateTriggers({
    subject: "Webhook com erro 503 em producao",
    description: "Nossa integracao API esta fora do ar desde 14h."
  });

  assert.equal(routing.group, "N2 - Incidentes & API");
  assert.equal(routing.priority, "urgent");
  assert.equal(routing.sla.firstReplyMinutes, 15);
  assert.ok(routing.tags.includes("incident_api"));
});

test("3. Zendesk Time Automation fires once and anti-loop guard tag prevents repeated firing", () => {
  const ticket = { id: "ZD-LOOP", status: "open", priority: "normal", hoursOpen: 3.5, tags: [] };

  const firstRun = runTimeAutomation(ticket);
  assert.equal(firstRun.fired, true);
  assert.ok(firstRun.tags.includes("sla_warning_sent"));

  const secondRun = runTimeAutomation({ ...ticket, tags: firstRun.tags });
  assert.equal(secondRun.fired, false);
  assert.equal(secondRun.reason, "anti_loop_guard_tag_present");
});

test("4. Auditable RAG cites KB source when grounded and refuses to hallucinate when out of scope", () => {
  const grounded = searchKnowledgeBase("Solicito estorno de cobranca duplicada na fatura deste mes.");
  assert.equal(grounded.grounded, true);
  assert.ok(grounded.citations.includes("KB-102"));

  const ungrounded = searchKnowledgeBase("Qual e o protocolo para estacionar helicoptero no telhado da filial?");
  assert.equal(ungrounded.grounded, false);
  assert.equal(ungrounded.citations.length, 0);
  assert.ok(ungrounded.refusalReason.length > 10);
});

test("5. Human-in-the-Loop blocks customer reply until explicit agent approval and blocks ungrounded auto-approval", () => {
  const copilot = new ZendeskAiCopilot();

  const groundedResult = copilot.triageTicket({
    id: "ZD-1001",
    subject: "Erro 503 no webhook",
    description: "API fora do ar com timeout constante. CPF 321.654.987-00"
  });
  assert.equal(groundedResult.status, "pending_agent_approval");
  assert.equal(groundedResult.sentToCustomer, false);

  const rejected = copilot.reviewDraft(groundedResult.draft.draftId, {
    decision: "rejected",
    agentName: "agente.cx@lab"
  });
  assert.equal(rejected.sentToCustomer, false);

  const approved = copilot.reviewDraft(groundedResult.draft.draftId, {
    decision: "approved",
    agentName: "lider.n2@lab"
  });
  assert.equal(approved.sentToCustomer, true);

  const ungroundedResult = copilot.triageTicket({
    id: "ZD-1002",
    subject: "Politica exotica",
    description: "Como funciona reembolso de viagem espacial?"
  });
  assert.throws(
    () =>
      copilot.reviewDraft(ungroundedResult.draft.draftId, {
        decision: "approved",
        agentName: "agente.cx@lab"
      }),
    /ungrounded/i
  );
});