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
 * que aparece (mesma ordem de bloco/imagem que o htmlGenerator usou para
 * gerar aquele HTML). Se a contagem de <img> não bater com a quantidade de
 * imagens nos blocks atuais, a estrutura foi alterada demais (uma <td>
 * apagada, uma tabela nova adicionada) — nesse caso o parser desiste e
 * devolve um erro, em vez de arriscar um mapeamento errado.
 *
 * O que É sincronizado a partir do HTML editado: src, alt, href (interpretado
 * de volta para link.mode/href quando possível) da <img>/<a> de cada posição.
 * O que NÃO é sincronizado: nada estrutural (não cria/remove blocos ou
 * imagens, não lê width — isso continua vindo do cálculo em rounding.js).
 */

/**
 * @param {string} html - o HTML editado manualmente pelo usuário
 * @param {object} project - o project atual, usado como referência de quantas
 *   imagens/blocks existem e em que ordem, para casar cada <img> encontrada
 * @returns {{ ok: true, blocks: object[] } | { ok: false, error: string }}
 */
export function parseHtmlToBlocks(html, project) {
  let doc;
  try {
    const parser = new DOMParser();
    doc = parser.parseFromString(html, "text/html");
  } catch {
    return { ok: false, error: "HTML inválido — não foi possível interpretar." };
  }

  const imgElements = Array.from(doc.querySelectorAll("img"));

  // Lista plana de todas as imagens dos blocks atuais, na mesma ordem em que
  // o htmlGenerator as percorre (bloco por bloco, imagem por imagem).
  const flatImages = [];
  project.blocks.forEach((block) => {
    block.images.forEach((image) => {
      flatImages.push({ blockId: block.id, image });
    });
  });

  if (imgElements.length !== flatImages.length) {
    return {
      ok: false,
      error: `Estrutura alterada: o HTML tem ${imgElements.length} imagem(ns), mas o projeto tem ${flatImages.length}. Edite só os valores existentes (src, alt, link), sem adicionar ou remover elementos.`,
    };
  }

  // Casa cada <img> com a imagem correspondente pela posição, e monta um mapa
  // imageId -> valores atualizados, sem mexer na ordem/estrutura dos blocks.
  const updatesByImageId = new Map();

  imgElements.forEach((imgEl, index) => {
    const { image } = flatImages[index];

    const src = imgEl.getAttribute("src") || "";
    const alt = imgEl.getAttribute("alt") || "";

    const anchorEl = imgEl.closest("a");
    const href = anchorEl ? anchorEl.getAttribute("href") || "" : null;

    updatesByImageId.set(image.id, {
      ...image,
      url: src,
      alt,
      link: inferLinkFromHref(href, image.link),
    });
  });

  const updatedBlocks = project.blocks.map((block) => ({
    ...block,
    images: block.images.map((image) => updatesByImageId.get(image.id) || image),
  }));

  return { ok: true, blocks: updatedBlocks };
}

/**
 * Tenta inferir o novo link.mode/href a partir do href encontrado no HTML
 * editado, preservando path/utmContent existentes quando possível.
 *
 * - href null (sem <a> ao redor da <img>) -> mode "none"
 * - href "#" -> mode "none"
 * - qualquer outro valor -> mode "custom", href = esse valor
 *
 * Isso é uma simplificação deliberada: se o usuário editar manualmente o href
 * de um link que era "utm-global", ele vira "custom" — não há como o parser
 * saber se aquele href ainda corresponde ao baseUrl+path+utm ou foi trocado
 * por outra coisa, então o modo mais seguro é assumir "custom" (URL explícita)
 * em vez de tentar decompor de volta em path/utmContent.
 */
function inferLinkFromHref(href, previousLink) {
  if (href === null || href === "#") {
    return { mode: "none", path: "", href: "", utmContent: "" };
  }

  // Se o href não mudou em relação ao que já estava calculado antes (mesmo
  // modo utm-global), mantém o link como estava — evita degradar para
  // "custom" só porque o href final é idêntico ao gerado.
  return {
    mode: "custom",
    path: previousLink?.path || "",
    href,
    utmContent: previousLink?.utmContent || "",
  };
}