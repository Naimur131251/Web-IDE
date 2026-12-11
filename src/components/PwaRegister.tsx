"use client";

import { useEffect } from "react";

/** Registers the service worker in production only (dev stays uncached). */
export default function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // PWA is progressive enhancement — never break the app for it.
    });
  }, []);
  return null;
}
