import { Capacitor, registerPlugin } from "@capacitor/core";

export type Clip = { image?: string; text?: string };
type Reader = { readClipboard: () => Promise<Clip> };
let plugin: Reader | undefined;

/** The clipboard as read by the app itself; null in a plain browser. */
export function nativeClipboard(): (() => Promise<Clip>) | null {
  const desktop = (window as unknown as { vellumImage?: { clipboard?: () => Promise<Clip> } })
    .vellumImage;
  if (desktop?.clipboard) return desktop.clipboard;
  if (Capacitor.getPlatform() !== "android") return null;
  plugin ??= registerPlugin<Reader>("VellumAi");
  return () => plugin!.readClipboard();
}
