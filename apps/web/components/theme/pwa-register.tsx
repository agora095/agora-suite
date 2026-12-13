"use client";

import React from "react";

/** Registers the PWA service worker (production only). */
export function PwaRegister() {
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV !== "production") return;
    const t = setTimeout(() => {
      navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .then((registration) => registration.update())
        .catch(() => {
          /* service worker is optional */
        });
    }, 1200);
    return () => clearTimeout(t);
  }, []);
  return null;
}
