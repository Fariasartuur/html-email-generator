/**
 * sfmcAudit.js
 *
 * Ajusta o resultado do @emailens/engine (genérico) ao padrão dos emails do
 * Salesforce Marketing Cloud usados pela LEOO:
 *
 * - reconhece o que o SFMC resolve no envio (%%unsub_center_url%%,
 *   %%Member_Addr%%, ContentBlockByKey, AMPscript) e remove os falsos positivos;
 * - tira avisos que não se aplicam ao padrão (600px fixo, <title>, clientes
 *   fora do público, propriedades com alternativa já presente);
 * - rebaixa a lembretes o que é esperado nesse fluxo (alt vazio, muitas imagens);
 * - recalcula as notas de spam e acessibilidade com a mesma regra da biblioteca;
 * - acrescenta checagens próprias do padrão (variáveis codificadas, larguras
 *   das linhas, imagens fora do domínio).
 *
 * Funções puras sobre a string HTML (usam DOMParser, disponível no navegador e no jsdom).
 */

// --- reconhecimento do padrão SFMC -----------------------------------------

const UNSUB_PATTERNS = [
  "%%unsub_center_url%%",
  "%%subscription_center_url%%",
  "unsub_center_url",
  "unsubscribe",
  "descadastr",
  "optout",
  "opt-out",
  "opt_out",
];

