/**
 * slicer.js
 *
 * Lógica pura do fatiador de arte (sem DOM), para ser testável:
 * - modelo de cortes: cortes horizontais (y) definem faixas; cortes
 *   verticais (pontos {x, y}) pertencem à faixa que contém o y
 * - montagem das fatias (retângulos) e dos nomes de arquivo
 * - sugestão automática de cortes em regiões de cor uniforme
 * - conversão das fatias em blocos do projeto (ainda sem URL)
 */

import { buildUtmContent } from "./autoLayout.js";

/** Ordena, arredonda e remove duplicados/fora dos limites (0 < v < max). */
export function normalizePositions(values, max) {
  return [...new Set(values.map((v) => Math.round(v)))]
    .filter((v) => v > 0 && v < max)
    .sort((a, b) => a - b);
}

/** Nome do arquivo de uma fatia: "01" para faixa inteira, "02_1" para coluna. */
export function sliceName(bandIndex, columnIndex, columnCount) {
  const band = String(bandIndex + 1).padStart(2, "0");
  return columnCount > 1 ? `${band}_${columnIndex + 1}` : band;
}

/**
 * @param {{ width: number, height: number, hCuts: number[], vCuts: { x: number, y: number }[] }} params
 * @returns {{ index: number, y: number, height: number, columns: { x: number, width: number, name: string }[] }[]}
 */
export function buildSlices({ width, height, hCuts, vCuts }) {
  const ys = [0, ...normalizePositions(hCuts, height), height];

  return ys.slice(0, -1).map((y, index) => {
    const bottom = ys[index + 1];
    const xs = [
      0,
      ...normalizePositions(
        vCuts.filter((cut) => cut.y >= y && cut.y < bottom).map((cut) => cut.x),
        width
      ),
      width,
    ];

    const columnCount = xs.length - 1;
    return {
      index,
      y,
      height: bottom - y,
      columns: xs.slice(0, -1).map((x, columnIndex) => ({
        x,
        width: xs[columnIndex + 1] - x,
        name: sliceName(index, columnIndex, columnCount),
      })),
    };
  });
}

/**
 * Sugere cortes no meio de regiões de cor uniforme.
 *
 * Para cortes horizontais (axis "y"), cada linha de pixels entre crossStart e
 * crossEnd (em x) é analisada; uma linha é "uniforme" quando todos os pixels
 * ficam dentro da tolerância do primeiro. Sequências de linhas uniformes com
 * pelo menos `minRun` px, que não encostam na borda, viram um corte no meio.
 * Para cortes verticais (axis "x"), o mesmo vale para colunas dentro da faixa.
 *
 * @param {{ data: Uint8ClampedArray, width: number, height: number }} image - RGBA
 * @param {"x"|"y"} axis
 * @param {{ start?: number, end?: number, crossStart?: number, crossEnd?: number, minRun?: number, tolerance?: number }} options
 *   start/end: intervalo no eixo dos cortes; crossStart/crossEnd: intervalo analisado no outro eixo
 * @returns {number[]} posições sugeridas
 */
export function detectUniformCuts(image, axis, options = {}) {
  const { data, width, height } = image;
  const along = axis === "y" ? height : width;
  const across = axis === "y" ? width : height;

  const start = options.start ?? 0;
  const end = options.end ?? along;
  const crossStart = options.crossStart ?? 0;
  const crossEnd = options.crossEnd ?? across;
  const minRun = options.minRun ?? 16;
  const tolerance = options.tolerance ?? 6;

  const pixel = (a, b) => {
    // a = posição no eixo dos cortes, b = posição no eixo cruzado
    const x = axis === "y" ? b : a;
    const y = axis === "y" ? a : b;
    return (y * width + x) * 4;
  };

  const close = (p, q) =>
    Math.abs(data[p] - data[q]) <= tolerance &&
    Math.abs(data[p + 1] - data[q + 1]) <= tolerance &&
    Math.abs(data[p + 2] - data[q + 2]) <= tolerance &&
    Math.abs(data[p + 3] - data[q + 3]) <= tolerance;

  const isUniform = (a) => {
    const first = pixel(a, crossStart);
    for (let b = crossStart + 1; b < crossEnd; b++) {
      if (!close(pixel(a, b), first)) return false;
    }
    return true;
  };

  const cuts = [];
  let runStart = null;

  const closeRun = (runEnd) => {
    // runEnd é exclusivo
    const touchesEdge = runStart === start || runEnd === end;
    if (!touchesEdge && runEnd - runStart >= minRun) {
      cuts.push(Math.floor((runStart + runEnd) / 2));
    }
    runStart = null;
  };

  for (let a = start; a < end; a++) {
    const uniform = isUniform(a);

    // Uma sequência só continua se a cor for a mesma (uma coluna inteira
    // preta seguida de uma inteira branca são duas regiões diferentes).
    if (runStart !== null && (!uniform || !close(pixel(a, crossStart), pixel(runStart, crossStart)))) {
      closeRun(a);
    }
    if (uniform && runStart === null) {
      runStart = a;
    }
  }
  if (runStart !== null) closeRun(end);

  return cuts;
}

/** Nome final do arquivo (sem extensão), com prefixo opcional. */
export function sliceFileBase(prefix, name) {
  const clean = (prefix || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return clean ? `${clean}_${name}` : name;
}

/**
 * Transforma as faixas do fatiador em blocos do projeto, sem URL ainda:
 * faixa sem cortes verticais -> single; com cortes -> group.
 *
 * @param {ReturnType<typeof buildSlices>} bands
 * @param {{ prefix?: string, defaultWidth: number, linkMode: string, utmContentPattern: string, firstBlockNumber?: number }} options
 */
export function slicesToBlocks(bands, { prefix, defaultWidth, linkMode, utmContentPattern, firstBlockNumber = 1 }) {
  return bands.map((band, bandIndex) => ({
    id: crypto.randomUUID(),
    type: band.columns.length > 1 ? "group" : "single",
    sourceWidth: null,
    targetWidth: defaultWidth,
    images: band.columns.map((column, columnIndex) => {
      const fileBase = sliceFileBase(prefix, column.name);
      let utmContent = "";
      if (linkMode === "utm-global") {
        utmContent =
          utmContentPattern === "filename"
            ? fileBase
            : buildUtmContent(utmContentPattern, {
                url: "",
                blockNumber: firstBlockNumber + bandIndex,
                imageNumber: columnIndex + 1,
                imagesInBlock: band.columns.length,
              });
      }
      return {
        id: crypto.randomUUID(),
        url: "",
        sliceName: fileBase,
        originalWidth: column.width,
        originalHeight: band.height,
        alt: "",
        link: { mode: linkMode, path: "", href: "", utmContent },
      };
    }),
  }));
}
