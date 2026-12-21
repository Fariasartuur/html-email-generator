/**
 * clientProfile.js
 *
 * Perfil de cliente: configurações padrão (largura, base URL, UTM...) e as
 * seções fixas do email (header e footer). O formato em disco é uma pasta,
 * que pode ser compactada em .zip:
 *
 *   comgas/
 *     client.json    -> metadados e configurações
 *     header.html    -> opcional (quando header.type = "html")
 *     footer.html    -> opcional (quando footer.type = "html")
 *
 * Também aceita um .json único, com o HTML embutido em header.html/footer.html.
 *
 * Header/footer podem ser:
 *   { "type": "none" }
 *   { "type": "html", "file": "header.html" }        (em disco)
 *   { "type": "html", "html": "<table>...</table>" }  (embutido)
 *   { "type": "contentBlock", "key": "chave-no-sfmc" } -> %%=ContentBlockByKey("...")=%%
 *
 * Layout (opcional): a "casca" do documento em volta do email — doctype,
 * <body> com fundo, pré-header oculto, blocos fora da tabela principal etc.
 *   { "file": "layout.html" } ou { "html": "..." }
 * O HTML precisa ter o marcador {{EMAIL}} exatamente uma vez: é onde entram
 * os blocos AMPscript e a tabela principal (header + blocos + footer).
 *
 * Este módulo não usa DOM: roda no navegador e no Node (CLI).
 */

import JSZip from "jszip";

export const PROFILE_SCHEMA_VERSION = 1;
const SECTION_TYPES = new Set(["none", "html", "contentBlock"]);
const UTM_CONTENT_PATTERNS = new Set(["filename", "position", "none"]);
export const LAYOUT_MARKER = "{{EMAIL}}";

