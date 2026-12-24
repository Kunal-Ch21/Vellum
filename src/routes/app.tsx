/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { createFileRoute } from "@tanstack/react-router";
import { Board } from "@/components/board/Board";
import { useEffect } from "react";
import { Capacitor } from "@capacitor/core";
import { storage } from "@/lib/storage";
export const Route = createFileRoute("/app")({ component: App });
function App() {
  useEffect(() => {
    document.title = "Vellum — Your notebook";
    if (!Capacitor.isNativePlatform()) return;
    let disposed = false;
    const handles: { remove: () => Promise<void> }[] = [];
    const remember = (handle: { remove: () => Promise<void> }) => {
      if (disposed) void handle.remove().catch(() => {});
      else handles.push(handle);
    };
    void import("@capacitor/app")
      .then(async ({ App }) => {
        const back = await App.addListener("backButton", () => {
          if (
            document.querySelector(
              '[role="menu"],[role="listbox"],[data-keyboard-menu],[data-task-find-panel],.canvas-box-selection',
            )
          )
            document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
          else if (document.querySelector('[role="dialog"]'))
            document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
          else if (document.querySelector('.notebook[data-selecting="true"]'))
            window.dispatchEvent(new Event("vellum:clear-notes-selection"));
          else if (document.querySelector('.notebook[data-page="editor"] .nb-mobile-back'))
            (document.querySelector(".nb-editor .nb-mobile-back") as HTMLButtonElement)?.click();
          else if (document.querySelector('.notebook[data-page="folders"]'))
            (document.querySelector(".nb-folder") as HTMLButtonElement)?.click();
          else
            void App.minimizeApp().catch((error) =>
              console.warn("Could not minimize Vellum", error),
            );
        });
        remember(back);
        if (disposed) return;
        const state = await App.addListener("appStateChange", ({ isActive }) => {
          if (!isActive) {
            window.dispatchEvent(new Event("blur"));
            storage.flush();
          }
        });
        remember(state);
      })
      .catch((error) => console.warn("Native lifecycle listeners are unavailable", error));
    return () => {
      disposed = true;
      handles.forEach((h) => void h.remove().catch(() => {}));
      storage.flush();
    };
  }, []);
  return <Board />;
}
