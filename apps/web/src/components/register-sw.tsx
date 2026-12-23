"use client";

import { useEffect } from "react";

/** Registers the install service worker once the page is open. */
export function RegisterSw() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.register("/sw.js");
  }, []);
  return null;
}
