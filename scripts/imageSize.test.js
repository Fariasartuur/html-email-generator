import { describe, expect, it } from "vitest";
import { imageSizeFromBuffer } from "./imageSize.mjs";

function png(width, height) {
  const b = new Uint8Array(33);
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  const v = new DataView(b.buffer);
  v.setUint32(16, width);
  v.setUint32(20, height);
  return b;
}

function gif(width, height) {
  const b = new Uint8Array(13);
  b.set([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);
  const v = new DataView(b.buffer);
  v.setUint16(6, width, true);
  v.setUint16(8, height, true);
  return b;
}

function jpeg(width, height) {
  // SOI, APP0 (tamanho 16), SOF0
  const b = new Uint8Array(2 + 18 + 19);
  b.set([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10], 0);
  const sof = 2 + 18;
  b.set([0xff, 0xc0, 0x00, 0x11, 0x08], sof);
  const v = new DataView(b.buffer);
  v.setUint16(sof + 5, height);
  v.setUint16(sof + 7, width);
  return b;
}

describe("imageSizeFromBuffer", () => {
  it("lê PNG, GIF e JPEG", () => {
    expect(imageSizeFromBuffer(png(1200, 300))).toMatchObject({ width: 1200, height: 300, type: "png" });
    expect(imageSizeFromBuffer(gif(400, 120))).toMatchObject({ width: 400, height: 120, type: "gif" });
    expect(imageSizeFromBuffer(jpeg(640, 480))).toMatchObject({ width: 640, height: 480, type: "jpeg" });
  });

  it("recusa formato desconhecido", () => {
    expect(() => imageSizeFromBuffer(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]))).toThrow(/não reconhecido/);
  });
});
