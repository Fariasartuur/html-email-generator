import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import {
  importProfile,
  normalizeProfile,
  profileFromFiles,
  profileSnapshot,
  profileToFiles,
  profileToZip,
  renderSection,
  settingsFromProfile,
} from "./clientProfile";
import { generateHtml } from "./htmlGenerator";
import { parseHtmlToBlocks } from "./htmlParser";
import { makeDefaultProject, normalizeProject } from "./project";

const HEADER = '<table width="600"><tr><td><img src="https://x.com/logo.png" alt="Logo"></td></tr></table>';
const FOOTER = '<table width="600"><tr><td><a href="%%unsub_center_url%%">Descadastrar</a></td></tr></table>';

const folder = {
  "comgas/client.json": JSON.stringify({
    name: "Comgás",
    settings: { defaultWidth: 640, baseUrl: "https://www.comgas.com.br", utm: { source: "sfmc", medium: "email" } },
    header: { type: "html", file: "header.html" },
    footer: { type: "html", file: "footer.html" },
    sfmc: { contentBuilderFolder: "Comgás/Emails" },
  }),
  "comgas/header.html": HEADER,
  "comgas/footer.html": FOOTER,
};

describe("normalizeProfile", () => {
  it("lê a pasta do perfil e embute o HTML", () => {
    const profile = profileFromFiles(folder);
    expect(profile).toMatchObject({
      id: "comgas",
      name: "Comgás",
      settings: { defaultWidth: 640, utmContentPattern: "filename" },
      header: { type: "html", html: HEADER },
      footer: { type: "html", html: FOOTER },
      sfmc: { contentBuilderFolder: "Comgás/Emails" },
    });
  });

  it("aceita bloco do SFMC e nenhum", () => {
    const profile = normalizeProfile({
      name: "Cliente X",
      header: { type: "contentBlock", key: "header-x" },
    });
    expect(profile.header).toEqual({ type: "contentBlock", key: "header-x" });
    expect(profile.footer).toEqual({ type: "none" });
    expect(renderSection(profile.header)).toBe('%%=ContentBlockByKey("header-x")=%%');
  });

  it("dá erros claros", () => {
    expect(() => normalizeProfile({})).toThrow(/name/);
    expect(() => normalizeProfile({ name: "A", header: { type: "foo" } })).toThrow(/inválido/);
    expect(() => normalizeProfile({ name: "A", header: { type: "contentBlock" } })).toThrow(/key/);
    expect(() => normalizeProfile({ name: "A", footer: { type: "html", file: "nao-existe.html" } })).toThrow(/nao-existe/);
    expect(() => profileFromFiles({ "x.txt": "" })).toThrow(/client.json/);
  });
});

describe("import/export", () => {
  it("ida e volta pelo zip mantém o perfil", async () => {
    const original = profileFromFiles(folder);
    const zipData = await profileToZip(original, "uint8array");

    const names = Object.keys((await JSZip.loadAsync(zipData)).files);
    expect(names).toEqual(expect.arrayContaining(["comgas/client.json", "comgas/header.html", "comgas/footer.html"]));

    expect(await importProfile("comgas.zip", zipData)).toEqual(original);
  });

  it("importa .json único com HTML embutido e recusa referência a arquivo", async () => {
    const json = JSON.stringify({ name: "Y", header: { type: "html", html: "<p>oi</p>" } });
    expect((await importProfile("y.json", json)).header.html).toBe("<p>oi</p>");

    const withFile = JSON.stringify({ name: "Y", header: { type: "html", file: "header.html" } });
    await expect(importProfile("y.json", withFile)).rejects.toThrow(/\.zip/);
  });

  it("profileToFiles separa o HTML em arquivos", () => {
    const files = profileToFiles(profileFromFiles(folder));
    expect(JSON.parse(files["client.json"]).header).toEqual({ type: "html", file: "header.html" });
    expect(files["footer.html"]).toBe(FOOTER);
  });
});

