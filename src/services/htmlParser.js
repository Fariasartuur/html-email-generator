/**
 * htmlParser.js
 *
 * Operação inversa do htmlGenerator: lê uma string HTML (editada manualmente
 * pelo usuário na aba HTML) e tenta atualizar os `blocks` existentes a partir
 * dela — sem tentar entender qualquer HTML do zero, só reconhecendo a
 * estrutura que o próprio htmlGenerator produz (table > tr > td > a? > img).
 *
 * Filosofia: edição INCREMENTAL, não importação. Cada <img> encontrada no
 * HTML é casada com a imagem correspondente nos blocks atuais pela ORDEM em
 * que aparece (mesma ordem que o htmlGenerator usou para gerar aquele HTML:
 * primeiro os blocos AMP, depois os demais na ordem da lista). Imagens que
 * estejam dentro do conteúdo livre de blocos AMP/raw-html ocupam posições na
 * contagem, mas não são sincronizadas. Se a contagem de <img> não bater, a
 * estrutura foi alterada demais e o parser desiste com um erro, em vez de
 * arriscar um mapeamento errado.
 *
 * O que É sincronizado a partir do HTML editado: src, alt, href (interpretado
 * de volta para link.mode/href quando possível) da <img>/<a> de cada posição.
 * O que NÃO é sincronizado: nada estrutural (não cria/remove blocos ou
 * imagens, não lê width — isso continua vindo do cálculo em rounding.js) e
 * nada do conteúdo de blocos AMP/raw-html nem do header/footer do perfil.
 */

import { buildLink } from "./utmBuilder.js";
import { splitLayout } from "./clientProfile.js";

const FREE_CONTENT_TYPES = new Set(["amp", "raw-html"]);

function countImagesInHtml(html) {
  if (!html) return 0;
  const doc = new DOMParser().parseFromString(html, "text/html");
  return doc.querySelectorAll("img").length;
}

/**
 * Lista plana das posições de <img> que o htmlGenerator produz, na ordem.
 * Posições vindas de blocos de conteúdo livre são `null` (não sincronizáveis).
 */
function buildImageSlots(blocks, profile) {
  // Mesma ordem do htmlGenerator: layout (antes), AMP, header do perfil,
  // blocos, footer do perfil, layout (depois).
  const asFreeBlock = (section) =>
    section?.type === "html" ? [{ type: "raw-html", content: section.html }] : [];

  const layout = splitLayout(profile?.layout);
  const layoutPart = (index) => (layout ? [{ type: "raw-html", content: layout[index] }] : []);

  const ordered = [
    ...layoutPart(0),
    ...blocks.filter((block) => block.type === "amp"),
    ...asFreeBlock(profile?.header),
    ...blocks.filter((block) => block.type !== "amp"),
    ...asFreeBlock(profile?.footer),
    ...layoutPart(1),
  ];

  const slots = [];
  ordered.forEach((block) => {
    if (FREE_CONTENT_TYPES.has(block.type)) {
      const count = countImagesInHtml(block.content);
      for (let i = 0; i < count; i++) slots.push(null);
      return;
    }

    // Bloco single gera só a primeira imagem.
    const images = block.images ?? [];
    const rendered = block.type === "single" ? images.slice(0, 1) : images;
    rendered.forEach((image) => slots.push(image));
  });

  return slots;
}

/**
 * @param {string} html - o HTML editado manualmente pelo usuário
 * @param {object} project - o project atual, usado como referência de quantas
 *   imagens/blocks existem e em que ordem, para casar cada <img> encontrada
 * @returns {{ ok: true, blocks: object[] } | { ok: false, error: string }}
 */
export function parseHtmlToBlocks(html, project) {
  let doc;
  try {
    doc = new DOMParser().parseFromString(html, "text/html");
  } catch {
    return { ok: false, error: "HTML inválido — não foi possível interpretar." };
  }

  const imgElements = Array.from(doc.querySelectorAll("img"));
  const slots = buildImageSlots(project.blocks, project.profile);

  if (imgElements.length !== slots.length) {
    return {
      ok: false,
      error: `Estrutura alterada: o HTML tem ${imgElements.length} imagem(ns), mas o projeto gera ${slots.length}. Edite só os valores existentes (src, alt, link), sem adicionar ou remover elementos.`,
    };
  }

  const updatesByImageId = new Map();

  imgElements.forEach((imgEl, index) => {
    const image = slots[index];
    if (!image) return;

    const anchorEl = imgEl.closest("a");
    const href = anchorEl ? anchorEl.getAttribute("href") || "" : null;

    updatesByImageId.set(image.id, {
      ...image,
      url: imgEl.getAttribute("src") || "",
      alt: imgEl.getAttribute("alt") || "",
      link: inferLinkFromHref(href, image.link, project.settings),
    });
  });

  const updatedBlocks = project.blocks.map((block) =>
    block.images
      ? {
          ...block,
          images: block.images.map((image) => updatesByImageId.get(image.id) || image),
        }
      : block
  );

  return { ok: true, blocks: updatedBlocks };
}

/**
 * Infere o novo link a partir do href encontrado no HTML editado.
 *
 * - href igual ao que o link atual já gera -> mantém o link como está
 *   (evita degradar "utm-global" para "custom" sem o usuário ter mexido)
 * - href null (sem <a>) ou "#" -> mode "none"
 * - qualquer outro valor -> mode "custom", href = esse valor
 */
export function inferLinkFromHref(href, previousLink, projectSettings) {
  if (previousLink && href !== null && href === buildLink(previousLink, projectSettings ?? {})) {
    return previousLink;
  }

  if (href === null || href === "#") {
    return {
      mode: "none",
      path: previousLink?.path || "",
      href: "",
      utmContent: previousLink?.utmContent || "",
    };
  }

  return {
    mode: "custom",
    path: previousLink?.path || "",
    href,
    utmContent: previousLink?.utmContent || "",
  };
}
