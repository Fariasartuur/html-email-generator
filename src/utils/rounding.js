/**
 * rounding.js
 *
 * Calcula a largura final de cada imagem de um bloco, aplicando o fator de
 * escala (targetWidth / sourceWidth) sobre a largura original de cada imagem.
 *
 * As larguras saem sempre INTEIRAS: o atributo HTML `width` só aceita inteiro
 * e o Outlook (motor do Word) arredonda decimais do jeito dele, o que pode
 * estourar a largura da tabela e quebrar a linha. Para que a soma continue
 * exata, o resto do arredondamento é distribuído pelo método dos maiores
 * restos (as imagens com maior parte fracionária ganham +1px).
 */

/**
 * @param {number[]} originalWidths - larguras originais das imagens (na escala do sourceWidth), na ordem em que aparecem no bloco
 * @param {number} sourceWidth - largura da arte original de onde as imagens foram cortadas.
 *   Se for inválido (0, vazio, negativo), usa a soma das larguras originais.
 * @param {number} targetWidth - largura final desejada para o bloco (soma das imagens)
 * @returns {{ widths: number[] }}
 *   widths: largura final inteira de cada imagem, mesma ordem de entrada
 */
export function calculateBlockWidths(originalWidths, sourceWidth, targetWidth) {
  if (!originalWidths || originalWidths.length === 0) {
    return { widths: [] };
  }

  const safeOriginals = originalWidths.map((w) =>
    Number.isFinite(w) && w > 0 ? w : 0
  );
  const originalsSum = safeOriginals.reduce((acc, w) => acc + w, 0);
  const target = Number.isFinite(targetWidth) && targetWidth > 0 ? targetWidth : 0;

  // Nenhuma dimensão conhecida ainda: divide igualmente para não quebrar o preview.
  if (originalsSum === 0) {
    return { widths: distributeInteger(safeOriginals.map(() => target / safeOriginals.length)) };
  }

  const source =
    Number.isFinite(sourceWidth) && sourceWidth > 0 ? sourceWidth : originalsSum;

  const scale = target / source;
  const exact = safeOriginals.map((w) => w * scale);

  return { widths: distributeInteger(exact) };
}

/**
 * Arredonda uma lista de valores para inteiros mantendo a soma igual ao
 * arredondamento da soma exata (método dos maiores restos).
 *
 * @param {number[]} values
 * @returns {number[]}
 */
export function distributeInteger(values) {
  const total = Math.round(values.reduce((acc, v) => acc + v, 0));
  const floors = values.map((v) => Math.floor(v));
  let remainder = total - floors.reduce((acc, v) => acc + v, 0);

  const byFraction = values
    .map((v, index) => ({ index, fraction: v - Math.floor(v) }))
    .sort((a, b) => b.fraction - a.fraction || a.index - b.index);

  const result = [...floors];
  for (let i = 0; remainder > 0 && i < byFraction.length; i++, remainder--) {
    result[byFraction[i].index] += 1;
  }

  return result;
}

/**
 * Calcula a largura de uma única imagem em modo "single" (bloco com uma imagem só,
 * que ocupa 100% do targetWidth).
 *
 * @param {number} targetWidth - largura final desejada para o bloco
 * @returns {number} targetWidth arredondado para inteiro
 */
export function calculateSingleWidth(targetWidth) {
  return Number.isFinite(targetWidth) && targetWidth > 0 ? Math.round(targetWidth) : 0;
}

/**
 * Larguras finais das imagens de um bloco de imagem, na mesma regra usada
 * pelo htmlGenerator (single = targetWidth; group = proporcional, inteiro).
 * Usado pelos previews da interface.
 *
 * @param {object} block
 * @returns {number[]} uma largura por imagem renderizada
 */
export function blockFinalWidths(block) {
  if (!block?.images?.length) return [];
  if (block.type === "single") return [calculateSingleWidth(block.targetWidth)];
  return calculateBlockWidths(
    block.images.map((image) => image.originalWidth || 0),
    block.sourceWidth,
    block.targetWidth
  ).widths;
}
