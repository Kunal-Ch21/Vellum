export type HSV = { h: number; s: number; v: number };
export const COLOR_PRESETS = [
  "#ffffff",
  "#e2e8f0",
  "#94a3b8",
  "#475569",
  "#1e293b",
  "#000000",
  "#ef4444",
  "#f97316",
  "#f59e0b",
  "#eab308",
  "#84cc16",
  "#22c55e",
  "#10b981",
  "#14b8a6",
  "#06b6d4",
  "#3b82f6",
  "#6366f1",
  "#8b5cf6",
  "#a855f7",
  "#d946ef",
  "#ec4899",
  "#f43f5e",
  "#a16207",
  "#78716c",
];
export const clampColor = (n: number) => Math.max(0, Math.min(100, n));
export function normalizeHex(value: string): string | null {
  const s = value.trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(s))
    return (
      "#" +
      s
        .split("")
        .map((c) => c + c)
        .join("")
        .toLowerCase()
    );
  return /^[0-9a-f]{6}$/i.test(s) ? "#" + s.toLowerCase() : null;
}
export function hexToHsv(hex: string): HSV {
  const normalized = normalizeHex(hex) ?? "#5b8def";
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(normalized.slice(i, i + 2), 16) / 255) as [
    number,
    number,
    number,
  ];
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    d = max - min;
  let h = 0;
  if (d) h = (max === r ? (g - b) / d : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
  return { h: (h + 360) % 360, s: max ? (d / max) * 100 : 0, v: max * 100 };
}
export function hsvToHex({ h, s, v }: HSV): string {
  const hue = (((h % 360) + 360) % 360) / 60,
    saturation = clampColor(s) / 100,
    value = clampColor(v) / 100;
  const c = value * saturation,
    x = c * (1 - Math.abs((hue % 2) - 1)),
    m = value - c;
  const rgb =
    hue < 1
      ? [c, x, 0]
      : hue < 2
        ? [x, c, 0]
        : hue < 3
          ? [0, c, x]
          : hue < 4
            ? [0, x, c]
            : hue < 5
              ? [x, 0, c]
              : [c, 0, x];
  return (
    "#" +
    rgb
      .map((n) =>
        Math.round((n + m) * 255)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}
