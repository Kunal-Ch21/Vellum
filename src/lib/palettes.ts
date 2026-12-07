/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
export const PALETTES = [
  { id: "slate", name: "Slate", hue: 215, chroma: 0.45 },
  { id: "forest", name: "Forest", hue: 155 },
  { id: "crimson", name: "Crimson", hue: 350 },
  { id: "midnight-blue", name: "Midnight Blue", hue: 230 },
  { id: "teal", name: "Teal", hue: 180 },
  { id: "ocean", name: "Ocean", hue: 205 },
  { id: "indigo", name: "Indigo", hue: 245 },
  { id: "violet", name: "Violet", hue: 270 },
  { id: "plum", name: "Plum", hue: 295 },
  { id: "rose", name: "Rose", hue: 330 },
  { id: "coral", name: "Coral", hue: 12 },
  { id: "terracotta", name: "Terracotta", hue: 25 },
  { id: "amber", name: "Amber", hue: 40 },
  { id: "olive", name: "Olive", hue: 75 },
  { id: "sage", name: "Sage", hue: 125 },
  { id: "graphite", name: "Graphite", hue: 215, chroma: 0.06 },
];
export const paletteFor = (id?: string) => PALETTES.find((p) => p.id === id) ?? PALETTES[0]!;
export function applyPalette(mode: string, id?: string) {
  const root = document.documentElement,
    h = paletteFor(id).hue,
    dark = mode !== "light";
  root.classList.remove("midnight");
  root.classList.toggle("dark", dark);
  root.dataset["appPalette"] = paletteFor(id).id;
  const c = (l: number, s: number) => `hsl(${h} ${s * (paletteFor(id).chroma ?? 1)}% ${l}%)`;
  const tokens: Record<string, string> = {
    background: c(dark ? 9 : 97, 12),
    foreground: c(dark ? 93 : 14, 12),
    card: c(dark ? 12 : 100, 12),
    elevated: c(dark ? 17 : 96, 12),
    popover: c(dark ? 15 : 100, 12),
    primary: c(dark ? 74 : 34, 50),
    "primary-foreground": dark ? "#10151b" : "#ffffff",
    "primary-soft": c(dark ? 23 : 91, 30),
    secondary: c(dark ? 19 : 94, 12),
    muted: c(dark ? 17 : 94, 12),
    "muted-foreground": c(dark ? 70 : 40, 10),
    accent: c(dark ? 23 : 90, 22),
    border: c(dark ? 29 : 82, 12),
    input: c(dark ? 31 : 80, 12),
    ring: c(dark ? 70 : 40, 48),
  };
  for (const k of [
    "card-foreground",
    "popover-foreground",
    "secondary-foreground",
    "accent-foreground",
  ])
    tokens[k] = tokens["foreground"]!;
  for (const [key, v] of Object.entries(tokens)) {
    root.style.setProperty("--" + key, v);
    root.style.setProperty("--color-" + key, v);
  }
  return () => {
    delete root.dataset["appPalette"];
    for (const key of Object.keys(tokens)) {
      root.style.removeProperty("--" + key);
      root.style.removeProperty("--color-" + key);
    }
  };
}
