import { beforeEach, describe, expect, it } from "vitest";
import {
  buildUtmContent,
  fillEmptyUtmContent,
  filenameSlug,
  layoutToBlocks,
  matchUrlsToSlots,
  parseUrlList,
  proposeLayout,
} from "./autoLayout";
import { deleteProfile, listProfiles, loadAutosave, saveAutosave, saveProfile } from "./storage";
import { generateHtml } from "./htmlGenerator";
import { makeDefaultProject } from "./project";

const item = (url, width, height, line) => ({ url, width, height, line });

describe("parseUrlList", () => {
  it("separa linhas e URLs na mesma linha", () => {
    expect(parseUrlList("a.png\n\n b.png  c.png \r\nd.png;e.png")).toEqual([
      ["a.png"],
      ["b.png", "c.png"],
      ["d.png", "e.png"],
    ]);
  });
});

describe("filenameSlug", () => {
  it("extrai o nome do arquivo sem extensão nem acento", () => {
    expect(filenameSlug("https://image.s10.sfmc-content.com/lib/fe3/m/1/Banner_Promoção-1.png?x=1")).toBe(
      "banner_promocao-1"
    );
  });
});

describe("proposeLayout", () => {
  it("monta single e grupo pela largura e altura", () => {
    const { artWidth, groups } = proposeLayout([
      item("topo", 1200, 300, 0),
      item("a", 400, 500, 1),
      item("b", 400, 500, 2),
      item("c", 400, 500, 3),
      item("rodape", 1200, 200, 4),
    ]);
    expect(artWidth).toBe(1200);
    expect(groups.map((g) => [g.type, g.items.length])).toEqual([
      ["single", 1],
      ["group", 3],
      ["single", 1],
    ]);
    expect(groups.every((g) => !g.warning)).toBe(true);
  });

  it("separa dois grupos seguidos quando o primeiro fecha a largura", () => {
    const { groups } = proposeLayout([
      item("a", 600, 400, 0),
      item("b", 600, 400, 1),
      item("c", 600, 400, 2),
      item("d", 600, 400, 3),
      item("full", 1200, 100, 4),
    ]);
    expect(groups.map((g) => g.items.length)).toEqual([2, 2, 1]);
  });

  it("respeita grupo explícito na mesma linha", () => {
    const { groups } = proposeLayout([item("a", 1200, 300, 0), item("b", 1200, 300, 0)]);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({ type: "group", explicit: true });
  });

  it("avisa sobre imagem estreita sozinha e erro de leitura", () => {
    const { groups } = proposeLayout([
      item("full", 1200, 300, 0),
      item("logo", 300, 80, 1),
      { url: "quebrada", width: 0, height: 0, line: 2, error: "falhou" },
    ]);
    expect(groups[1].warning).toMatch(/estreita/);
    expect(groups[2].warning).toBe("falhou");
  });
});

describe("layoutToBlocks", () => {
  it("gera blocos com sourceWidth automático e HTML com soma exata", () => {
    const { groups } = proposeLayout([
      item("https://x.com/01.png", 1200, 300, 0),
      item("https://x.com/02_1.png", 397, 500, 1),
      item("https://x.com/02_2.png", 403, 500, 2),
      item("https://x.com/02_3.png", 400, 500, 3),
    ]);
    const blocks = layoutToBlocks(groups, { defaultWidth: 600, linkMode: "utm-global", utmContentPattern: "position" });
    expect(blocks[1].sourceWidth).toBeNull();
    expect(blocks[1].images.map((i) => i.link.utmContent)).toEqual(["bloco2_1", "bloco2_2", "bloco2_3"]);

    const p = makeDefaultProject();
    p.blocks = blocks;
    const widths = [...generateHtml(p).matchAll(/<td width="(\d+)">/g)].map((m) => Number(m[1]));
    expect(widths.slice(1).reduce((a, b) => a + b, 0)).toBe(600);
  });
});

