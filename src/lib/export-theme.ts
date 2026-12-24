/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import type { CSSProperties } from "react";
export interface ExportTheme {
  background: string;
  foreground: string;
  accent: string;
  elevated: string;
  border: string;
  backgroundImage?: string;
  syntax?: Record<string, string>;
}
export function captureExportTheme(): ExportTheme {
  const root = getComputedStyle(document.documentElement);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d")!;
  const probe = document.createElement("span");
  probe.style.position = "fixed";
  probe.style.visibility = "hidden";
  document.body.append(probe);
  const color = (key: string, fallback: string) => {
    probe.style.color = root.getPropertyValue("--" + key).trim() || fallback;
    ctx.fillStyle = getComputedStyle(probe).color || fallback;
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillRect(0, 0, 1, 1);
    const pixel = ctx.getImageData(0, 0, 1, 1).data;
    return (
      "#" + [pixel[0], pixel[1], pixel[2]].map((n) => n!.toString(16).padStart(2, "0")).join("")
    );
  };
  const wallpaper = root.getPropertyValue("--app-bg-image").trim();
  const result: ExportTheme = {
    ...(/^url\(["']?data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+["']?\)$/.test(wallpaper)
      ? { backgroundImage: wallpaper }
      : {}),
    background: color("background", "#fff"),
    foreground: color("foreground", "#20242a"),
    accent: color("primary", "#254ca0"),
    elevated: color("elevated", "#f3f4f6"),
    border: color("border", "#c9cdd2"),
    syntax: Object.fromEntries(
      [
        "background",
        "foreground",
        "comment",
        "string",
        "keyword",
        "number",
        "function",
        "type",
      ].map((key) => [key, color("syntax-" + key, key === "background" ? "#f3f4f6" : "#20242a")]),
    ),
  };
  probe.remove();
  return result;
}
export function exportThemeStyle(theme?: ExportTheme): CSSProperties {
  const t = theme ?? {
    background: "#ffffff",
    foreground: "#17202a",
    accent: "#254ca0",
    elevated: "#f3f4f6",
    border: "#c9cdd2",
  };
  const tokens: Record<string, string> = {
    background: t.background,
    foreground: t.foreground,
    card: t.background,
    "card-foreground": t.foreground,
    elevated: t.elevated,
    popover: t.background,
    "popover-foreground": t.foreground,
    primary: t.accent,
    "primary-foreground": t.background,
    "primary-soft": t.elevated,
    border: t.border,
    muted: t.elevated,
    "muted-foreground": t.foreground,
    secondary: t.elevated,
    "secondary-foreground": t.foreground,
  };
  const style: Record<string, string> = {
    backgroundColor: t.background,
    color: t.foreground,
    ...(theme?.backgroundImage
      ? {
          backgroundImage: theme.backgroundImage,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }
      : {}),
  };
  const syntax = t.syntax ?? {
    background: t.elevated,
    foreground: t.foreground,
    comment: "#637080",
    string: "#21834c",
    keyword: t.accent,
    number: "#c5354a",
    function: "#996000",
    type: "#277c9e",
  };
  for (const [key, value] of Object.entries(syntax)) tokens["syntax-" + key] = value;
  for (const [key, value] of Object.entries(tokens)) {
    style["--" + key] = value;
    style["--color-" + key] = value;
  }
  return style as CSSProperties;
}