export function slugify(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * @param {unknown} raw - seção vinda do client.json
 * @param {(name: string) => string | undefined} readFile - lê um arquivo da pasta do perfil
 * @param {string} label - "header" ou "footer", para mensagens de erro
 */
function normalizeSection(raw, readFile, label) {
  if (!raw || raw.type === "none" || raw.type === undefined) {
    return { type: "none" };
  }
  if (!SECTION_TYPES.has(raw.type)) {
    throw new Error(`${label}: tipo "${raw.type}" inválido (use "none", "html" ou "contentBlock").`);
  }
  if (raw.type === "contentBlock") {
    const key = String(raw.key || "").trim();
    if (!key) throw new Error(`${label}: faltou a "key" do bloco do SFMC.`);
    if (/["\\]/.test(key)) throw new Error(`${label}: a key não pode conter aspas ou barra invertida.`);
    return { type: "contentBlock", key };
  }

  // html
  if (typeof raw.html === "string") {
    return { type: "html", html: raw.html };
  }
  const file = raw.file || `${label}.html`;
  const html = readFile(file);
  if (html === undefined) {
    throw new Error(`${label}: o arquivo "${file}" não foi encontrado na pasta do perfil.`);
  }
  return { type: "html", html };
}

/** Layout do documento: null (sem layout) ou { html } com um único {{EMAIL}}. */
function normalizeLayout(raw, readFile) {
  if (!raw) return null;
  let html;
  if (typeof raw.html === "string") {
    html = raw.html;
  } else {
    const file = raw.file || "layout.html";
    html = readFile(file);
    if (html === undefined) {
      throw new Error(`layout: o arquivo "${file}" não foi encontrado na pasta do perfil.`);
    }
  }
  const count = html.split(LAYOUT_MARKER).length - 1;
  if (count !== 1) {
    throw new Error(
      `layout: o HTML precisa ter o marcador ${LAYOUT_MARKER} exatamente uma vez (encontrei ${count}).`
    );
  }
  return { html };
}

/** Partes do layout antes e depois do marcador ({{EMAIL}}). */
export function splitLayout(layout) {
  if (!layout?.html) return null;
  const index = layout.html.indexOf(LAYOUT_MARKER);
  return [layout.html.slice(0, index), layout.html.slice(index + LAYOUT_MARKER.length)];
}

/**
 * Normaliza um perfil (do client.json ou do armazenamento do app).
 *
 * @param {unknown} raw
 * @param {(name: string) => string | undefined} [readFile]
 * @returns {object} perfil em memória, com HTML de header/footer embutido
 * @throws {Error} com mensagem clara se o perfil for inválido
 */
export function normalizeProfile(raw, readFile = () => undefined) {
  if (!raw || typeof raw !== "object") {
    throw new Error("Perfil inválido: o conteúdo não é um objeto JSON.");
  }
  const name = String(raw.name || "").trim();
  if (!name) {
    throw new Error('Perfil inválido: faltou o campo "name".');
  }

  const settings = raw.settings ?? {};
  const utm = settings.utm ?? {};
  const width = Number(settings.defaultWidth);

  return {
    schemaVersion: PROFILE_SCHEMA_VERSION,
    id: slugify(raw.id || name),
    name,
    settings: {
      defaultWidth: Number.isFinite(width) && width > 0 ? Math.round(width) : 600,
      baseUrl: String(settings.baseUrl || ""),
      utmContentPattern: UTM_CONTENT_PATTERNS.has(settings.utmContentPattern)
        ? settings.utmContentPattern
        : "filename",
      utm: {
        source: String(utm.source ?? "salesforce"),
        medium: String(utm.medium ?? "email"),
        // campanha padrão opcional, ex.: "%%Emailname_%%" (variável do SFMC)
        ...(utm.campaign ? { campaign: String(utm.campaign) } : {}),
      },
    },
    header: normalizeSection(raw.header, readFile, "header"),
    footer: normalizeSection(raw.footer, readFile, "footer"),
    layout: normalizeLayout(raw.layout, readFile),
    sfmc: {
      contentBuilderFolder: String(raw.sfmc?.contentBuilderFolder || ""),
    },
    notes: String(raw.notes || ""),
  };
}

/**
 * Configurações do projeto a partir do perfil. O utm_campaign já preenchido
 * no projeto é mantido; se estiver vazio, usa a campanha padrão do perfil.
 */
export function settingsFromProfile(profile, currentSettings = {}) {
  return {
    ...currentSettings,
    defaultWidth: profile.settings.defaultWidth,
    baseUrl: profile.settings.baseUrl,
    utmContentPattern: profile.settings.utmContentPattern,
    utm: {
      ...profile.settings.utm,
      campaign: currentSettings.utm?.campaign || profile.settings.utm.campaign || "",
    },
  };
}

/**
 * Cópia do perfil guardada dentro do projeto, para o JSON do projeto ficar
 * completo mesmo para quem não tem o perfil importado.
 */
export function profileSnapshot(profile) {
  return structuredClone({
    id: profile.id,
    name: profile.name,
    header: profile.header,
    footer: profile.footer,
    layout: profile.layout ?? null,
    sfmc: profile.sfmc,
  });
}

/** Normaliza o snapshot guardado no projeto (ou null). */
export function normalizeProfileSnapshot(raw) {
  if (!raw || typeof raw !== "object") return null;
  try {
    const full = normalizeProfile({ name: raw.name || raw.id || "Perfil", ...raw });
    return profileSnapshot(full);
  } catch {
    return null;
  }
}

// --- arquivos -------------------------------------------------------------

/**
 * Lê um perfil a partir dos arquivos da pasta (nome -> conteúdo texto).
 * Aceita a pasta inteira dentro de uma subpasta (ex.: zip com "comgas/client.json").
 *
 * @param {Record<string, string>} files
 */
export function profileFromFiles(files) {
  const names = Object.keys(files);
  const clientPath = names
    .filter((name) => /(^|\/)client\.json$/i.test(name))
    .sort((a, b) => a.split("/").length - b.split("/").length)[0];

  if (!clientPath) {
    throw new Error("Não encontrei o client.json na pasta do perfil.");
  }

  const base = clientPath.slice(0, clientPath.length - "client.json".length);
  let raw;
  try {
    raw = JSON.parse(files[clientPath]);
  } catch {
    throw new Error("O client.json não é um JSON válido.");
  }

  return normalizeProfile(raw, (name) => files[`${base}${name}`]);
}

/**
 * Arquivos da pasta do perfil (para exportar). Header/footer em HTML viram
 * arquivos separados, mais fáceis de editar.
 *
 * @returns {Record<string, string>}
 */
export function profileToFiles(profile) {
  const files = {};
  const sectionOut = (section, label) => {
    if (section.type === "html") {
      files[`${label}.html`] = section.html;
      return { type: "html", file: `${label}.html` };
    }
    return section.type === "contentBlock" ? { type: "contentBlock", key: section.key } : { type: "none" };
  };

  const client = {
    schemaVersion: PROFILE_SCHEMA_VERSION,
    id: profile.id,
    name: profile.name,
    settings: profile.settings,
    header: sectionOut(profile.header, "header"),
    footer: sectionOut(profile.footer, "footer"),
    ...(profile.layout?.html ? { layout: { file: "layout.html" } } : {}),
    sfmc: profile.sfmc,
    notes: profile.notes,
  };

  if (profile.layout?.html) files["layout.html"] = profile.layout.html;

  return { "client.json": `${JSON.stringify(client, null, 2)}\n`, ...files };
}

/** Gera o .zip de um perfil (pasta com o id do perfil dentro). */
export async function profileToZip(profile, type = "blob") {
  const zip = new JSZip();
  const folder = zip.folder(profile.id);
  Object.entries(profileToFiles(profile)).forEach(([name, content]) => folder.file(name, content));
  return zip.generateAsync({ type });
}

/**
 * Importa um perfil de um .zip (pasta compactada) ou de um .json único.
 *
 * @param {string} fileName
 * @param {ArrayBuffer | Uint8Array | string} data
 */
export async function importProfile(fileName, data) {
  if (/\.zip$/i.test(fileName)) {
    const zip = await JSZip.loadAsync(data);
    const files = {};
    await Promise.all(
      Object.values(zip.files)
        .filter((entry) => !entry.dir && !entry.name.startsWith("__MACOSX/"))
        .map(async (entry) => {
          files[entry.name] = await entry.async("string");
        })
    );
    return profileFromFiles(files);
  }

  const text = typeof data === "string" ? data : new TextDecoder().decode(data);
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("O arquivo não é um JSON válido.");
  }
  // .json único: header/footer precisam vir com o HTML embutido
  return normalizeProfile(raw, (name) => {
    throw new Error(`O perfil aponta para o arquivo "${name}", mas foi importado um .json sozinho. Importe a pasta em .zip ou embuta o HTML no campo "html".`);
  });
}

// --- seções no HTML -------------------------------------------------------

/**
 * HTML de uma seção para o email final.
 * @param {object} section
 */
export function renderSection(section) {
  if (!section || section.type === "none") return "";
  if (section.type === "contentBlock") return `%%=ContentBlockByKey("${section.key}")=%%`;
  return section.html || "";
}

/**
 * Versão para o preview: blocos do SFMC não existem fora dele, então
 * aparecem como uma faixa indicativa.
 */
export function renderSectionPreview(section, label, width) {
  if (section?.type !== "contentBlock") return renderSection(section);
  const safeKey = section.key.replace(/[<>&]/g, "");
  return [
    `<table cellpadding="0" cellspacing="0" width="${width}" align="center">`,
    `    <tr>`,
    `        <td style="padding: 18px; background: #f3f3f3; border: 1px dashed #9a9a9a; font: 12px/1.4 sans-serif; color: #555; text-align: center;">`,
    `            ${label} — bloco do SFMC <strong>${safeKey}</strong><br />(o conteúdo real só aparece no SFMC)`,
    `        </td>`,
    `    </tr>`,
    `</table>`,
  ].join("\n");
}

const CONTENT_BLOCK_CALL = /%%=\s*ContentBlockBy(Key|Name|ID)\(\s*["']([^"']+)["']\s*\)\s*=%%/gi;

/**
 * Para o preview: troca chamadas ContentBlockByKey/Name/ID que aparecem no
 * meio de qualquer HTML (layout, header/footer em HTML, blocos livres) por
 * uma faixa indicativa — o conteúdo real só existe dentro do SFMC.
 */
export function replaceContentBlocksForPreview(html, width) {
  return String(html).replace(CONTENT_BLOCK_CALL, (_, kind, key) => {
    const safeKey = key.replace(/[<>&"]/g, "");
    return [
      `<table cellpadding="0" cellspacing="0" width="${width}" align="center">`,
      `    <tr>`,
      `        <td style="padding: 18px; background: #f3f3f3; border: 1px dashed #9a9a9a; font: 12px/1.4 sans-serif; color: #555; text-align: center;">`,
      `            Bloco do SFMC <strong>${safeKey}</strong> (ContentBlockBy${kind})<br />(o conteúdo real só aparece no SFMC)`,
      `        </td>`,
      `    </tr>`,
      `</table>`,
    ].join("\n");
  });
}
