/**
 * utmBuilder.js
 *
 * Monta o href de cada imagem a partir do link configurado.
 *
 * - "none"       -> "#"
 * - "custom"     -> o href digitado, sem mexer
 * - "utm-global" -> URL + parâmetros UTM do projeto + utm_content da imagem.
 *   A URL é baseUrl + path; se o path já for uma URL completa (http/https),
 *   ela é usada no lugar da baseUrl (útil para links de reserva, LPs etc.).
 *   UTMs que já estiverem na URL são substituídas, nunca duplicadas.
 *
 * Variáveis do SFMC (%%Emailname_%%, %%=v(@x)=%%) são mantidas como estão:
 * codificá-las (%25%25...) impediria o SFMC de substituí-las no envio.
 */

const SFMC_TOKEN = /(%%=[\s\S]*?=%%|%%[A-Za-z0-9_]+%%)/;

/** Codifica um valor de parâmetro preservando variáveis do SFMC. */
export function encodeParamValue(value) {
  return String(value)
    .split(SFMC_TOKEN)
    .map((part, index) => (index % 2 === 1 ? part : encodeURIComponent(part)))
    .join("");
}

/** Acrescenta parâmetros a uma URL que pode já ter query string e/ou #fragmento. */
export function appendParams(url, params) {
  const query = params
    .filter(([, value]) => value)
    .map(([key, value]) => `${key}=${encodeParamValue(value)}`)
    .join("&");
  if (!query) return url;

  const hashIndex = url.indexOf("#");
  const base = hashIndex === -1 ? url : url.slice(0, hashIndex);
  const hash = hashIndex === -1 ? "" : url.slice(hashIndex);
  const separator = base.includes("?") ? (/[?&]$/.test(base) ? "" : "&") : "?";
  return `${base}${separator}${query}${hash}`;
}

/** Remove parâmetros (ex.: UTMs antigas de um link copiado) da query string. */
export function removeParams(url, keys) {
  const hashIndex = url.indexOf("#");
  const base = hashIndex === -1 ? url : url.slice(0, hashIndex);
  const hash = hashIndex === -1 ? "" : url.slice(hashIndex);
  const queryIndex = base.indexOf("?");
  if (queryIndex === -1) return url;

  const kept = base
    .slice(queryIndex + 1)
    .split("&")
    .filter((pair) => pair && !keys.includes(pair.split("=")[0].toLowerCase()));
  return `${base.slice(0, queryIndex)}${kept.length ? `?${kept.join("&")}` : ""}${hash}`;
}

const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content"];

export function buildLink(link, projectSettings) {
  if (!link || link.mode === "none") {
    return "#";
  }

  if (link.mode === "custom") {
    return link.href || "#";
  }

  // mode === "utm-global"
  const { baseUrl, utm } = projectSettings;
  const path = (link.path || "").trim();
  const url = /^https?:\/\//i.test(path) ? path : `${baseUrl || ""}${path}`;

  return appendParams(removeParams(url, UTM_KEYS), [
    ["utm_source", utm?.source],
    ["utm_medium", utm?.medium],
    ["utm_campaign", utm?.campaign],
    ["utm_content", link.utmContent],
  ]);
}
