import { useEffect } from "react";

/**
 * Scroll reveals, and a pause switch for decorations that are off screen.
 * Only data attributes are set, so React re-renders never undo them.
 */
export function useMotion() {
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const reveal = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.setAttribute("data-rv", "in");
          reveal.unobserve(entry.target);
        }),
      { rootMargin: "0px 0px -8% 0px" },
    );
    document
      .querySelectorAll(
        ".vellum-site :is(.section-heading,.site-features article,.process-interactive,.demo-window,.download-card,.privacy-art,[data-reveal])",
      )
      .forEach((el) => {
        el.setAttribute("data-rv", "wait");
        reveal.observe(el);
      });
    const rest = new IntersectionObserver((entries) =>
      entries.forEach((entry) =>
        entry.target.toggleAttribute("data-offscreen", !entry.isIntersecting),
      ),
    );
    document.querySelectorAll(".vellum-site main > *").forEach((el) => rest.observe(el));
    return () => {
      reveal.disconnect();
      rest.disconnect();
    };
  }, []);
}
