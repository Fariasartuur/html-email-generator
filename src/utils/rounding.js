/**
 * rounding.js
 *
 * Calcula a largura final de cada imagem de um bloco, aplicando o fator de
 * escala (targetWidth / sourceWidth) sobre a largura original de cada imagem,
 * arredondado para 2 casas decimais. Não força a soma a bater exatamente
 * targetWidth — cada imagem apenas reflete a mesma escala, com uma pequena
 * diferença natural de arredondamento (irrelevante na prática com 2 casas).
 */

/**
 * @param {number[]} originalWidths - larguras originais das imagens (na escala do sourceWidth), na ordem em que aparecem no bloco
 * @param {number} sourceWidth - largura da arte original de onde as imagens foram cortadas
 * @param {number} targetWidth - largura final desejada para o bloco (soma das imagens)
 * @returns {{ widths: number[] }}
 *   widths: largura final calculada de cada imagem (2 casas decimais), mesma ordem de entrada
 */
export function calculateBlockWidths(originalWidths, sourceWidth, targetWidth) {
  if (!sourceWidth || sourceWidth <= 0) {
    throw new Error("sourceWidth precisa ser um número maior que zero.");
  }
  if (!originalWidths || originalWidths.length === 0) {
    return { widths: [] };
  }

  const scale = targetWidth / sourceWidth;

  const widths = originalWidths.map((w) => roundTo2Decimals(w * scale));

  return { widths };
}

/**
 * Calcula a largura de uma única imagem em modo "single" (bloco com uma imagem só,
 * que ocupa 100% do targetWidth).
 *
 * @param {number} targetWidth - largura final desejada para o bloco
 * @returns {number} sempre igual a targetWidth
 */
export function calculateSingleWidth(targetWidth) {
  return roundTo2Decimals(targetWidth);
}

function roundTo2Decimals(value) {
  return Math.round(value * 100) / 100;
}