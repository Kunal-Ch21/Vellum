/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { liquidFront } from "./liquidGeometry";
import { oldThemeSheet } from "./liquidSnapshot";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

type Theme = "light" | "dark";
type Transition = { ready: Promise<void>; finished: Promise<void>; skipTransition: () => void };
type TransitionDocument = Document & { startViewTransition?: (update: () => void) => Transition };

export function useLiquidTheme() {
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      return localStorage.getItem("vellum-site-theme") === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  });
  const [switching, setSwitching] = useState(false);
  const active = useRef<Transition | null>(null);
  const sheetCleanup = useRef<null | (() => void)>(null);
  useEffect(() => {
    document.documentElement.dataset["siteTheme"] = theme;
    document.documentElement.classList.remove("dark", "midnight", "has-bg-image");
    document.documentElement.style.removeProperty("--app-bg-image");
    try {
      localStorage.setItem("vellum-site-theme", theme);
    } catch {
      /* Optional browser capability or preference storage is unavailable; retain the current state. */
    }
  }, [theme]);
  useEffect(
    () => () => {
      active.current?.skipTransition();
      sheetCleanup.current?.();
      delete document.documentElement.dataset["siteTheme"];
      delete document.documentElement.dataset["themeFlow"];
      delete document.documentElement.dataset["themeEngine"];
    },
    [],
  );

  const toggle = () => {
    if (switching) return; // Never stack multiple document snapshots on rapid taps.
    const next: Theme = theme === "light" ? "dark" : "light";
    const root = document.documentElement;
    const apply = () =>
      flushSync(() => {
        root.dataset["siteTheme"] = next;
        setTheme(next);
      });
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      apply();
      return;
    }
    const start = (document as TransitionDocument).startViewTransition;
    // Chromium's View Transition capture can crash cross-origin iframe renderers.
    // Embedded hosts get the same liquid geometry via a static, isolated old-theme sheet.
    if (!start || window.self !== window.top) {
      const sheet = oldThemeSheet(theme);
      if (!sheet) {
        apply();
        return;
      }
      setSwitching(true);
      root.dataset["themeEngine"] = "sheet";
      root.dataset["themeFlow"] = "pouring";
      apply();
      const animation = sheet.play();
      const cancel = () => animation.cancel();
      sheetCleanup.current = () => {
        animation.cancel();
        sheet.remove();
      };
      const motion = matchMedia("(prefers-reduced-motion: reduce)");
      addEventListener("resize", cancel, { once: true });
      motion.addEventListener("change", cancel, { once: true });
      void animation.finished
        .catch(() => {})
        .finally(() => {
          sheetCleanup.current = null;
          sheet.remove();
          delete root.dataset["themeFlow"];
          delete root.dataset["themeEngine"];
          setSwitching(false);
          removeEventListener("resize", cancel);
          motion.removeEventListener("change", cancel);
        });
      return;
    }
    setSwitching(true);
    root.dataset["themeEngine"] = "native";
    root.dataset["themeFlow"] = "pouring";
    let transition: Transition;
    try {
      transition = start.call(document, apply);
    } catch {
      delete root.dataset["themeFlow"];
      delete root.dataset["themeEngine"];
      setSwitching(false);
      apply();
      return;
    }
    active.current = transition;
    void transition.ready
      .then(() => {
        const frames = Array.from({ length: 25 }, (_, i) => ({
          clipPath: liquidFront(i / 24, innerWidth, innerHeight),
          offset: i / 24,
        }));
        const animation = root.animate(frames, {
          duration: 1150,
          easing: "cubic-bezier(.22,.6,.28,1)",
          fill: "both",
          pseudoElement: "::view-transition-new(root)",
        });
        // Resizing or switching the motion preference must not leave a clipped viewport.
        const cancel = () => {
          animation.cancel();
          transition.skipTransition();
        };
        const motion = matchMedia("(prefers-reduced-motion: reduce)");
        addEventListener("resize", cancel, { once: true });
        motion.addEventListener("change", cancel, { once: true });
        void animation.finished
          .catch(() => {})
          .finally(() => {
            removeEventListener("resize", cancel);
            motion.removeEventListener("change", cancel);
          });
      })
      .catch(() => {
        transition.skipTransition();
      });
    void transition.finished
      .catch(() => {})
      .finally(() => {
        if (active.current !== transition) return;
        active.current = null;
        delete root.dataset["themeFlow"];
        delete root.dataset["themeEngine"];
        setSwitching(false);
      });
  };
  return { theme, toggle, switching };
}
