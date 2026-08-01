/**
 * htmlGenerator.js
 *
 * Gera o HTML final do email a partir do Project, seguindo o padrão de
 * tabelas com largura fixa (uma <table> por bloco, <td> por imagem).
 * Calcula a largura de cada imagem on-the-fly usando rounding.js — o
 * calculatedWidth nunca é persistido no estado, sempre derivado aqui.
 */

import { calculateBlockWidths, calculateSingleWidth } from "../utils/rounding";
import { buildLink } from "./utmBuilder";

const IMG_STYLE = (width) =>
  `display: block; max-width: ${width}px; min-width: ${width}px; width: 100%;`;

/**
 * Gera o HTML de uma única <img> envolvida (ou não) por <a>, dentro de um <td>.
 */
function renderImageCell(image, width, projectSettings) {
  const href = buildLink(image.link, projectSettings);
  const style = IMG_STYLE(width);
  const alt = image.alt || "";

  const imgTag = `<img src="${image.url}" alt="${alt}" width="${width}" style="${style}" />`;

  const linkedImg =
    href === "#" && image.link?.mode === "none"
      ? `<a href="#">${imgTag}</a>`
      : `<a href="${href}" target="_blank">${imgTag}</a>`;

  return `
                <td width="${width}">
                    ${linkedImg}
                </td>`;
}

/**
 * Gera o HTML de um bloco inteiro (uma <table> com uma <tr>, contendo 1+ <td>).
 */
function renderBlock(block, projectSettings) {
  if (block.type === "single") {
    const image = block.images[0];
    if (!image) return "";

    const width = calculateSingleWidth(block.targetWidth);
    return `
    <table cellpadding="0" cellspacing="0" width="${block.targetWidth}" align="center">
        <tr>${renderImageCell(image, width, projectSettings)}
        </tr>
    </table>`;
  }

  // type === "group"
  if (!block.images || block.images.length === 0) return "";

  const originalWidths = block.images.map((img) => img.originalWidth || 0);
  const { widths } = calculateBlockWidths(originalWidths, block.sourceWidth, block.targetWidth);

  const cells = block.images
    .map((image, index) => renderImageCell(image, widths[index], projectSettings))
    .join("");

  return `
    <table cellpadding="0" cellspacing="0" width="${block.targetWidth}" align="center">
        <tr>${cells}
        </tr>
    </table>`;
}


export function generateHtml(project) {
  const blocksHtml = project.blocks
    .map((block) => renderBlock(block, project.settings))
    .join("\n");

  return `<table cellpadding="0" cellspacing="0" width="${project.settings.defaultWidth}" align="center">
    <tr>
        <td>
${blocksHtml}
        </td>
    </tr>
</table>`;
}