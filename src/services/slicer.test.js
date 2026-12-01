import { describe, expect, it } from "vitest";
import { buildSlices, detectUniformCuts, normalizePositions, sliceFileBase, sliceName, slicesToBlocks } from "./slicer";
import { matchUrlsToSlots, listEmptyImageSlots } from "./autoLayout";
import { generateHtml } from "./htmlGenerator";
import { makeDefaultProject } from "./project";

/** Cria uma imagem RGBA branca e permite pintar retângulos pretos. */
function makeImage(width, height, rects = []) {
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  rects.forEach(([x0, y0, w, h]) => {
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        const p = (y * width + x) * 4;
        data[p] = data[p + 1] = data[p + 2] = 0;
      }
    }
  });
  return { data, width, height };
}

describe("buildSlices", () => {
  it("monta faixas e colunas com nomes na ordem", () => {
    const bands = buildSlices({
      width: 1200,
      height: 1000,
      hCuts: [600, 300, 300, 0, 1000],
      vCuts: [
        { x: 400, y: 350 },
        { x: 800, y: 500 },
        { x: 600, y: 10 }, // pertence à primeira faixa? não: y=10 está na faixa 0
      ],
    });

    expect(bands.map((b) => [b.y, b.height])).toEqual([
      [0, 300],
      [300, 300],
      [600, 400],
    ]);
    expect(bands[0].columns.map((c) => c.name)).toEqual(["01_1", "01_2"]);
    expect(bands[1].columns.map((c) => [c.x, c.width, c.name])).toEqual([
      [0, 400, "02_1"],
      [400, 400, "02_2"],
      [800, 400, "02_3"],
    ]);
    expect(bands[2].columns).toEqual([{ x: 0, width: 1200, name: "03" }]);
  });

  it("sem cortes vira uma fatia só", () => {
    expect(buildSlices({ width: 600, height: 800, hCuts: [], vCuts: [] })).toEqual([
      { index: 0, y: 0, height: 800, columns: [{ x: 0, width: 600, name: "01" }] },
    ]);
  });
});

describe("helpers", () => {
  it("normalizePositions", () => {
    expect(normalizePositions([10.4, 10, 0, 50, 99, 100, 30], 100)).toEqual([10, 30, 50, 99]);
  });
  it("sliceName", () => {
    expect(sliceName(0, 0, 1)).toBe("01");
    expect(sliceName(11, 2, 3)).toBe("12_3");
  });
});

describe("detectUniformCuts", () => {
  it("sugere cortes horizontais no meio dos espaços em branco", () => {
    // conteúdo em y 0-99, espaço 100-139, conteúdo 140-199, espaço 200-209 (curto), conteúdo 210-299
    const image = makeImage(100, 300, [
      [10, 0, 80, 100],
      [10, 140, 80, 60],
      [10, 210, 80, 90],
    ]);
    expect(detectUniformCuts(image, "y", { minRun: 16 })).toEqual([120]);
    expect(detectUniformCuts(image, "y", { minRun: 8 })).toEqual([120, 205]);
  });

  it("ignora regiões que encostam na borda", () => {
    const image = makeImage(100, 200, [[10, 50, 80, 100]]); // branco no topo e no fim
    expect(detectUniformCuts(image, "y")).toEqual([]);
  });

  it("sugere cortes verticais dentro de uma faixa", () => {
    // faixa y 0-99 com três "cards" (com respiro em cima/embaixo) separados por 20px de branco
    const image = makeImage(300, 100, [
      [0, 20, 90, 60],
      [110, 20, 80, 60],
      [210, 20, 90, 60],
    ]);
    expect(detectUniformCuts(image, "x", { crossStart: 0, crossEnd: 100, minRun: 16 })).toEqual([100, 200]);
  });
});

describe("slicesToBlocks + preenchimento de URLs", () => {
  it("fluxo completo: fatiar, criar blocos, casar URLs e gerar HTML", () => {
    const bands = buildSlices({
      width: 1200,
      height: 900,
      hCuts: [300, 600],
      vCuts: [{ x: 397, y: 400 }, { x: 800, y: 400 }],
    });
    const blocks = slicesToBlocks(bands, {
      prefix: "Black Friday Comgás",
      defaultWidth: 600,
      linkMode: "utm-global",
      utmContentPattern: "filename",
    });

    expect(blocks.map((b) => b.type)).toEqual(["single", "group", "single"]);
    expect(blocks[1].images.map((i) => i.sliceName)).toEqual([
      "black_friday_comgas_02_1",
      "black_friday_comgas_02_2",
      "black_friday_comgas_02_3",
    ]);
    expect(blocks[1].images[0].link.utmContent).toBe("black_friday_comgas_02_1");

    const slots = listEmptyImageSlots(blocks);
    const items = slots.map((slot) => ({
      url: `https://image.sfmc.com/lib/m/1/${slot.image.sliceName}.png`,
      width: slot.image.originalWidth,
      height: slot.image.originalHeight,
    }));
    const { by, pairs } = matchUrlsToSlots(slots, items.reverse());
    expect(by).toBe("filename");
    expect(pairs.every((p) => !p.warning)).toBe(true);

    const urlById = new Map(pairs.map((p) => [p.slot.image.id, p.item.url]));
    const project = makeDefaultProject();
    project.blocks = blocks.map((b) => ({ ...b, images: b.images.map((i) => ({ ...i, url: urlById.get(i.id) })) }));

    const widths = [...generateHtml(project).matchAll(/<td width="(\d+)">/g)].map((m) => Number(m[1]));
    expect(widths).toEqual([600, 199, 201, 200, 600]);
  });

  it("sliceFileBase sem prefixo", () => {
    expect(sliceFileBase("", "03")).toBe("03");
  });
});
