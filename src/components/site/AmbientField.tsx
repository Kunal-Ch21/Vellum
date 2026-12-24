/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useEffect, useRef } from "react";
/** One non-intercepting canvas, not hundreds of animated DOM nodes. Tracks hover site-wide. */
export function AmbientField() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext("2d");
    if (!ctx) return;
    let width = 0,
      height = 0,
      frame = 0,
      px = -1000,
      py = -1000;
    let tiles: { x: number; y: number; lift: number }[] = [];
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const draw = () => {
      frame = 0;
      ctx.clearRect(0, 0, width, height);
      let changing = false,
        active = 0;
      const dark = document.documentElement.dataset["siteTheme"] === "dark";
      for (const t of tiles) {
        const distance = Math.hypot(px - t.x, py - t.y);
        const target = distance < 95 ? Math.pow(1 - distance / 95, 1.3) : 0;
        const next = motion.matches ? 0 : t.lift + (target - t.lift) * 0.18;
        if (Math.abs(next - t.lift) > 0.001) changing = true;
        t.lift = next;
        const fade = (1 - Math.min(t.x, width - t.x) / 230) * (0.22 + 0.13 * Math.sin(t.y / 140));
        const size = width < 700 ? 11 : 15;
        const rise = t.lift * 12;
        if (target > 0) active++;
        ctx.save();
        ctx.translate(t.x, t.y - rise);
        // A flat offset square reads as a shadow without the cost of a canvas blur.
        if (rise > 0.4) {
          ctx.fillStyle = dark ? "#5bb69a33" : "#25645026";
          ctx.fillRect(-size / 2, -size / 2 + rise * 0.9, size, size);
        }
        ctx.fillStyle = dark
          ? `rgba(126,192,164,${Math.max(0, fade) + t.lift * 0.5})`
          : `rgba(70,128,101,${Math.max(0, fade) + t.lift * 0.4})`;
        ctx.fillRect(-size / 2, -size / 2, size, size);
        ctx.restore();
        if (rise > 1) {
          ctx.strokeStyle = dark ? "#c2efd899" : "#f7fff0";
          ctx.strokeRect(t.x - size / 2 + 0.5, t.y - rise - size / 2 + 0.5, size - 1, size - 1);
        }
      }
      canvas.dataset["activeTiles"] = String(active);
      if (changing) frame = requestAnimationFrame(draw);
    };
    const request = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    const resize = () => {
      width = innerWidth;
      height = innerHeight;
      const dpr = Math.min(devicePixelRatio || 1, 1.25);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = width + "px";
      canvas.style.height = height + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      tiles = [];
      const cell = width < 700 ? 19 : 23;
      const cols = width < 700 ? 4 : 8;
      for (let row = 0; row < Math.ceil(height / cell) + 1; row++)
        for (let col = 0; col < cols; col++) {
          tiles.push(
            { x: col * cell + 7, y: row * cell + 7, lift: 0 },
            { x: width - col * cell - 7, y: row * cell + 7, lift: 0 },
          );
        }
      request();
    };
    let near = false;
    const move = (e: PointerEvent) => {
      // Tiles only sit along the two edges: ignore the pointer elsewhere.
      const edge = (width < 700 ? 4 * 19 : 8 * 23) + 95;
      const inside = e.clientX < edge || e.clientX > width - edge;
      if (!inside && !near) return;
      near = inside;
      px = e.clientX;
      py = e.clientY;
      request();
    };
    const leave = () => {
      px = py = -1000;
      request();
    };
    const observer = new MutationObserver(request);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-site-theme"],
    });
    resize();
    addEventListener("resize", resize);
    addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    motion.addEventListener("change", request);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      removeEventListener("resize", resize);
      removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
      motion.removeEventListener("change", request);
    };
  }, []);
  return <canvas ref={ref} className="ambient-field" aria-hidden="true" />;
}
