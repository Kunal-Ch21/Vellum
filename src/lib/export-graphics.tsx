import { DiagramView } from "@/components/blocks/StructuredBlocks";
/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { createRoot } from "react-dom/client";
import { createElement } from "react";
import { flushSync } from "react-dom";
import type { Task } from "@/types/board";
import { exportThemeStyle, type ExportTheme } from "./export-theme";
export type ExportGraphics = Map<string, string>;
/** Reuse the actual chart/graph renderer, then embed a self-contained PNG for Word/HTML. */
export async function captureExportGraphics(
  tasks: Task[],
  theme?: ExportTheme,
): Promise<ExportGraphics> {
  const result: ExportGraphics = new Map();
  if (
    !tasks.some((t) =>
      t.blocks.some(
        (b) =>
          b.type === "chart" ||
          b.type === "graph" ||
          b.type === "structure" ||
          b.type === "algorithm",
      ),
    )
  )
    return result;
  const [{ ChartBlockView }, { GraphBlockView }] = await Promise.all([
    import("@/components/blocks/ChartBlockView"),
    import("@/components/blocks/GraphBlockView"),
  ]);
  const host = document.createElement("div");
  Object.assign(
    host.style,
    { position: "fixed", left: "-12000px", top: "0", width: "760px", pointerEvents: "none" },
    exportThemeStyle(theme),
  );
  for (const [key, value] of Object.entries(exportThemeStyle(theme)))
    if (key.startsWith("--")) host.style.setProperty(key, String(value));
  host.setAttribute("aria-hidden", "true");
  document.body.append(host);
  const root = createRoot(host);
  try {
    for (const task of tasks)
      for (const block of task.blocks) {
        if (
          block.type !== "chart" &&
          block.type !== "graph" &&
          block.type !== "structure" &&
          block.type !== "algorithm"
        )
          continue;
        flushSync(() =>
          root.render(
            block.type === "structure" || block.type === "algorithm"
              ? createElement(DiagramView, { block })
              : block.type === "chart"
                ? createElement(ChartBlockView, { block, blocks: task.blocks })
                : createElement(GraphBlockView, { block, blocks: task.blocks }),
          ),
        );
        await new Promise((r) => setTimeout(r, 120));
        const svg = host.querySelector("svg.recharts-surface") ?? host.querySelector("svg");
        if (!svg) continue;
        const clone = svg.cloneNode(true) as SVGElement;
        const original = [svg, ...svg.querySelectorAll("*")],
          copies = [clone, ...clone.querySelectorAll("*")];
        original.forEach((el, i) => {
          const computed = getComputedStyle(el);
          for (const key of [
            "fill",
            "stroke",
            "stroke-width",
            "font-family",
            "font-size",
            "font-weight",
            "opacity",
            "color",
          ])
            copies[i]!.setAttribute(key, computed.getPropertyValue(key));
        });
        const box = svg.getBoundingClientRect(),
          width = Math.ceil(box.width) || 740,
          height = Math.ceil(box.height) || 320;
        clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
        clone.setAttribute("width", String(width));
        clone.setAttribute("height", String(height));
        const url = URL.createObjectURL(
          new Blob([new XMLSerializer().serializeToString(clone)], {
            type: "image/svg+xml;charset=utf-8",
          }),
        );
        try {
          const image = new Image();
          image.src = url;
          await image.decode();
          const canvas = document.createElement("canvas");
          canvas.width = width * 2;
          canvas.height = height * 2;
          const ctx = canvas.getContext("2d")!;
          ctx.scale(2, 2);
          ctx.fillStyle = theme?.elevated ?? "#ffffff";
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(image, 0, 0, width, height);
          result.set(task.id + ":" + block.id, canvas.toDataURL("image/png"));
        } finally {
          URL.revokeObjectURL(url);
        }
      }
  } finally {
    root.unmount();
    host.remove();
  }
  return result;
}