const CONTENT_BLOCK = /%%=\s*ContentBlockBy(Key|Name|ID)\(/i;
const ADDRESS_VARS = /%%Member_(Addr|City|PostalCode|State)%%/i;
const SFMC_TOKEN = /%%|AttributeValue\(|ContentBlockBy|Lookup\w*\(|Concat\(|RedirectTo\(|CloudPagesURL\(|FormatDate\(|ProperCase\(|Trim\(|Lowercase\(|Uppercase\(|BuildRowsetFromString\(|Field\(|Row\(|@\w+/i;

function parse(html) {
  return new DOMParser().parseFromString(html || "", "text/html");
}

/**
 * Onde está o descadastro:
 * - "found": link de descadastro no HTML (%%unsub_center_url%% etc.);
 * - "profileCenter": só a central de preferências (%%profile_center_url%%),
 *   onde o assinante também consegue se descadastrar (padrão da Comgás);
 * - "contentBlock": não está no HTML, mas há bloco do SFMC (o footer costuma trazer);
 * - "missing".
 */
export function detectUnsubscribe(html) {
  if (!html?.trim()) return "missing";
  const doc = parse(html);
  const found = [...doc.querySelectorAll("a")].some((link) => {
    const content = [
      link.getAttribute("href"),
      link.textContent,
      link.getAttribute("title"),
      link.getAttribute("aria-label"),
      link.getAttribute("alias"),
    ]
      .join(" ")
      .toLowerCase();
    return UNSUB_PATTERNS.some((pattern) => content.includes(pattern));
  });
  if (found || /%%unsub_center_url%%|%%subscription_center_url%%/i.test(html)) return "found";
  if (CONTENT_BLOCK.test(html)) return "contentBlock";
  return /%%profile_center_url%%/i.test(html) ? "profileCenter" : "missing";
}

/** Endereço físico: variáveis Member_* do SFMC (preenchidas no envio). */
export function detectPhysicalAddress(html) {
  return ADDRESS_VARS.test(html || "");
}

export function detectOpenTracking(html) {
  return /<custom\b[^>]*\bname\s*=\s*["']opencounter["'][^>]*>/i.test(html || "");
}

const HIDDEN_STYLE = /display\s*:\s*none|font-size\s*:\s*0(px)?\s*(;|$)|max-height\s*:\s*0(px)?\s*(;|$)|visibility\s*:\s*hidden|mso-hide\s*:\s*all/i;

/**
 * O texto oculto do email é só o que o SFMC usa de propósito?
 * Aceita: pré-header oculto (vazio/&zwnj;/espaços), rodapé oculto com Member_*,
 * profile center e opencounter. Qualquer outro texto oculto continua sendo aviso.
 */
export function hiddenTextIsSfmcPattern(html) {
  const doc = parse(html);
  const hidden = [...doc.querySelectorAll("[style], [width='0']")].filter(
    (el) => HIDDEN_STYLE.test(el.getAttribute("style") || "") || el.getAttribute("width") === "0"
  );
  return hidden.every((el) => {
    const text = (el.textContent || "").replace(/\s|\u200b|\u200c|\u200d|\u00a0|\u034f|\ufeff/g, "");
    if (!text) return true;
    const withoutVars = text.replace(/%%[A-Za-z_]+%%/g, "").replace(/[,.\-–]/g, "");
    return withoutVars.length === 0 || (/%%Member_|%%profile_center_url%%/.test(text) && withoutVars.length < 40);
  });
}

// --- filtros do resultado da biblioteca ------------------------------------

/** Clientes considerados (público dos emails); o resto sai da aba "Todos". */
const RELEVANT_CLIENT = /outlook|gmail|apple|yahoo/i;

/**
 * Propriedades com alternativa já presente no padrão:
 * - min-width/max-width/outline no Outlook: a largura vai no atributo width;
 * - height no Yahoo/AOL: o próprio cliente troca por min-height;
 * - text-decoration no Proton (fora do público, mas listado por precaução).
 */
function compatHasFallback(warning) {
  const client = String(warning.client || "").toLowerCase();
  const prop = String(warning.property || "").toLowerCase();
  if (client.includes("outlook") && ["min-width", "max-width", "outline"].includes(prop)) return true;
  if ((client.includes("yahoo") || client.includes("aol")) && prop === "height") return true;
  if (client.includes("proton") && prop === "text-decoration") return true;
  return false;
}

/**
 * max-height/overflow só aparecem em elementos ocultos (pré-header oculto,
 * display:none; max-height:0; overflow:hidden)? Então o aviso do Outlook não importa.
 */
function onlyHiddenUse(html, prop) {
  const doc = parse(html);
  const users = [...doc.querySelectorAll("[style]")].filter((el) =>
    new RegExp(`(^|;)\\s*${prop}\\s*:`, "i").test(el.getAttribute("style"))
  );
  return users.length > 0 && users.every((el) => HIDDEN_STYLE.test(el.getAttribute("style")));
}

function isTemplateString(issue) {
  const match = String(issue.message || "").match(/\("([\s\S]*?)"\)/);
  const value = match ? match[1] : String(issue.message || "");
  return SFMC_TOKEN.test(value);
}

// pesos da biblioteca (@emailens/engine) para recalcular as notas
const SPAM_WEIGHTS = {
  "missing-unsubscribe": 15,
  "hidden-text": 20,
  "missing-physical-address": 8,
};
const A11Y_PENALTY = { error: 12, warning: 6, info: 2 };
const A11Y_CAPS = { "img-missing-alt": 3, "link-generic-text": 3, "link-no-accessible-name": 3, "table-missing-role": 2, "low-contrast": 3 };

function accessibilityScore(issues) {
  let penalty = 0;
  const seen = new Map();
  for (const issue of issues) {
    const count = (seen.get(issue.rule) || 0) + 1;
    seen.set(issue.rule, count);
    if (A11Y_CAPS[issue.rule] !== undefined && count > A11Y_CAPS[issue.rule]) continue;
    penalty += A11Y_PENALTY[issue.severity] || 0;
  }
  return Math.max(0, 100 - penalty);
}

// --- checagens próprias do padrão ------------------------------------------

function widthOf(el) {
  const attr = parseInt(el.getAttribute("width"), 10);
  if (attr > 0) return attr;
  const style = (el.getAttribute("style") || "").match(/(?:^|;)\s*width\s*:\s*(\d+)px/i);
  return style ? parseInt(style[1], 10) : null;
}

/**
 * Checagens do padrão de email fatiado do SFMC.
 * @returns {{ rule: string, severity: string, message: string }[]}
 */
export function patternChecks(html) {
  const doc = parse(html);
  const issues = [];

  // 1. variáveis do SFMC codificadas em links (%%Emailname_%% -> %25%25Emailname_%25%25)
  const encoded = [...doc.querySelectorAll("a[href]")].filter((a) => /%25%25|%25%3D/i.test(a.getAttribute("href")));
  if (encoded.length) {
    issues.push({
      rule: "variavel-sfmc-codificada",
      severity: "error",
      message: `${encoded.length} link(s) com variável do SFMC codificada (ex.: %25%25Emailname_%25%25). O SFMC não vai substituir — use %%Emailname_%% sem codificar.`,
    });
  }

  // 2. linhas de imagens que não fecham a largura da tabela
  const badRows = [];
  for (const table of doc.querySelectorAll("table")) {
    const tableWidth = widthOf(table);
    if (!tableWidth) continue;
    for (const tr of table.querySelectorAll(":scope > tbody > tr, :scope > tr")) {
      const cells = [...tr.children].filter((c) => c.tagName === "TD");
      if (cells.length < 2) continue;
      // só linhas de fatias: cada célula tem exatamente uma imagem e nenhum texto
      const isSliceRow = cells.every((td) => td.querySelectorAll("img").length === 1 && !(td.textContent || "").trim() && !td.querySelector("table"));
      if (!isSliceRow) continue;
      const widths = cells.map((td) => widthOf(td) || widthOf(td.querySelector("img")));
      if (widths.some((w) => !w)) continue;
      const total = widths.reduce((a, b) => a + b, 0);
      if (total !== tableWidth) badRows.push(`${widths.join(" + ")} = ${total}px (tabela de ${tableWidth}px)`);
    }
  }
  if (badRows.length) {
    issues.push({
      rule: "linha-nao-fecha-largura",
      severity: "warning",
      message: `${badRows.length} linha(s) de imagens não somam a largura da tabela: ${badRows.slice(0, 3).join("; ")}${badRows.length > 3 ? "…" : ""}`,
    });
  }

  // 3. imagens fora do padrão de hospedagem
  const srcs = [...doc.querySelectorAll("img[src]")].map((img) => img.getAttribute("src").trim());
  const local = srcs.filter((s) => /^(file:|blob:|data:|\/|[a-z]:\\)|localhost|127\.0\.0\.1/i.test(s));
  const insecure = srcs.filter((s) => /^http:\/\//i.test(s) && !/localhost|127\.0\.0\.1/.test(s));
  if (local.length) {
    issues.push({ rule: "imagem-local", severity: "error", message: `${local.length} imagem(ns) com endereço local ou embutido (ex.: ${local[0].slice(0, 60)}). Suba no Content Builder e use a URL publicada.` });
  }
  if (insecure.length) {
    issues.push({ rule: "imagem-sem-https", severity: "warning", message: `${insecure.length} imagem(ns) com http:// (sem https).` });
  }
  const hosts = srcs.map((s) => (s.match(/^https?:\/\/([^/]+)/i) || [])[1]).filter(Boolean);
  if (hosts.length) {
    const counts = hosts.reduce((acc, h) => ((acc[h] = (acc[h] || 0) + 1), acc), {});
    const [mainHost] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    const others = Object.keys(counts).filter((h) => h !== mainHost && !/localhost|127\.0\.0\.1/.test(h));
    if (others.length) {
      issues.push({
        rule: "imagem-outro-dominio",
        severity: "info",
        message: `A maioria das imagens está em ${mainHost}, mas ${others.reduce((n, h) => n + counts[h], 0)} vêm de outro domínio (${others.slice(0, 2).join(", ")}). Confira se é da BU certa.`,
      });
    }
  }

  return issues;
}

// --- resultado ajustado ----------------------------------------------------

/**
 * @param {object} result - retorno de auditEmail(html)
 * @param {string} html
 * @returns {{
 *   sfmc: { unsubscribe: string, openTracking: boolean, physicalAddress: boolean },
 *   spam: { issues: object[], score: number|null, level: string|null },
 *   compatibility: object[], responsive: object[],
 *   accessibility: { errors: object[], warnings: object[], score: number|null },
 *   reminders: object[], pattern: object[]
 * }}
 */
export function refineAudit(result, html) {
  const sfmc = {
    unsubscribe: detectUnsubscribe(html),
    openTracking: detectOpenTracking(html),
    physicalAddress: detectPhysicalAddress(html),
  };
  const hiddenOk = hiddenTextIsSfmcPattern(html);
  const reminders = [];

  // spam: tira o que o SFMC resolve e devolve os pontos da biblioteca
  const removedSpam = new Set();
  const spamIssues = (result?.spam?.issues || []).filter((issue) => {
    const drop =
      (issue.rule === "missing-unsubscribe" && sfmc.unsubscribe !== "missing") ||
      (issue.rule === "missing-physical-address" && sfmc.physicalAddress) ||
      (issue.rule === "hidden-text" && hiddenOk);
    if (drop) removedSpam.add(issue.rule);
    return !drop;
  });
  const highImage = spamIssues.filter((i) => i.rule === "high-image-ratio");
  const spamVisible = spamIssues.filter((i) => i.rule !== "high-image-ratio");
  highImage.forEach((issue) =>
    reminders.push({
      rule: "muitas-imagens",
      severity: "info",
      message: `Proporção alta de imagens para texto (${(issue.message.match(/\((.*?)\)/) || [])[1] || ""}). Normal em email fatiado; vale ter algum texto em HTML.`,
    })
  );
  let spamScore = result?.spam?.score ?? null;
  if (spamScore !== null) {
    for (const rule of removedSpam) spamScore += SPAM_WEIGHTS[rule] || 0;
    spamScore = Math.min(100, spamScore);
  }
  const spamLevel = spamScore === null ? null : spamScore >= 70 ? "baixo" : spamScore >= 40 ? "médio" : "alto";

  // compatibilidade
  const hiddenOnly = {
    "max-height": onlyHiddenUse(html, "max-height"),
    overflow: onlyHiddenUse(html, "overflow"),
  };
  const compatibility = (result?.compatibility?.warnings || []).filter(
    (w) =>
      (w.severity === "error" || w.severity === "warning") &&
      RELEVANT_CLIENT.test(w.client || "") &&
      !compatHasFallback(w) &&
      !hiddenOnly[String(w.property || "").toLowerCase()]
  );

  // responsividade
  const responsive = (result?.overflow?.issues || []).filter(
    (i) =>
      (i.severity === "error" || i.severity === "warning") &&
      i.rule !== "no-responsive-rules" &&
      !(i.rule === "unbreakable-string" && isTemplateString(i))
  );

  // acessibilidade
  const allA11y = result?.accessibility?.issues || [];
  const noName = allA11y.filter((i) => i.rule === "link-no-accessible-name").length;
  if (noName) {
    reminders.push({
      rule: "alt-pendente",
      severity: "info",
      message: `${noName} imagem(ns) com link ainda sem alt — preencha antes do envio.`,
    });
  }
  const keptA11y = allA11y.filter(
    (i) => !["link-no-accessible-name", "missing-title", "img-empty-alt", "table-missing-role"].includes(i.rule)
  );
  const dedupe = (list) => {
    const seen = new Set();
    return list.filter((i) => {
      const key = `${i.rule}-${i.message}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  };

  return {
    sfmc,
    spam: { issues: spamVisible, score: spamScore, level: spamLevel },
    compatibility,
    responsive,
    accessibility: {
      errors: dedupe(keptA11y.filter((i) => i.severity === "error")),
      warnings: dedupe(keptA11y.filter((i) => i.severity === "warning")),
      score: result?.accessibility ? accessibilityScore(keptA11y) : null,
    },
    reminders,
    pattern: patternChecks(html),
  };
}
