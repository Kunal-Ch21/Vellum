import { CrashReport } from "./components/board/CrashReport";
import { startTrail } from "./lib/diagnostics";
import { AppSafetyBoundary } from "./components/board/AppSafetyBoundary";
/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { isAndroidApp } from "./lib/android-storage";
import React from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "@tanstack/react-router";
import { getRouter } from "./router";
import "./styles.css";
import "./site.css";
import "./motion.css";
import "./notebook.css";
import "./android-polish.css";
import "./color-picker.css";
if (isAndroidApp()) document.documentElement.dataset["android"] = "true";
const router = getRouter();
declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
startTrail();
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <AppSafetyBoundary>
      <RouterProvider router={router} />
      <CrashReport />
    </AppSafetyBoundary>
  </React.StrictMode>,
);
if ("serviceWorker" in navigator && import.meta.env.PROD)
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register("/sw.js");
  });

import "./structured.css";
