/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { createFileRoute } from "@tanstack/react-router";
import { Board } from "@/components/board/Board";
import { useEffect } from "react";
export const Route = createFileRoute("/demo")({
  beforeLoad: () => {
    if (typeof window !== "undefined" && new URL(window.location.href).searchParams.has("reset")) {
      try {
        localStorage.removeItem("vellum-demo:kanban:v6");
        localStorage.removeItem("vellum-demo:kanban:cfg:v2");
      } catch {
        /* Optional browser capability or preference storage is unavailable; retain the current state. */
      }
    }
  },
  component: Demo,
});
function Demo() {
  useEffect(() => {
    document.title = "Vellum — Guided playground";
    // No same-frame links: even links inside sample Markdown cannot nest the site.
    const preventNavigation = (event: MouseEvent) => {
      if ((event.target as Element)?.closest?.("a[href]")) event.preventDefault();
    };
    document.addEventListener("click", preventNavigation, true);
    document.addEventListener("auxclick", preventNavigation, true);
    return () => {
      document.removeEventListener("click", preventNavigation, true);
      document.removeEventListener("auxclick", preventNavigation, true);
    };
  }, []);
  return <Board />;
}
