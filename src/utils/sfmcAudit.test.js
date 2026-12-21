import { describe, expect, it } from "vitest";
import {
  detectPhysicalAddress,
  detectUnsubscribe,
  hiddenTextIsSfmcPattern,
  patternChecks,
  refineAudit,
} from "./sfmcAudit";

const PONTES_FOOTER = `<table width="600px"><custom name="opencounter" type="tracking" /><tr><td>
  <p>Esse email foi enviado por: %%Member_Busname%%<br> %%Member_Addr%%, %%Member_City%%</p>
  <p>Caso não queira mais receber, <a href="%%unsub_center_url%%">clique aqui</a>.</p></td></tr></table>`;
const COMGAS_FOOTER = `<table><tr><td><a href="%%profile_center_url%%" alias="Update Profile">Atualizar cadastro</a></td></tr>
  <tr><td>This email was sent by: <b>%%Member_Busname%%</b> %%Member_Addr%% %%Member_City%%</td></tr></table>`;
const WEPINK = `<body><div style="display:none; max-height:0; overflow:hidden;">&zwnj;&zwnj;&zwnj;</div>
  %%=ContentBlockByKey("header_snippet")=%%<table width="600"><tr><td>Oi</td></tr></table>
  %%=ContentBlockByKey("footer_pink")=%%<a style="font-size:0px;" href="%%profile_center_url%%" alias="Update Profile"></a>
  <table width="0"><tr><td><font style="font-size:0px;"><b>%%Member_Busname%%</b>%%Member_Addr%% %%Member_City%%</font>
  <custom name="opencounter" type="tracking"></custom></td></tr></table></body>`;

describe("reconhecimento do padrão SFMC", () => {
  it("descadastro: link, central de preferências, bloco do SFMC ou ausente", () => {
    expect(detectUnsubscribe(PONTES_FOOTER)).toBe("found");
    expect(detectUnsubscribe(COMGAS_FOOTER)).toBe("profileCenter");
    expect(detectUnsubscribe(WEPINK)).toBe("contentBlock");
    expect(detectUnsubscribe("<table><tr><td>oi</td></tr></table>")).toBe("missing");
  });

  it("endereço pelas variáveis Member_*", () => {
    expect(detectPhysicalAddress(COMGAS_FOOTER)).toBe(true);
    expect(detectPhysicalAddress("<p>sem endereço</p>")).toBe(false);
  });

  it("texto oculto: aceita pré-header e rodapé oculto do SFMC, mas não texto escondido de verdade", () => {
    expect(hiddenTextIsSfmcPattern(WEPINK)).toBe(true);
    expect(hiddenTextIsSfmcPattern('<div style="display:none">Ganhe dinheiro fácil agora clique</div>')).toBe(false);
  });
});

