export const SLA_POLICIES = {
  urgent: { policyName: "SLA Critico 24x7", firstReplyMinutes: 15, nextReplyMinutes: 30, resolutionHours: 4 },
  high: { policyName: "SLA Prioritario", firstReplyMinutes: 60, nextReplyMinutes: 120, resolutionHours: 8 },
  normal: { policyName: "SLA Padrao Operacional", firstReplyMinutes: 240, nextReplyMinutes: 480, resolutionHours: 24 },
  low: { policyName: "SLA Baixa Prioridade", firstReplyMinutes: 480, nextReplyMinutes: 960, resolutionHours: 72 }
};

export const AGENT_MACROS = {
  n2_incident: {
    id: "MAC-N2-INC",
    title: "Confirmacao de Incidente N2 + Coleta de Trace",
    bodyPrefix: "Identificamos o comportamento reportado na integracao e acionamos a fila N2 com prioridade."
  },
  billing_refund: {
    id: "MAC-FIN-EST",
    title: "Analise de Cobranca Duplicada / Estorno",
    bodyPrefix: "Recebemos sua solicitacao financeira e conferimos os criterios da politica de estorno."
  },
  vip_onboarding: {
    id: "MAC-CX-VIP",
    title: "Atendimento Prioritario Conta Corporativa",
    bodyPrefix: "Sua solicitacao foi priorizada pela equipe de CX dedicada."
  },
  n1_default: {
    id: "MAC-N1-STD",
    title: "Triagem Padrao de Atendimento",
    bodyPrefix: "Recebemos o seu chamado e validamos as orientacoes na nossa base oficial."
  }
};

export function evaluateTriggers(ticket) {
  const text = `${ticket.subject ?? ""} ${ticket.description ?? ""}`.toLowerCase();
  const tags = new Set(ticket.tags ?? []);
  const matchedTriggers = [];

  let group = "Suporte N1 - Triagem";
  let priority = ticket.priority ?? "normal";
  let macro = AGENT_MACROS.n1_default;

  if (/(fora do ar|erro 503|erro 500|timeout|webhook|api quebrada|incidente)/i.test(text)) {
    group = "N2 - Incidentes & API";
    priority = "urgent";
    tags.add("incident_api");
    tags.add("escalated_n2");
    macro = AGENT_MACROS.n2_incident;
    matchedTriggers.push("TRG-01: Route Critical API/Outage to N2");
  } else if (/(estorno|cobranca duplicada|cobrança duplicada|boleto|fatura|nota fiscal|reembolso)/i.test(text)) {
    group = "Financeiro & Faturamento";
    priority = "high";
    tags.add("billing_review");
    macro = AGENT_MACROS.billing_refund;
    matchedTriggers.push("TRG-02: Route Billing/Refund to Finance");
  } else if (ticket.tier === "enterprise" || /(vip|contrato enterprise|diretoria)/i.test(text)) {
    group = "CX - Contas VIP";
    priority = "high";
    tags.add("vip_account");
    macro = AGENT_MACROS.vip_onboarding;
    matchedTriggers.push("TRG-03: Prioritize Enterprise/VIP Queue");
  } else {
    tags.add("triage_n1");
    matchedTriggers.push("TRG-04: Default N1 Triage");
  }

  const sla = SLA_POLICIES[priority] ?? SLA_POLICIES.normal;

  return {
    group,
    priority,
    sla,
    macro,
    tags: Array.from(tags),
    matchedTriggers
  };
}

export function runTimeAutomation(ticket) {
  const tags = new Set(ticket.tags ?? []);
  const guardTag = "sla_warning_sent";
  const hoursOpen = Number(ticket.hoursOpen ?? 0);
  const sla = SLA_POLICIES[ticket.priority ?? "normal"] ?? SLA_POLICIES.normal;
  const thresholdHours = (sla.firstReplyMinutes / 60) * 0.75;

  if (tags.has(guardTag)) {
    return {
      fired: false,
      automationId: "AUT-01-SLA-BREACH-WARN",
      reason: "anti_loop_guard_tag_present",
      tags: Array.from(tags)
    };
  }

  if (ticket.status === "open" && hoursOpen >= thresholdHours) {
    tags.add(guardTag);
    return {
      fired: true,
      automationId: "AUT-01-SLA-BREACH-WARN",
      reason: "sla_threshold_reached",
      action: "Notificar lider da fila e carimbar tag anti-loop 'sla_warning_sent'.",
      tags: Array.from(tags)
    };
  }

  return {
    fired: false,
    automationId: "AUT-01-SLA-BREACH-WARN",
    reason: "within_sla_window",
    tags: Array.from(tags)
  };
}