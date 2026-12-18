"use client";

import { Button } from "@fluentloop/ui";
import { useEffect } from "react";

/** Opens the print dialog so the outline can be saved as a PDF. */
export function DownloadPdf({ title }: { title: string }) {
  useEffect(() => {
    const previous = document.title;
    document.title = `${title} outline`;
    return () => {
      document.title = previous;
    };
  }, [title]);

  return (
    <Button type="button" variant="secondary" className="w-full" onClick={() => window.print()}>
      Download PDF
    </Button>
  );
}
