import { describe, expect, it } from "vitest";
import { blockFinalWidths, calculateBlockWidths, calculateSingleWidth, distributeInteger } from "./rounding";
import { generateHtml } from "../services/htmlGenerator";
import { makeDefaultProject } from "../services/project";

const sum = (values) => values.reduce((acc, v) => acc + v, 0);

describe("calculateBlockWidths", () => {
  it("gera larguras inteiras que somam exatamente o targetWidth", () => {
    // 3 colunas de 400px numa arte de 1200 -> 600 / 3 = 200 cada
    expect(calculateBlockWidths([400, 400, 400], 1200, 600).widths).toEqual([200, 200, 200]);

    // Caso que antes gerava 199.99 / 200.01 etc.
    const { widths } = calculateBlockWidths([333, 334, 333], 1000, 600);
    expect(widths.every(Number.isInteger)).toBe(true);
    expect(sum(widths)).toBe(600);
  });

  it("distribui o resto para quem tem maior parte fracionária", () => {
    // 3 partes iguais de 100 -> 33.33 cada; um pixel sobra e vai para a primeira
    expect(calculateBlockWidths([1, 1, 1], 3, 100).widths).toEqual([34, 33, 33]);
  });

  it("mantém a soma exata em muitos cenários aleatórios", () => {
    for (let run = 0; run < 500; run++) {
      const count = 2 + Math.floor(Math.random() * 5);
      const originals = Array.from({ length: count }, () => 1 + Math.floor(Math.random() * 900));
      const target = 300 + Math.floor(Math.random() * 400);
      const { widths } = calculateBlockWidths(originals, sum(originals), target);
      expect(sum(widths)).toBe(target);
      expect(widths.every(Number.isInteger)).toBe(true);
    }
  });

  it("usa a soma das originais quando sourceWidth é inválido, em vez de lançar erro", () => {
    expect(calculateBlockWidths([300, 300], 0, 600).widths).toEqual([300, 300]);
    expect(calculateBlockWidths([300, 300], undefined, 600).widths).toEqual([300, 300]);
  });

  it("divide igualmente quando nenhuma dimensão foi lida ainda", () => {
    expect(calculateBlockWidths([0, 0], 600, 600).widths).toEqual([300, 300]);
  });

  it("retorna lista vazia para bloco sem imagens", () => {
    expect(calculateBlockWidths([], 600, 600).widths).toEqual([]);
  });
});

describe("calculateSingleWidth", () => {
  it("arredonda para inteiro e não devolve NaN", () => {
    expect(calculateSingleWidth(600)).toBe(600);
    expect(calculateSingleWidth(599.6)).toBe(600);
    expect(calculateSingleWidth(undefined)).toBe(0);
  });
});

describe("distributeInteger", () => {
  it("preserva a soma arredondada", () => {
    expect(sum(distributeInteger([10.5, 10.5, 10.5, 10.5]))).toBe(42);
  });
});


describe("blockFinalWidths", () => {
  const img = (w) => ({ id: String(w), url: "x.png", originalWidth: w, originalHeight: 10, alt: "", link: { mode: "none" } });

  it("bate com as larguras do HTML gerado", () => {
    const group = { id: "g", type: "group", sourceWidth: null, targetWidth: 600, images: [img(333), img(334), img(333)] };
    const single = { id: "s", type: "single", sourceWidth: null, targetWidth: 600, images: [img(1200)] };
    const project = makeDefaultProject();
    project.blocks = [single, group];
    const fromHtml = [...generateHtml(project).matchAll(/<td width="(\d+)">/g)].map((m) => Number(m[1]));
    expect([...blockFinalWidths(single), ...blockFinalWidths(group)]).toEqual(fromHtml);
  });

  it("bloco sem imagens", () => {
    expect(blockFinalWidths({ type: "group", images: [] })).toEqual([]);
    expect(blockFinalWidths(null)).toEqual([]);
  });
});