describe("projeto com perfil", () => {
  function projectWithProfile(profile) {
    const project = makeDefaultProject();
    project.settings = settingsFromProfile(profile, { utm: { campaign: "bf" } });
    project.profile = profileSnapshot(profile);
    project.blocks = [
      {
        id: "s",
        type: "single",
        sourceWidth: null,
        targetWidth: 640,
        images: [
          {
            id: "img",
            url: "https://x.com/banner.png",
            originalWidth: 1280,
            originalHeight: 600,
            alt: "",
            link: { mode: "none", path: "", href: "", utmContent: "" },
          },
        ],
      },
    ];
    return project;
  }

  it("gera header + blocos + footer na ordem, mantendo a campanha", () => {
    const project = projectWithProfile(profileFromFiles(folder));
    expect(project.settings.utm).toEqual({ source: "sfmc", medium: "email", campaign: "bf" });

    const html = generateHtml(project);
    const iHeader = html.indexOf("logo.png");
    const iBody = html.indexOf("banner.png");
    const iFooter = html.indexOf("unsub_center_url");
    const iTracking = html.indexOf("opencounter");
    expect(iHeader).toBeGreaterThan(-1);
    expect(iHeader < iBody && iBody < iFooter && iFooter < iTracking).toBe(true);
  });

  it("bloco do SFMC vira ContentBlockByKey no HTML e faixa no preview", () => {
    const profile = normalizeProfile({ name: "WP", header: { type: "contentBlock", key: "hdr-wp" } });
    const project = projectWithProfile(profile);
    expect(generateHtml(project)).toContain('%%=ContentBlockByKey("hdr-wp")=%%');

    const preview = generateHtml(project, { preview: true });
    expect(preview).not.toContain("ContentBlockByKey");
    expect(preview).toContain("hdr-wp");
  });

  it("parser ignora imagens do header ao sincronizar o HTML editado", () => {
    const project = projectWithProfile(profileFromFiles(folder));
    const edited = generateHtml(project).replace('alt=""', 'alt="Banner novo"');
    const result = parseHtmlToBlocks(edited, project);
    expect(result.ok).toBe(true);
    expect(result.blocks[0].images[0].alt).toBe("Banner novo");
  });

  it("JSON do projeto exportado carrega o perfil junto", () => {
    const project = projectWithProfile(profileFromFiles(folder));
    const roundTrip = normalizeProject(JSON.parse(JSON.stringify(project)));
    expect(roundTrip.profile.header.html).toBe(HEADER);
    expect(generateHtml(roundTrip)).toBe(generateHtml(project));
  });
});

describe("ajustes para o padrão Pontes", () => {
  const legal = '<table align="center" width="600px"><custom name="opencounter" type="tracking"></custom><tr><td><a href="%%unsub_center_url%%">clique aqui</a></td></tr></table>';

  it("campanha padrão do perfil entra quando o projeto não tem campanha", () => {
    const profile = normalizeProfile({ name: "Atlante", settings: { utm: { campaign: "%%Emailname_%%" } } });
    expect(settingsFromProfile(profile, { utm: {} }).utm.campaign).toBe("%%Emailname_%%");
    expect(settingsFromProfile(profile, { utm: { campaign: "bf" } }).utm.campaign).toBe("bf");
  });

  it("não duplica o opencounter quando o footer já tem", () => {
    const profile = normalizeProfile({ name: "Atlante", footer: { type: "html", html: legal } });
    const project = makeDefaultProject();
    project.profile = profileSnapshot(profile);
    const html = generateHtml(project);
    expect(html.match(/opencounter/g)).toHaveLength(1);

    project.profile = null;
    expect(generateHtml(project).match(/opencounter/g)).toHaveLength(1);
  });
});