describe("refineAudit", () => {
  const fakeResult = {
    spam: {
      score: 57,
      issues: [
        { rule: "missing-unsubscribe", severity: "error", message: "No unsubscribe link found" },
        { rule: "hidden-text", severity: "error", message: "Hidden text detected" },
        { rule: "missing-physical-address", severity: "warning", message: "No physical mailing address" },
        { rule: "high-image-ratio", severity: "warning", message: "High image-to-text ratio (25 images for 582 chars of text)" },
        { rule: "caps-ratio", severity: "warning", message: "35% of words are ALL CAPS" },
      ],
    },
    compatibility: {
      warnings: [
        { severity: "warning", client: "outlook-windows", property: "min-width", message: "x" },
        { severity: "warning", client: "outlook-windows", property: "max-height", message: "x" },
        { severity: "warning", client: "outlook-windows", property: "border-radius", message: "x" },
        { severity: "warning", client: "yahoo-mail", property: "height", message: "x" },
        { severity: "warning", client: "aol-mail", property: "display", message: "x" },
        { severity: "warning", client: "proton-mail", property: "text-decoration", message: "x" },
      ],
    },
    overflow: {
      issues: [
        { rule: "no-responsive-rules", severity: "warning", message: "<table> is a fixed 600px" },
        { rule: "unbreakable-string", severity: "warning", message: 'A 41-character unbroken string ("%%=ContentBlockByKey("header_snippet")=%%") can\'t wrap' },
        { rule: "unbreakable-string", severity: "warning", message: 'A 45-character unbroken string ("www.umlinkmuitolongosemquebranenhumaaquiok") can\'t wrap' },
      ],
    },
    accessibility: {
      issues: [
        { rule: "missing-title", severity: "warning", message: "Missing title" },
        { rule: "link-no-accessible-name", severity: "error", message: "Link has no accessible name" },
        { rule: "link-no-accessible-name", severity: "error", message: "Link has no accessible name" },
        { rule: "img-empty-alt", severity: "info", message: "empty alt" },
        { rule: "low-contrast", severity: "error", message: "Low contrast ratio 2.3:1" },
      ],
    },
  };

  const refined = refineAudit(fakeResult, WEPINK);

  it("remove os falsos positivos de spam e devolve os pontos", () => {
    expect(refined.spam.issues.map((i) => i.rule)).toEqual(["caps-ratio"]);
    expect(refined.spam.score).toBe(100); // 57 + 15 + 20 + 8, limitado a 100
    expect(refined.spam.level).toBe("baixo");
  });

  it("rebaixa alt pendente e muitas imagens para lembretes", () => {
    expect(refined.reminders.map((r) => r.rule).sort()).toEqual(["alt-pendente", "muitas-imagens"]);
    expect(refined.reminders.find((r) => r.rule === "alt-pendente").message).toMatch(/^2 imagem/);
  });

  it("filtra compatibilidade: público, alternativas e propriedades só em elementos ocultos", () => {
    expect(refined.compatibility.map((w) => w.property)).toEqual(["border-radius"]);
  });

  it("responsividade: tira 600px fixo e strings de template, mantém texto real", () => {
    expect(refined.responsive).toHaveLength(1);
    expect(refined.responsive[0].message).toMatch(/umlinkmuitolongo/);
  });

  it("acessibilidade: mantém contraste e o aviso de <title>, recalcula a nota", () => {
    expect(refined.accessibility.errors.map((i) => i.rule)).toEqual(["low-contrast"]);
    expect(refined.accessibility.warnings.map((i) => i.rule)).toEqual(["missing-title"]);
    expect(refined.accessibility.score).toBe(82);
  });

  it("não esconde descadastro ausente quando não há nada", () => {
    const r = refineAudit(fakeResult, "<table><tr><td>sem nada</td></tr></table>");
    expect(r.spam.issues.map((i) => i.rule)).toContain("missing-unsubscribe");
    expect(r.sfmc.unsubscribe).toBe("missing");
  });
});

describe("patternChecks", () => {
  it("acha variável do SFMC codificada, linha que não fecha e imagem local", () => {
    const html = `<table width="600"><tr>
      <td width="296"><a href="https://x.com/?utm_campaign=%25%25Emailname_%25%25"><img src="https://image.mkt.marhotel.com.br/a.png" width="296"></a></td>
      <td width="300"><img src="file:///home/claude/b.png" width="300"></td></tr></table>`;
    const rules = patternChecks(html).map((i) => i.rule);
    expect(rules).toEqual(expect.arrayContaining(["variavel-sfmc-codificada", "linha-nao-fecha-largura", "imagem-local"]));
  });

  it("email gerado certinho não tem aviso", () => {
    const html = `<table width="600"><tr>
      <td width="296"><a href="https://x.com/?utm_campaign=%%Emailname_%%"><img src="https://image.mkt.marhotel.com.br/a.png" width="296"></a></td>
      <td width="304"><img src="https://image.mkt.marhotel.com.br/b.png" width="304"></td></tr></table>`;
    expect(patternChecks(html)).toEqual([]);
  });

  it("imagem de outro domínio vira informação", () => {
    const html = `<img src="https://image.mkt.marhotel.com.br/a.png"><img src="https://image.mkt.marhotel.com.br/b.png"><img src="https://image.mkt.atlanteplaza.com.br/c.png">`;
    expect(patternChecks(html)).toEqual([expect.objectContaining({ rule: "imagem-outro-dominio", severity: "info" })]);
  });
});
