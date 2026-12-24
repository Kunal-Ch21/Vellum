/** Tag colours: clearly different from each other, with no pink in the set. */
import { getContrastColor } from "@/lib/board-helpers";
import type { Tag } from "@/types/board";

export const TAG_COLORS: Record<string, string> = {
  blue: "#2563eb",
  green: "#15803d",
  amber: "#f59e0b",
  purple: "#7c3aed",
  red: "#dc2626",
  teal: "#0d9488",
  orange: "#ea580c",
  sky: "#0ea5e9",
  lime: "#84cc16",
  brown: "#92400e",
  slate: "#475569",
  indigo: "#3730a3",
  cyan: "#06b6d4",
  olive: "#a16207",
  yellow: "#facc15",
  gray: "#6b7280",
};
const EXTRA: Record<string, string> = {
  grey: "#6b7280",
  violet: "#7c3aed",
  pink: "#db2777",
  black: "#111827",
  white: "#f8fafc",
};

/** A colour name or #hex written by a person or a model, as #rrggbb. */
export function toHex(value: string): string | null {
  const word = value.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(word)) return word;
  if (/^#[0-9a-f]{3}$/.test(word)) return `#${[...word.slice(1)].map((c) => c + c).join("")}`;
  return TAG_COLORS[word] ?? EXTRA[word] ?? null;
}

export function hue(hex: string): { h: number; s: number; l: number } {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [
    number,
    number,
    number,
  ];
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    d = max - min,
    l = (max + min) / 2;
  if (!d) return { h: 0, s: 0, l };
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s: d / (1 - Math.abs(2 * l - 1)), l };
}

/** Which colours a request rules out, e.g. "don't use pink". Returns a test for a hex value. */
export function avoided(request: string): (hex: string) => boolean {
  const names = [
    ...request
      .toLowerCase()
      .matchAll(
        /\b(?:no|not|don['’]?t(?: use)?|do not(?: use)?|without|avoid|except)\s+(?:any\s+|the\s+)?([a-z]+)/g,
      ),
  ].map((m) => m[1]!);
  const bad = names.flatMap((n) => toHex(n) ?? []);
  const pink = names.includes("pink");
  return (hex) => {
    const c = hue(hex);
    if (pink && c.s > 0.35 && c.h >= 285 && c.h <= 350) return true;
    return bad.some((b) => b === hex || (Math.abs(hue(b).h - c.h) < 8 && c.s > 0.3));
  };
}

const style = (name: string, color: string): Tag => ({
  name,
  color,
  textColor: getContrastColor(color),
});

/** Gives every tag without a colour its own one, away from the colours already in use. */
export function paint(
  wanted: { name: string; color?: string }[],
  existing: Tag[],
  avoid: (hex: string) => boolean = () => false,
): Tag[] {
  const changing = new Set(wanted.map((t) => t.name.toLowerCase()));
  const used = existing
    .filter((t) => !changing.has(t.name.toLowerCase()))
    .map((t) => t.color.toLowerCase());
  const given = wanted.map((t) => {
    const hex = t.color ? toHex(t.color) : null;
    return hex && !avoid(hex) ? hex : null;
  });
  used.push(...given.flatMap((c) => c ?? []));
  const pool = Object.values(TAG_COLORS).filter((c) => !avoid(c));
  return wanted.map((tag, i) => {
    let color = given[i];
    if (!color) {
      const times = (c: string) => used.filter((u) => u === c).length;
      color = pool.reduce((best, c) => (times(c) < times(best) ? c : best), pool[0] ?? "#475569");
      used.push(color);
    }
    return style(tag.name, color);
  });
}
