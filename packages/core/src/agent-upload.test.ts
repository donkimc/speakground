import { describe, expect, it } from "vitest";

import {
  agentPdfName,
  agentPhotoFormat,
  decodeAgentBase64,
  isPdf,
  shellQuote,
} from "./agent-upload";

describe("agent uploads", () => {
  it("accepts only PDF names and content for PDFs", () => {
    expect(agentPdfName("../Handout.PDF")).toBe("Handout.PDF");
    expect(agentPdfName("notes.txt")).toBeNull();
    expect(agentPdfName("pdf")).toBeNull();
    expect(isPdf(new TextEncoder().encode("%PDF-1.7"))).toBe(true);
    expect(isPdf(new TextEncoder().encode("<html>"))).toBe(false);
    expect(isPdf(new Uint8Array())).toBe(false);
  });

  it("detects supported photo formats", () => {
    expect(agentPhotoFormat(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("jpeg");
    expect(agentPhotoFormat(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(
      "png",
    );
    expect(agentPhotoFormat(new TextEncoder().encode("RIFF0000WEBP"))).toBe("webp");
    expect(agentPhotoFormat(new TextEncoder().encode("<svg></svg>"))).toBeNull();
  });

  it("decodes base64 and rejects malformed input", () => {
    expect(new TextDecoder().decode(decodeAgentBase64("aGVsbG8=") ?? undefined)).toBe("hello");
    expect(new TextDecoder().decode(decodeAgentBase64("aGVs\nbG8") ?? undefined)).toBe("hello");
    expect(decodeAgentBase64("")).toBeNull();
    expect(decodeAgentBase64("a")).toBeNull();
    expect(decodeAgentBase64("aGVsbG8=extra")).toBeNull();
    expect(decodeAgentBase64("data:application/pdf;base64,AAAA")).toBeNull();
  });

  it("quotes shell values", () => {
    expect(shellQuote("it's")).toBe(`'it'\\''s'`);
  });
});