describe("layout do documento", () => {
  const LAYOUT = '<!DOCTYPE html>\n<html><body style="background-color:#DCDCDC; margin:0;">\n<table width="600" align="center" style="background-color:#ffffff;"><tr><td>\n{{EMAIL}}\n</td></tr></table>\n</body></html>\n';
  const WEPINK_FOOTER = '%%=ContentBlockByKey("footer_pink")=%%\n<table width="0"><tr><td><custom name="opencounter" type="tracking"></custom></td></tr></table>';

  function projectWith(profile, blocks = []) {
    const project = makeDefaultProject();
    project.profile = profileSnapshot(profile);
    project.blocks = blocks;
    return project;
  }

  it("envolve o email com o layout (Comgás: fundo cinza + tabela branca)", () => {
    const profile = profileFromFiles({
      "comgas/client.json": JSON.stringify({ name: "Comgás", layout: { file: "layout.html" } }),
      "comgas/layout.html": LAYOUT,
    });
    const html = generateHtml(projectWith(profile, [{ id: "a", type: "amp", content: "%%[ SET @x = 1 ]%%" }]));
    expect(html.startsWith("<!DOCTYPE html>")).toBe(true);
    expect(html).toContain('background-color:#DCDCDC');
    expect(html.indexOf("%%[ SET @x")).toBeGreaterThan(html.indexOf("<body"));
    expect(html.trim().endsWith("</html>")).toBe(true);
    expect(html).not.toContain("{{EMAIL}}");
  });

  it("exige exatamente um {{EMAIL}}", () => {
    expect(() => normalizeProfile({ name: "X", layout: { html: "<body></body>" } })).toThrow(/exatamente uma vez/);
    expect(() => normalizeProfile({ name: "X", layout: { html: "{{EMAIL}}{{EMAIL}}" } })).toThrow(/encontrei 2/);
    expect(() => normalizeProfile({ name: "X", layout: { file: "nao.html" } })).toThrow(/nao.html/);
  });

  it("ida e volta pelo zip leva o layout.html", async () => {
    const profile = normalizeProfile({ name: "Comgás", layout: { html: LAYOUT } });
    expect(profileToFiles(profile)["layout.html"]).toBe(LAYOUT);
    expect(JSON.parse(profileToFiles(profile)["client.json"]).layout).toEqual({ file: "layout.html" });
    expect((await importProfile("comgas.zip", await profileToZip(profile, "uint8array"))).layout.html).toBe(LAYOUT);
  });

  it("opencounter no footer em HTML com bloco do SFMC não é repetido; preview troca o bloco", () => {
    const profile = normalizeProfile({
      name: "WePink",
      header: { type: "contentBlock", key: "header_snippet" },
      footer: { type: "html", html: WEPINK_FOOTER },
    });
    const project = projectWith(profile);
    const real = generateHtml(project);
    expect(real.match(/opencounter/g)).toHaveLength(1);
    expect(real).toContain('%%=ContentBlockByKey("footer_pink")=%%');

    const preview = generateHtml(project, { preview: true });
    expect(preview).not.toMatch(/ContentBlockByKey\(/);
    expect(preview).toContain("footer_pink");
    expect(preview).toContain("header_snippet");
  });

  it("projeto exportado carrega o layout e o parser ignora imagens dele", () => {
    const layout = '<body><img src="https://x.com/pixel.png">{{EMAIL}}<img src="https://x.com/rodape.png"></body>';
    const profile = normalizeProfile({ name: "L", layout: { html: layout } });
    const project = projectWith(profile, [
      { id: "s", type: "single", sourceWidth: null, targetWidth: 600, images: [{ id: "i", url: "https://x.com/a.png", originalWidth: 600, originalHeight: 100, alt: "", link: { mode: "none", path: "", href: "", utmContent: "" } }] },
    ]);
    const roundTrip = normalizeProject(JSON.parse(JSON.stringify(project)));
    expect(roundTrip.profile.layout.html).toBe(layout);

    const edited = generateHtml(project).replace('alt=""', 'alt="novo"');
    const result = parseHtmlToBlocks(edited, project);
    expect(result.ok).toBe(true);
    expect(result.blocks[0].images[0].alt).toBe("novo");
  });
});
