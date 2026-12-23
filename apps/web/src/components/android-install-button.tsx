"use client";

import { Button } from "@fluentloop/ui";
import { useEffect, useState, useSyncExternalStore } from "react";

type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export function AndroidInstallButton({
  label,
  ready,
  installed,
  fallback,
  guideHref,
}: {
  label: string;
  ready: string;
  installed: string;
  fallback: string;
  guideHref?: string;
}) {
  const [promptEvent, setPromptEvent] = useState<InstallPrompt | null>(null);
  const [done, setDone] = useState(false);
  const standalone = useSyncExternalStore(
    () => () => undefined,
    () =>
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone),
    () => false,
  );

  useEffect(() => {
    function onPrompt(event: Event) {
      event.preventDefault();
      setPromptEvent(event as InstallPrompt);
    }
    function onInstalled() {
      setDone(true);
      setPromptEvent(null);
    }
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (!promptEvent) return;
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    if (choice.outcome === "accepted") setDone(true);
    setPromptEvent(null);
  }

  if (standalone || done) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        {installed}
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        className="w-full"
        onClick={() => {
          if (promptEvent) {
            void install();
            return;
          }
          const guide = document.getElementById("android");
          if (guide) {
            guide.scrollIntoView({ behavior: "smooth", block: "start" });
            return;
          }
          if (guideHref) window.location.assign(guideHref);
        }}
      >
        {label}
      </Button>
      <p className="text-sm text-muted-foreground">{promptEvent ? ready : fallback}</p>
    </div>
  );
}
