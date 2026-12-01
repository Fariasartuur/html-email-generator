/**
 * Lê largura/altura de PNG, JPEG, GIF e WebP a partir dos primeiros bytes,
 * sem dependências. Usado pelo CLI (no Node não existe <img>).
 */
import { readFile } from "node:fs/promises";

export function imageSizeFromBuffer(buf) {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);

  // PNG: assinatura + IHDR
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    return { width: view.getUint32(16), height: view.getUint32(20), type: "png" };
  }

  // GIF
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) {
    return { width: view.getUint16(6, true), height: view.getUint16(8, true), type: "gif" };
  }

  // WebP (RIFF....WEBP)
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45) {
    const chunk = String.fromCharCode(b[12], b[13], b[14], b[15]);
    if (chunk === "VP8X") {
      return { width: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), height: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)), type: "webp" };
    }
    if (chunk === "VP8 ") {
      return { width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff, type: "webp" };
    }
    if (chunk === "VP8L") {
      const bits = view.getUint32(21, true);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1, type: "webp" };
    }
  }

  // JPEG: procura o marcador SOFn
  if (b[0] === 0xff && b[1] === 0xd8) {
    let offset = 2;
    while (offset + 9 < b.length) {
      if (b[offset] !== 0xff) {
        offset += 1;
        continue;
      }
      const marker = b[offset + 1];
      const length = view.getUint16(offset + 2);
      const isSof = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
      if (isSof) {
        return { height: view.getUint16(offset + 5), width: view.getUint16(offset + 7), type: "jpeg" };
      }
      offset += 2 + length;
    }
  }

  throw new Error("Formato de imagem não reconhecido (use PNG, JPEG, GIF ou WebP).");
}

/** URL http(s) ou caminho local. */
export async function getImageSize(source) {
  if (/^https?:\/\//i.test(source)) {
    const response = await fetch(source);
    if (!response.ok) throw new Error(`HTTP ${response.status} ao baixar a imagem.`);
    return imageSizeFromBuffer(new Uint8Array(await response.arrayBuffer()));
  }
  return imageSizeFromBuffer(await readFile(source));
}
