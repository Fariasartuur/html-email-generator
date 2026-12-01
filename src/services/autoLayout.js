/**
 * autoLayout.js
 *
 * Monta blocos automaticamente a partir de uma lista de imagens já fatiadas
 * (URLs coladas em lote). A ideia é que o usuário só confira o resultado.
 *
 * Regras:
 * - Várias URLs na MESMA linha do texto colado = grupo explícito (sem heurística).
 * - Senão, a "largura da arte" é a maior largura entre as imagens:
 *   - imagem com a largura da arte -> bloco single
 *   - imagens seguidas mais estreitas, com a mesma altura, cuja soma fecha a
 *     largura da arte -> bloco group
 *   - imagem estreita que não fecha grupo com as vizinhas -> single, com aviso
 */

const SIZE_TOLERANCE = 2; // px de folga para cortes imprecisos

/**
 * Quebra o texto colado em linhas, e cada linha em URLs.
 * Aceita separação por espaço, tab, vírgula ou ponto e vírgula na mesma linha.
 *
 * @param {string} text
 * @returns {string[][]} uma lista de linhas, cada uma com 1+ URLs
 */
export function parseUrlList(text) {
  return (text || "")
    .split(/\r?\n/)
    .map((line) => line.split(/[\s,;]+/).map((part) => part.trim()).filter(Boolean))
    .filter((urls) => urls.length > 0);
}

/**
 * Nome do arquivo sem extensão, em formato seguro para utm_content.
 * Ex.: ".../lib/fe3/m/1/banner_Produto-1.png?x=1" -> "banner_produto-1"
 */
export function filenameSlug(url) {
  if (!url) return "";
  let path = url;
  try {
    path = new URL(url).pathname;
  } catch {
    path = url.split(/[?#]/)[0];
  }
  const file = decodeURIComponent(path.split("/").filter(Boolean).pop() || "");
  return file
    .replace(/\.[a-z0-9]+$/i, "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

/**
 * @param {"filename"|"position"|"none"} pattern
 * @param {{ url: string, blockNumber: number, imageNumber: number, imagesInBlock: number }} ctx
 *   blockNumber/imageNumber começam em 1; blockNumber conta só blocos de imagem
 */
export function buildUtmContent(pattern, { url, blockNumber, imageNumber, imagesInBlock }) {
  if (pattern === "filename") {
    return filenameSlug(url);
  }
  if (pattern === "position") {
    return imagesInBlock > 1 ? `bloco${blockNumber}_${imageNumber}` : `bloco${blockNumber}`;
  }
  return "";
}

function sameHeight(a, b) {
  return Math.abs((a.height || 0) - (b.height || 0)) <= SIZE_TOLERANCE;
}

/**
 * @param {{ url: string, width: number, height: number, line: number, error?: string }[]} items
 *   imagens na ordem colada; `line` é o índice da linha de onde vieram
 * @returns {{ artWidth: number, groups: { type: "single"|"group", items: object[], warning?: string }[] }}
 */
export function proposeLayout(items) {
  const artWidth = Math.max(0, ...items.map((item) => item.width || 0));
  const groups = [];

  // Itens que vieram da mesma linha (grupo explícito) ficam juntos.
  const lineCounts = new Map();
  items.forEach((item) => lineCounts.set(item.line, (lineCounts.get(item.line) || 0) + 1));

  let i = 0;
  while (i < items.length) {
    const item = items[i];

    if (lineCounts.get(item.line) > 1) {
      const lineItems = items.filter((other) => other.line === item.line);
      groups.push({ type: "group", items: lineItems, explicit: true });
      i += lineItems.length;
      continue;
    }

    if (item.error || !item.width) {
      groups.push({ type: "single", items: [item], warning: item.error || "Dimensões não lidas." });
      i += 1;
      continue;
    }

    if (item.width >= artWidth - SIZE_TOLERANCE) {
      groups.push({ type: "single", items: [item] });
      i += 1;
      continue;
    }

    // Tenta fechar um grupo com as próximas imagens estreitas de mesma altura.
    const run = [item];
    let runWidth = item.width;
    let j = i + 1;
    while (
      runWidth < artWidth - SIZE_TOLERANCE &&
      j < items.length &&
      lineCounts.get(items[j].line) === 1 &&
      !items[j].error &&
      items[j].width &&
      items[j].width < artWidth - SIZE_TOLERANCE &&
      sameHeight(items[j], item)
    ) {
      run.push(items[j]);
      runWidth += items[j].width;
      j += 1;
    }

    if (run.length > 1) {
      const closes = Math.abs(runWidth - artWidth) <= SIZE_TOLERANCE;
      groups.push({
        type: "group",
        items: run,
        warning: closes ? undefined : `As imagens somam ${runWidth}px, mas a arte tem ${artWidth}px.`,
      });
      i = j;
    } else {
      groups.push({
        type: "single",
        items: [item],
        warning: `Imagem mais estreita (${item.width}px) que a arte (${artWidth}px) e sem vizinhas para formar grupo.`,
      });
      i += 1;
    }
  }

  return { artWidth, groups };
}

/**
 * Transforma a proposta em blocos do projeto.
 *
 * @param {ReturnType<typeof proposeLayout>["groups"]} groups
 * @param {{ defaultWidth: number, linkMode: string, utmContentPattern: string, firstBlockNumber?: number }} options
 */
export function layoutToBlocks(groups, { defaultWidth, linkMode, utmContentPattern, firstBlockNumber = 1 }) {
  return groups.map((group, groupIndex) => {
    const blockNumber = firstBlockNumber + groupIndex;
    return {
      id: crypto.randomUUID(),
      type: group.type,
      // null = calcular automaticamente (soma das larguras originais)
      sourceWidth: null,
      targetWidth: defaultWidth,
      images: group.items.map((item, imageIndex) => ({
        id: crypto.randomUUID(),
        url: item.url,
        originalWidth: item.width || 0,
        originalHeight: item.height || 0,
        alt: "",
        link: {
          mode: linkMode,
          path: "",
          href: "",
          utmContent:
            linkMode === "utm-global"
              ? buildUtmContent(utmContentPattern, {
                  url: item.url,
                  blockNumber,
                  imageNumber: imageIndex + 1,
                  imagesInBlock: group.items.length,
                })
              : "",
        },
      })),
    };
  });
}

/**
 * Preenche utm_content vazio de todas as imagens com o padrão escolhido.
 * Não mexe em valores já preenchidos.
 */
export function fillEmptyUtmContent(blocks, pattern) {
  let blockNumber = 0;
  return blocks.map((block) => {
    if (!block.images) return block;
    blockNumber += 1;
    const current = blockNumber;
    const rendered = block.type === "single" ? block.images.slice(0, 1) : block.images;
    return {
      ...block,
      images: block.images.map((image, imageIndex) =>
        image.link?.utmContent
          ? image
          : {
              ...image,
              link: {
                ...image.link,
                utmContent: buildUtmContent(pattern, {
                  url: image.url,
                  blockNumber: current,
                  imageNumber: imageIndex + 1,
                  imagesInBlock: rendered.length,
                }),
              },
            }
      ),
    };
  });
}
