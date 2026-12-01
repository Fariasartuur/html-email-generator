import { describe, expect, it } from "vitest";
import { generateHtml } from "./htmlGenerator";
import { parseHtmlToBlocks } from "./htmlParser";
import { makeDefaultProject, normalizeProject } from "./project";

function image(overrides = {}) {
  return {
    id: crypto.randomUUID(),
    url: "https://image.s10.sfmc-content.com/lib/x/a.png",
    originalWidth: 400,
    originalHeight: 200,
    alt: "",
    link: { mode: "none", path: "", href: "", utmContent: "" },
    ...overrides,
  };
}

function project(blocks) {
  const p = makeDefaultProject();
  p.settings.baseUrl = "https://loja.com";
  p.settings.utm.campaign = "black_friday";
  p.blocks = blocks;
  return p;
}

describe("generateHtml", () => {
  it("não gera larguras decimais em grupos", () => {
    const html = generateHtml(
      project([
        {
          id: "g",
          type: "group",
          sourceWidth: 1000,
          targetWidth: 600,
          images: [image({ originalWidth: 333 }), image({ originalWidth: 334 }), image({ originalWidth: 333 })],
        },
      ])
    );
    expect(html).not.toMatch(/width="\d+\.\d+"/);
    expect(html).not.toMatch(/\d+\.\d+px/);
  });

  it("não quebra com sourceWidth zerado", () => {
    expect(() =>
      generateHtml(project([{ id: "g", type: "group", sourceWidth: 0, targetWidth: 600, images: [image()] }]))
    ).not.toThrow();
  });

  it("escapa aspas no alt", () => {
    const html = generateHtml(
      project([{ id: "s", type: "single", sourceWidth: 600, targetWidth: 600, images: [image({ alt: 'Tênis "Pro"' })] }])
    );
    expect(html).toContain('alt="Tênis &quot;Pro&quot;"');
  });

  it("mantém AMPscript no href sem escapar", () => {
    const href = '%%=RedirectTo(Concat(@url,"?a=1"))=%%';
    const html = generateHtml(
      project([
        {
          id: "s",
          type: "single",
          sourceWidth: 600,
          targetWidth: 600,
          images: [image({ link: { mode: "custom", href, path: "", utmContent: "" } })],
        },
      ])
    );
    expect(html).toContain(`href="${href}"`);
  });
});

describe("parseHtmlToBlocks", () => {
  it("funciona com blocos AMP e raw-html no projeto (antes lançava erro)", () => {
    const p = project([
      { id: "a", type: "amp", content: "%%[ SET @x = 1 ]%%" },
      { id: "s", type: "single", sourceWidth: 600, targetWidth: 600, images: [image({ id: "img1" })] },
      { id: "r", type: "raw-html", content: '<p>rodapé</p><img src="logo.png">' },
    ]);

    const edited = generateHtml(p).replace('alt=""', 'alt="novo alt"');
    const result = parseHtmlToBlocks(edited, p);

    expect(result.ok).toBe(true);
    expect(result.blocks[1].images[0].alt).toBe("novo alt");
    expect(result.blocks[2]).toEqual(p.blocks[2]);
  });

  it("mantém link utm-global quando o href não foi editado", () => {
    const link = { mode: "utm-global", path: "/ofertas", href: "", utmContent: "banner" };
    const p = project([
      { id: "s", type: "single", sourceWidth: 600, targetWidth: 600, images: [image({ link })] },
    ]);

    const result = parseHtmlToBlocks(generateHtml(p), p);
    expect(result.ok).toBe(true);
    expect(result.blocks[0].images[0].link).toEqual(link);
  });

  it("vira custom quando o href foi trocado", () => {
    const p = project([{ id: "s", type: "single", sourceWidth: 600, targetWidth: 600, images: [image()] }]);
    const edited = generateHtml(p).replace('<a href="#">', '<a href="https://outro.com">');
    const result = parseHtmlToBlocks(edited, p);
    expect(result.blocks[0].images[0].link).toMatchObject({ mode: "custom", href: "https://outro.com" });
  });

  it("recusa quando a quantidade de imagens muda", () => {
    const p = project([{ id: "s", type: "single", sourceWidth: 600, targetWidth: 600, images: [image()] }]);
    const result = parseHtmlToBlocks(generateHtml(p) + '<img src="extra.png">', p);
    expect(result.ok).toBe(false);
  });
});

describe("normalizeProject", () => {
  it("rejeita arquivos que não são projeto", () => {
    expect(() => normalizeProject({ foo: 1 })).toThrow();
    expect(() => normalizeProject(null)).toThrow();
  });

  it("completa campos ausentes", () => {
    const p = normalizeProject({ blocks: [{ type: "group", images: [{ url: "x" }] }, { type: "lixo" }] });
    expect(p.settings.defaultWidth).toBe(600);
    expect(p.settings.utm.source).toBe("salesforce");
    expect(p.blocks).toHaveLength(1);
    expect(p.blocks[0].images[0].link.mode).toBe("none");
  });
});
