/**
 * imageUtils.js
 *
 * Lê as dimensões reais de uma imagem a partir da URL, usando <img> +
 * naturalWidth/naturalHeight. Isso funciona mesmo com URLs cross-origin sem
 * CORS liberado (testado e confirmado com URLs do Salesforce) — CORS só
 * bloqueia leitura de bytes (fetch/canvas), não as dimensões de uma imagem
 * já carregada no DOM.
 */

/**
 * @param {string} url
 * @returns {Promise<{ width: number, height: number }>}
 */
export function getImageDimensions(url) {
  return new Promise((resolve, reject) => {
    if (!url) {
      reject(new Error("URL vazia."));
      return;
    }

    const img = new Image();

    const timeout = setTimeout(() => {
      reject(new Error("Tempo esgotado ao tentar carregar a imagem."));
    }, 10000);

    img.onload = () => {
      clearTimeout(timeout);
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };

    img.onerror = () => {
      clearTimeout(timeout);
      reject(new Error("Não foi possível carregar a imagem dessa URL."));
    };

    img.src = url;
  });
}