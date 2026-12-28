import { EVENT_FILE_MAX_BYTES, eventFileKind } from "./event-file";

export const AGENT_UPLOAD_MINUTES = 15;
/** Original photos may be larger than the resized JPEG that is stored. */
export const AGENT_PHOTO_INPUT_MAX_BYTES = 16 * 1024 * 1024;
/** Base64 sent inside an MCP call must fit in the MCP request body. */
export const AGENT_INLINE_BASE64_MAX = 480 * 1024;

export type AgentUploadKind = "pdf" | "photo";

export function agentUploadMaxBytes(kind: AgentUploadKind): number {
  return kind === "pdf" ? EVENT_FILE_MAX_BYTES : AGENT_PHOTO_INPUT_MAX_BYTES;
}

/** A safe PDF display name, or null. */
export function agentPdfName(filename: string): string | null {
  const kind = eventFileKind(filename);
  return kind?.contentType === "application/pdf" ? kind.name : null;
}

/** PDF files start with a %PDF- header, possibly after a few leading bytes. */
export function isPdf(bytes: Uint8Array): boolean {
  const header = [0x25, 0x50, 0x44, 0x46, 0x2d];
  const end = Math.min(bytes.length - header.length, 1024);
  for (let i = 0; i <= end; i += 1) {
    if (header.every((byte, j) => bytes[i + j] === byte)) return true;
  }
  return false;
}

/** Detect the photo formats the server accepts from their first bytes. */
export function agentPhotoFormat(bytes: Uint8Array): "jpeg" | "png" | "webp" | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "jpeg";
  }
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length >= 8 && png.every((byte, i) => bytes[i] === byte)) return "png";
  if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.subarray(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.subarray(8, 12)) === "WEBP"
  ) {
    return "webp";
  }
  return null;
}

/** Decode standard base64. Returns null for empty or malformed input. */
export function decodeAgentBase64(value: string): Uint8Array<ArrayBuffer> | null {
  const text = value.replace(/\s+/g, "");
  if (!text || text.length % 4 === 1 || !/^[A-Za-z0-9+/]+={0,2}$/.test(text)) return null;
  if (text.includes("=") && text.length % 4 !== 0) return null;
  try {
    const binary = atob(text);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
    return out.length > 0 ? out : null;
  } catch {
    return null;
  }
}

/** Quote a value for a POSIX shell. */
export function shellQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}
