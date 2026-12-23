/** Photo album rules. Browsers resize before upload; the server re-checks and strips metadata. */
export const PHOTO_MAX_EDGE = 1600;

/** Meetup photos, including past meetups, are for people who joined. */
export function canUploadEventPhoto(input: { going: boolean }): boolean {
  return input.going;
}
export const PHOTO_THUMB_EDGE = 400;
/** After resizing a 1600px JPEG is far smaller; this only stops abuse. */
export const PHOTO_MAX_BYTES = 4 * 1024 * 1024;
export const PHOTO_CAPTION_MAX = 200;

/** Size that fits inside a square of `maxEdge`, keeping the aspect ratio. Never upscales. */
export function fitWithin(
  width: number,
  height: number,
  maxEdge: number,
): { width: number; height: number } {
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/**
 * Copy of a baseline/progressive JPEG without metadata segments: EXIF and XMP
 * (APP1, which holds GPS location), other APPn blocks except JFIF (APP0), and
 * comments. Returns null if the bytes are not a well-formed JPEG.
 */
export function stripJpegMetadata(bytes: Uint8Array): Uint8Array<ArrayBuffer> | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  const kept: Uint8Array[] = [bytes.subarray(0, 2)];
  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) return null;
    const marker = bytes[offset + 1] ?? 0;
    if (marker === 0xff) {
      offset += 1; // Fill byte.
      continue;
    }
    if (marker === 0xda) {
      // Start of scan: compressed data runs to the end of the file.
      kept.push(bytes.subarray(offset));
      return concat(kept);
    }
    if (marker === 0xd9) return null; // End of image before any scan.
    const length = ((bytes[offset + 2] ?? 0) << 8) | (bytes[offset + 3] ?? 0);
    if (length < 2 || offset + 2 + length > bytes.length) return null;
    const isMetadata = (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;
    if (!isMetadata) kept.push(bytes.subarray(offset, offset + 2 + length));
    offset += 2 + length;
  }
  return null;
}

function concat(parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}
