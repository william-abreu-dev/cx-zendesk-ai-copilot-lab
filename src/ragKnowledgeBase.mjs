export const KNOWLEDGE_BASE = [
  {
    id: "KB-101",
    title: "POP-N2: Tratamento de Erro 503 e Timeout em Webhooks/APIs",
    category: "N2 - Incidentes & API",
    keywords: ["503", "500", "timeout", "webhook", "api", "fora do ar", "integracao", "incidente", "retry"],
    excerpt:
      "Confirmar janela de indisponibilidade no status page, verificar header de idempotencia e reprocessar eventos preservados na Dead-Letter Queue (DLQ) apos retorno HTTP 200."
  },
  {
    id: "KB-102",
    title: "Politica Financeira: Cobranca Duplicada e Estorno",
    category: "Financeiro & Faturamento",
    keywords: ["estorno", "duplicada", "cobranca", "fatura", "boleto", "reembolso", "pagamento", "nota fiscal"],
    excerpt:
      "Cobrancas duplicadas confirmadas via conciliacao bancaria sao estornadas em ate 5 dias uteis no mesmo meio de pagamento, mediante validacao do comprovante sem exposicao de dados completos do cartao."
  },
  {
    id: "KB-103",
    title: "Guia CX: Reset de Acesso, MFA e Perfis Corporativos",
    category: "CX - Contas VIP",
    keywords: ["senha", "acesso", "login", "mfa", "bloqueio", "permissao", "conta", "vip", "onboarding"],
    excerpt:
      "Solicitacoes de redefinicao de acesso exigem confirmacao de dominio corporativo autorizado; links de recuperacao expiram em 60 minutos e sao de uso unico."
  },
  {
    id: "KB-104",
    title: "Manual de SLA e Escalonamento N1 -> N2",
    category: "Suporte N1 - Triagem",
    keywords: ["sla", "prazo", "prioridade", "escalonar", "urgente", "atendimento", "fila"],
    excerpt:
      "Chamados Urgentes possuem FRT de 15 minutos; Alta de 1 hora; Normal de 4 horas. Escalonamentos para N2 exigem evidencia de log higienizada (sem PII)."
  }
];

function normalize(str) {
  return String(str ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function searchKnowledgeBase(sanitizedQuery, minScore = 2) {
  const normQuery = normalize(sanitizedQuery);
  const scored = KNOWLEDGE_BASE.map((article) => {
    let score = 0;
    const matchedKeywords = [];
    for (const kw of article.keywords) {
      const normKw = normalize(kw);
      if (normQuery.includes(normKw)) {
        score += normKw.includes(" ") ? 2 : 1;
        matchedKeywords.push(kw);
      }
    }
    return { article, score, matchedKeywords };
  })
    .filter((entry) => entry.score >= minScore)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
    return {
      grounded: false,
      citations: [],
      articles: [],
      refusalReason:
        "Nenhuma fonte oficial da Base de Conhecimento atingiu confianca minima. Resposta automatica bloqueada para evitar alucinacao; escalar para especialista humano."
    };
  }

  const top = scored.slice(0, 2);
  return {
    grounded: true,
    citations: top.map((t) => t.article.id),
    articles: top.map((t) => ({
      id: t.article.id,
      title: t.article.title,
      excerpt: t.article.excerpt,
      score: t.score,
      matchedKeywords: t.matchedKeywords
    })),
    refusalReason: null
  };
}