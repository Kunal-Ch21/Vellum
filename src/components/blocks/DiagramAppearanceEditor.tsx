import { ColorPicker } from "@/components/common/ColorPicker";
import { EditorSelect } from "./EditorSelect";
import { useState } from "react";
import type { DiagramBlock, DiagramAppearance, ItemAppearance } from "@/types/structured";
import { defaultAppearance, diagramItemColors } from "@/lib/structured";
export function DiagramAppearanceEditor({
  block,
  onChange,
}: {
  block: DiagramBlock;
  onChange: (b: DiagramBlock) => void;
}) {
  const [scope, setScope] = useState("");
  const a = block.appearance ?? defaultAppearance(block.kind);
  const choices =
    block.kind === "matrix"
      ? block.matrix.flatMap((row, r) =>
          row.map((v, c) => ({ id: `cell:${r}:${c}`, label: `Cell ${r + 1}, ${c + 1}: ${v}` })),
        )
      : block.kind === "hash-table"
        ? block.entries.map((e) => ({ id: e.id, label: `${e.key}: ${e.value}` }))
        : ["tree", "graph", "algorithm"].includes(block.kind)
          ? block.nodes.map((n) => ({ id: n.id, label: n.label }))
          : block.values.map((v, i) => ({ id: "value:" + i, label: `Cell ${i + 1}: ${v}` }));
  const active = choices.some((c) => c.id === scope) ? scope : "";
  const item = active ? a.items[active] : undefined;
  const setGlobal = (changes: Partial<DiagramAppearance>) =>
    onChange({ ...block, appearance: { ...a, ...changes } });
  const setItem = (changes: Partial<ItemAppearance>) =>
    onChange({
      ...block,
      appearance: { ...a, items: { ...a.items, [active]: { ...item, ...changes } } },
    });
  const range = (
    label: string,
    value: number,
    min: number,
    max: number,
    step: number,
    change: (n: number) => void,
    suffix = "",
  ) => (
    <label className="visual-field">
      <span>
        {label}{" "}
        <output>
          {value}
          {suffix}
        </output>
      </span>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => change(+e.target.value)}
      />
    </label>
  );
  return (
    <details className="diagram-appearance" open>
      <summary>Size, spacing & colors</summary>
      <div className="appearance-controls">
        <label className="visual-field">
          <span>Customize</span>
          <EditorSelect
            aria-label="Customize"
            className="field"
            value={active}
            onChange={(e) => setScope(e.target.value)}
          >
            <option value="">Whole diagram</option>
            {choices.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </EditorSelect>
        </label>
        <small>
          {active
            ? "This item overrides the diagram style. Cell styles apply to their position; node and hash-entry styles follow their identity."
            : "Set defaults for all items; individual overrides are kept."}
        </small>
        {range(
          active ? "Item size" : "Default item size",
          active ? (item?.scale ?? 1) : a.scale,
          0.6,
          1.5,
          0.05,
          (n) => (active ? setItem({ scale: n }) : setGlobal({ scale: n })),
          "×",
        )}
        {!active && (
          <>
            {range("Spacing", a.spacing, 8, 40, 1, (n) => setGlobal({ spacing: n }), " px")}
            {range("Font size", a.fontSize, 10, 28, 1, (n) => setGlobal({ fontSize: n }), " px")}
            {range(
              "Line thickness",
              a.lineWidth,
              1,
              5,
              0.2,
              (n) => setGlobal({ lineWidth: n }),
              " px",
            )}
            {range(
              "Size in the note",
              a.displayWidth,
              30,
              100,
              5,
              (n) => setGlobal({ displayWidth: n }),
              "%",
            )}
          </>
        )}
        <div className="appearance-colors">
          {(["fill", "stroke", "text"] as const).map((key) => (
            <label className="visual-field" key={key}>
              <span>{key === "fill" ? "Fill" : key === "stroke" ? "Border / line" : "Text"}</span>
              <ColorPicker
                label={`${active ? "Item" : "Diagram"} ${key} color`}
                value={active ? diagramItemColors(block, active)[key] : a[key]}
                onChange={(color) =>
                  active ? setItem({ [key]: color }) : setGlobal({ [key]: color })
                }
              />
            </label>
          ))}
        </div>
        <button
          type="button"
          className="btn-ghost"
          onClick={() => {
            if (active) {
              const items = { ...a.items };
              delete items[active];
              setGlobal({ items });
            } else onChange({ ...block, appearance: defaultAppearance(block.kind) });
          }}
        >
          {active ? "Use diagram defaults" : "Reset all appearance"}
        </button>
      </div>
    </details>
  );
}
