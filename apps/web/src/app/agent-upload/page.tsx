import type { Metadata } from "next";

import { AgentUploadForm } from "./upload-form";

export const metadata: Metadata = {
  title: "Upload to SpeakGround",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function AgentUploadPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-12 pb-12">
      <AgentUploadForm />
    </main>
  );
}
