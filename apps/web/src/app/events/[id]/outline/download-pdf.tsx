"use client";

import { Button, KoreanHint } from "@fluentloop/ui";
import { useState } from "react";

function fileName(title: string): string {
  const safe = title
    .trim()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
  return `${safe || "outline"}.pdf`;
}

/** Saves the visible outline as a PDF file. */
export function DownloadPdf({ title }: { title: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function download() {
    const node = document.getElementById("topic-outline");
    if (!node) {
      setError("Could not download the PDF.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import("html2canvas"),
        import("jspdf"),
      ]);
      const canvas = await html2canvas(node, {
        backgroundColor: "#ffffff",
        scale: 2,
        useCORS: true,
      });
      const pdf = new jsPDF({ unit: "mm", format: "a4" });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 10;
      const imageWidth = pageWidth - margin * 2;
      const imageHeight = (canvas.height * imageWidth) / canvas.width;
      const image = canvas.toDataURL("image/jpeg", 0.92);
      let remaining = imageHeight;
      let offset = margin;
      pdf.addImage(image, "JPEG", margin, offset, imageWidth, imageHeight);
      remaining -= pageHeight - margin;
      while (remaining > 0) {
        offset -= pageHeight;
        pdf.addPage();
        pdf.addImage(image, "JPEG", margin, offset, imageWidth, imageHeight);
        remaining -= pageHeight;
      }
      pdf.save(fileName(title));
    } catch {
      setError("Could not download the PDF.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="secondary"
        className="w-full"
        disabled={busy}
        onClick={() => void download()}
      >
        {busy ? "Preparing PDF…" : "Download PDF"}
      </Button>
      <KoreanHint>개요를 PDF 파일로 저장해요.</KoreanHint>
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
