/**
 * project.js
 *
 * Formato do projeto e normalização de projetos vindos de fora (import de
 * JSON). Garante que um arquivo antigo ou incompleto não derrube o editor:
 * campos ausentes recebem o valor padrão, e um arquivo que nem parece um
 * projeto é rejeitado com uma mensagem clara.
 */

import { normalizeProfileSnapshot } from "./clientProfile.js";

export const DEFAULT_SETTINGS = {
  defaultWidth: 600,
  baseUrl: "",
  // padrão para preencher utm_content automaticamente: "filename" | "position" | "none"
  utmContentPattern: "filename",
  utm: {
    source: "salesforce",
    medium: "email",
    campaign: "",
  },
};

export function makeDefaultProject() {
  return {
    id: crypto.randomUUID(),
    name: "Novo projeto",
    settings: structuredClone(DEFAULT_SETTINGS),
    // cópia do perfil de cliente (header/footer fixos), ou null
    profile: null,
    blocks: [],
  };
}

const BLOCK_TYPES = new Set(["single", "group", "amp", "raw-html"]);
const LINK_MODES = new Set(["none", "custom", "utm-global"]);

function normalizeImage(raw) {
  const link = raw?.link ?? {};
  return {
    id: raw?.id || crypto.randomUUID(),
    url: raw?.url || "",
    originalWidth: Number(raw?.originalWidth) || 0,
    originalHeight: Number(raw?.originalHeight) || 0,
    alt: raw?.alt || "",
    // nome da fatia gerada pelo fatiador (ex.: "02_1"), usado para casar URLs
    ...(raw?.sliceName ? { sliceName: String(raw.sliceName) } : {}),
    link: {
      mode: LINK_MODES.has(link.mode) ? link.mode : "none",
      path: link.path || "",
      href: link.href || "",
      utmContent: link.utmContent || "",
    },
  };
}

function normalizeBlock(raw, defaultWidth) {
  const id = raw.id || crypto.randomUUID();

  if (raw.type === "amp" || raw.type === "raw-html") {
    return { id, type: raw.type, content: raw.content || "" };
  }

  return {
    id,
    type: raw.type,
    // null = automático (soma das larguras originais das imagens)
    sourceWidth: raw.sourceWidth == null || raw.sourceWidth === "" ? null : Number(raw.sourceWidth) || null,
    targetWidth: Number(raw.targetWidth) || defaultWidth,
    images: Array.isArray(raw.images) ? raw.images.map(normalizeImage) : [],
  };
}

/**
 * @param {unknown} raw - objeto lido de um JSON
 * @returns {object} projeto completo e válido
 * @throws {Error} se o objeto não tiver cara de projeto
 */
export function normalizeProject(raw) {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.blocks)) {
    throw new Error("Esse arquivo não parece um projeto do HTML Email Generator (faltou a lista de blocos).");
  }

  const settings = {
    ...DEFAULT_SETTINGS,
    ...(raw.settings ?? {}),
    utm: { ...DEFAULT_SETTINGS.utm, ...(raw.settings?.utm ?? {}) },
  };
  settings.defaultWidth = Number(settings.defaultWidth) || DEFAULT_SETTINGS.defaultWidth;

  return {
    id: raw.id || crypto.randomUUID(),
    name: raw.name || "Projeto importado",
    settings,
    profile: normalizeProfileSnapshot(raw.profile),
    blocks: raw.blocks
      .filter((block) => block && BLOCK_TYPES.has(block.type))
      .map((block) => normalizeBlock(block, settings.defaultWidth)),
  };
}
