import { describe, expect, it } from "vitest";

import { canUploadEventPhoto, fitWithin, stripJpegMetadata } from "./photos";

function segment(marker: number, payload: number[]): number[] {
  const length = payload.length + 2;
  return [0xff, marker, length >> 8, length & 0xff, ...payload];
}

const SOI = [0xff, 0xd8];
const JFIF = segment(0xe0, [0x4a, 0x46, 0x49, 0x46, 0x00]);
const EXIF = segment(0xe1, [0x45, 0x78, 0x69, 0x66, 0x00, 0x00, 1, 2, 3, 4]);
const COMMENT = segment(0xfe, [0x68, 0x69]);
const QUANT = segment(0xdb, [0, 1, 2]);
const SCAN = [0xff, 0xda, 0x00, 0x04, 9, 9, 0x12, 0x34, 0xff, 0xd9];

describe("stripJpegMetadata", () => {
  it("drops EXIF and comments and keeps image data", () => {
    const input = new Uint8Array([...SOI, ...JFIF, ...EXIF, ...COMMENT, ...QUANT, ...SCAN]);
    expect([...(stripJpegMetadata(input) ?? [])]).toEqual([...SOI, ...JFIF, ...QUANT, ...SCAN]);
  });

  it("rejects files that are not JPEGs or are cut short", () => {
    expect(stripJpegMetadata(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBeNull();
    expect(stripJpegMetadata(new Uint8Array([...SOI, 0xff, 0xe1, 0x00, 0x40, 1]))).toBeNull();
    expect(stripJpegMetadata(new Uint8Array([...SOI, ...JFIF]))).toBeNull();
  });
});

describe("canUploadEventPhoto", () => {
  it("opens only for someone going to that meetup", () => {
    expect(canUploadEventPhoto({ going: true })).toBe(true);
    expect(canUploadEventPhoto({ going: false })).toBe(false);
  });
});

describe("fitWithin", () => {
  it("scales the long edge down and never up", () => {
    expect(fitWithin(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(3000, 4000, 400)).toEqual({ width: 300, height: 400 });
    expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 });
  });
});
