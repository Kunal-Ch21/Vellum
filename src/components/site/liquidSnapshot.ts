/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { liquidFront } from "./liquidGeometry";

/** Static, isolated old-theme sheet for embedded previews and browsers without VT.
 * No scripts, nested frames, network calls or React event handlers are cloned.
 * Shadow DOM keeps the old palette independent from the live document's theme.
 */
export function oldThemeSheet(theme: "light" | "dark") {
  const source = document.querySelector<HTMLElement>(".vellum-site");
  if (!source) return null;
  const host = document.createElement("div");
  host.className = "liquid-theme-sheet";
  host.setAttribute("aria-hidden", "true");
  host.inert = true;
  Object.assign(host.style, {
    position: "fixed",
    inset: "0",
    zIndex: "2147483000",
    pointerEvents: "none",
    overflow: "hidden",
  });
  // A soft cutout lets the live sun/moon morph independently above the old sheet.
  const control = source.querySelector(".site-theme")?.getBoundingClientRect();
  if (control) {
    host.style.maskImage = `linear-gradient(black,black),radial-gradient(ellipse 24px 24px at ${control.x + control.width / 2}px ${control.y + control.height / 2}px,black 94%,transparent 100%)`;
    host.style.maskComposite = "exclude";
  }
  const shadow = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent =
    Array.from(document.styleSheets)
      .map((sheet) => {
        try {
          return Array.from(sheet.cssRules)
            .map((rule) => rule.cssText)
            .join("\n");
        } catch {
          return "";
        }
      })
      .join("\n") +
    "\n*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important} .theme-glyph{visibility:hidden!important} :host{font-family:'DM Sans',sans-serif}";
  const wrapper = document.createElement("div");
  wrapper.dataset["siteTheme"] = theme;
  Object.assign(wrapper.style, {
    position: "absolute",
    width: "100%",
    left: "0",
    top: `${-scrollY}px`,
  });
  const clone = source.cloneNode(true) as HTMLElement;
  clone.style.width = `${source.getBoundingClientRect().width}px`;
  clone.querySelectorAll("script,iframe,dialog").forEach((el) => {
    if (el.tagName === "IFRAME") {
      const placeholder = document.createElement("div");
      placeholder.style.cssText = `height:${el.getBoundingClientRect().height || 650}px;background:#f5f7fa`;
      const image = document.createElement("img");
      image.src = "/screenshots/canvas.png";
      image.style.cssText = "width:100%;height:100%;object-fit:cover";
      placeholder.append(image);
      el.replaceWith(placeholder);
    } else el.remove();
  });
  const oldHeader = source.querySelector<HTMLElement>(".site-header");
  const header = clone.querySelector<HTMLElement>(".site-header");
  if (oldHeader && header) {
    const box = oldHeader.getBoundingClientRect();
    const spacer = document.createElement("div");
    const spacing = getComputedStyle(oldHeader);
    spacer.style.cssText = `height:${oldHeader.offsetHeight}px;margin:${spacing.marginTop} auto ${spacing.marginBottom};width:1px`;
    header.replaceWith(spacer);
    Object.assign(header.style, {
      position: "fixed",
      top: `${box.top}px`,
      left: `${box.left}px`,
      width: `${box.width}px`,
      margin: "0",
    });
    clone.append(header);
  }
  const canvases = source.querySelectorAll("canvas");
  clone.querySelectorAll("canvas").forEach((canvas, i) => {
    const original = canvases[i];
    if (original) {
      canvas.width = original.width;
      canvas.height = original.height;
      canvas.getContext("2d")?.drawImage(original, 0, 0);
    }
  });
  wrapper.append(clone);
  shadow.append(style, wrapper);
  document.body.append(host);
  return {
    play: () =>
      host.animate(
        Array.from({ length: 25 }, (_, i) => ({
          clipPath: liquidFront(i / 24, innerWidth, innerHeight, true),
          offset: i / 24,
        })),
        { duration: 1150, easing: "cubic-bezier(.22,.6,.28,1)", fill: "both" },
      ),
    remove: () => host.remove(),
  };
}