describe("utm_content", () => {
  it("monta por posição e preenche só os vazios", () => {
    expect(buildUtmContent("position", { url: "", blockNumber: 3, imageNumber: 1, imagesInBlock: 1 })).toBe("bloco3");
    const blocks = [
      { id: "a", type: "amp", content: "" },
      {
        id: "g",
        type: "group",
        images: [
          { id: "1", url: "https://x.com/a.png", link: { mode: "utm-global", utmContent: "" } },
          { id: "2", url: "https://x.com/b.png", link: { mode: "utm-global", utmContent: "manual" } },
        ],
      },
    ];
    const filled = fillEmptyUtmContent(blocks, "filename");
    expect(filled[1].images.map((i) => i.link.utmContent)).toEqual(["a", "manual"]);
    expect(filled[0]).toBe(blocks[0]);
  });
});

describe("storage", () => {
  beforeEach(() => localStorage.clear());

  it("salva e recarrega o projeto", () => {
    const p = makeDefaultProject();
    p.name = "Teste";
    saveAutosave(p);
    expect(loadAutosave().name).toBe("Teste");
  });

  it("ignora autosave corrompido", () => {
    localStorage.setItem("heg:current-project", "{quebrado");
    expect(loadAutosave()).toBeNull();
  });

  it("migra presets antigos para perfis sem header/footer", () => {
    localStorage.setItem(
      "heg:client-presets",
      JSON.stringify([{ id: "x", name: "Comgás", settings: { defaultWidth: 640, baseUrl: "https://comgas.com.br", utm: { source: "sfmc" } } }])
    );
    const profiles = listProfiles();
    expect(profiles).toHaveLength(1);
    expect(profiles[0]).toMatchObject({ id: "comgas", name: "Comgás", header: { type: "none" } });
    expect(profiles[0].settings).toMatchObject({ defaultWidth: 640, baseUrl: "https://comgas.com.br" });
    expect(localStorage.getItem("heg:client-presets")).toBeNull();
    expect(listProfiles()).toHaveLength(1);
  });

  it("salva, substitui pelo id e exclui perfis", () => {
    saveProfile({ name: "Pontes", settings: { defaultWidth: 600 } });
    saveProfile({ name: "Pontes", settings: { defaultWidth: 700 } });
    expect(listProfiles()).toHaveLength(1);
    expect(listProfiles()[0].settings.defaultWidth).toBe(700);
    deleteProfile("pontes");
    expect(listProfiles()).toEqual([]);
  });
});

describe("matchUrlsToSlots", () => {
  const slot = (sliceName, w = 600, h = 300) => ({
    blockId: "b",
    image: { id: sliceName, url: "", sliceName, originalWidth: w, originalHeight: h },
  });

  it("casa pelo nome quando todos batem, mesmo fora de ordem", () => {
    const result = matchUrlsToSlots(
      [slot("01"), slot("02_1", 300), slot("02_2", 300)],
      [
        { url: "https://x.com/02_2.png", width: 300, height: 300 },
        { url: "https://x.com/01.png", width: 600, height: 300 },
        { url: "https://x.com/02_1.png", width: 300, height: 300 },
      ]
    );
    expect(result.by).toBe("filename");
    expect(result.pairs.map((p) => p.item.url.split("/").pop())).toEqual(["01.png", "02_1.png", "02_2.png"]);
    expect(result.pairs.every((p) => !p.warning)).toBe(true);
  });

  it("cai para a ordem quando o SFMC renomeou e avisa dimensão diferente", () => {
    const result = matchUrlsToSlots(
      [slot("01"), slot("02")],
      [
        { url: "https://x.com/a1b2.png", width: 600, height: 300 },
        { url: "https://x.com/c3d4.png", width: 600, height: 301 },
        { url: "https://x.com/sobra.png", width: 600, height: 300 },
      ]
    );
    expect(result.by).toBe("order");
    expect(result.pairs[1].warning).toMatch(/Esperado 600×300/);
    expect(result.extra).toBe(1);
  });
});
