/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useSyncExternalStore } from "react";
export type SoundKind =
  | "tap"
  | "tab"
  | "glow"
  | "open"
  | "close"
  | "theme"
  | "signal"
  | "save"
  | "delete"
  | "restore"
  | "error";
let context: AudioContext | null = null;
let enabled = true;
let volume = 0.75;
try {
  const v = localStorage.getItem("vellum-ui-volume");
  if (v !== null && Number.isFinite(Number(v))) volume = Math.max(0, Math.min(1, Number(v)));
} catch {
  /* Optional browser capability or preference storage is unavailable; retain the current state. */
}
try {
  enabled = localStorage.getItem("vellum-ui-sounds") !== "off";
} catch {
  /* Optional browser capability or preference storage is unavailable; retain the current state. */
}
const subscribers = new Set<() => void>();
const notify = () => subscribers.forEach((fn) => fn());
export function setUISounds(value: boolean) {
  enabled = value;
  try {
    localStorage.setItem("vellum-ui-sounds", value ? "on" : "off");
  } catch {
    /* Optional browser capability or preference storage is unavailable; retain the current state. */
  }
  notify();
}
export function useUISounds() {
  return useSyncExternalStore(
    (fn) => {
      subscribers.add(fn);
      return () => {
        subscribers.delete(fn);
      };
    },
    () => enabled,
    () => true,
  );
}
export function setUIVolume(value: number) {
  if (!Number.isFinite(value)) return;
  volume = Math.max(0, Math.min(1, value));
  try {
    localStorage.setItem("vellum-ui-volume", String(volume));
  } catch {
    /* Optional browser capability or preference storage is unavailable; retain the current state. */
  }
  notify();
}
export function useUIVolume() {
  return useSyncExternalStore(
    (fn) => {
      subscribers.add(fn);
      return () => {
        subscribers.delete(fn);
      };
    },
    () => volume,
    () => 0.75,
  );
}
export function unlockAudio() {
  if (!context) {
    try {
      context = new AudioContext();
    } catch {
      return null;
    }
  }
  if (context.state === "suspended") void context.resume().catch(() => {});
  return context;
}
let last = 0;
/** Original synthesized earcons. No files, third-party samples, hover or typing sounds. */
export function playUISound(kind: SoundKind = "tap") {
  if (!enabled || volume === 0 || document.visibilityState === "hidden") return;
  const now = performance.now();
  if (now - last < 45) return;
  last = now;
  const ctx = unlockAudio();
  if (!ctx) return;
  const t = ctx.currentTime + 0.005;
  const tone = (
    frequency: number,
    delay: number,
    duration: number,
    level: number,
    end = frequency,
  ) => {
    const osc = ctx.createOscillator(),
      gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(frequency, t + delay);
    osc.frequency.exponentialRampToValueAtTime(end, t + delay + duration);
    gain.gain.setValueAtTime(0.0001, t + delay);
    gain.gain.exponentialRampToValueAtTime(
      Math.max(0.0001, level * volume * 2.4),
      t + delay + 0.008,
    );
    gain.gain.exponentialRampToValueAtTime(0.0001, t + delay + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t + delay);
    osc.stop(t + delay + duration + 0.02);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  };
  if (kind === "error") {
    tone(220, 0, 0.14, 0.035);
    tone(174, 0.12, 0.2, 0.025);
  } else if (kind === "save") {
    tone(660, 0, 0.08, 0.018);
    tone(880, 0.05, 0.12, 0.014);
  } else if (kind === "delete") {
    tone(330, 0, 0.15, 0.024, 165);
  } else if (kind === "restore") {
    tone(330, 0, 0.12, 0.025);
    tone(660, 0.07, 0.17, 0.02);
  } else if (kind === "theme") {
    const duration = 0.32,
      buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate),
      data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++)
      data[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / data.length) ** 2;
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain();
    source.buffer = buffer;
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(700, t);
    filter.frequency.exponentialRampToValueAtTime(2000, t + duration);
    filter.Q.value = 0.65;
    gain.gain.value = 0.018 * volume * 2.4;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(t);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
  } else if (kind === "glow" || kind === "signal") {
    tone(523.25, 0, 0.23, 0.035);
    tone(783.99, 0.035, 0.25, 0.019);
    tone(1046.5, 0.06, 0.2, 0.008);
  } else if (kind === "open") {
    tone(293.66, 0, 0.13, 0.03, 440);
    tone(587.33, 0.04, 0.18, 0.012);
  } else if (kind === "close") {
    tone(440, 0, 0.11, 0.023, 220);
  } else if (kind === "tab") {
    tone(659.25, 0, 0.065, 0.026);
    tone(880, 0.025, 0.09, 0.009);
  } else tone(720, 0, 0.055, 0.026, 440);
  window.dispatchEvent(new CustomEvent("vellum:ui-sound", { detail: { kind, volume } }));
}
function interaction(event: MouseEvent) {
  const target =
    event.target instanceof Element
      ? event.target.closest<HTMLElement>('button,a[href],[role="button"],[role="tab"],summary')
      : null;
  if (
    !target ||
    target.closest("[data-sound-control]") ||
    target.hasAttribute("disabled") ||
    target.getAttribute("aria-disabled") === "true"
  )
    return;
  const custom = target.dataset["uiSound"];
  if (custom === "off") return;
  let kind: SoundKind = "tap";
  if (custom) kind = custom as SoundKind;
  else if (target.matches(".site-theme")) kind = "theme";
  else if (target.matches(".idea-node")) kind = "glow";
  else if (target.getAttribute("aria-label")?.includes("Close")) kind = "close";
  else if (target.matches('[aria-label="Enlarge app screenshot"]')) kind = "open";
  else if (target.matches('[role="tab"],.gallery-thumbnails button,.thought-selector button'))
    kind = "tab";
  else if (target.matches(".faq-list button"))
    kind = target.getAttribute("aria-expanded") === "true" ? "close" : "open";
  playUISound(kind);
}
export function installUISounds() {
  const sync = (event: StorageEvent) => {
    if (event.key === "vellum-ui-sounds") {
      enabled = event.newValue !== "off";
      notify();
    }
  };
  const visibility = () => {
    if (document.hidden && context?.state === "running") void context.suspend().catch(() => {});
  };
  const keyboard = (event: KeyboardEvent) => {
    if (event.repeat) return;
    const target = event.target instanceof Element ? event.target : null;
    if (
      (event.key === "ArrowLeft" || event.key === "ArrowRight") &&
      target?.closest('[role="tab"],.screenshot-lightbox')
    )
      playUISound("tab");
    if (event.key === "Escape" && document.querySelector('dialog[open],[role="dialog"]'))
      playUISound("close");
  };
  const resume = () => {
    if (enabled) unlockAudio();
  };
  document.addEventListener("pointerdown", resume, true);
  let lastSave = -Infinity;
  const save = () => {
    if (performance.now() - lastSave > 15000) {
      lastSave = performance.now();
      playUISound("save");
    }
  };
  const error = () => playUISound("error");
  window.addEventListener("vellum:storage-saved", save);
  window.addEventListener("vellum:storage-error", error);
  document.addEventListener("click", interaction, true);
  document.addEventListener("keydown", keyboard, true);
  window.addEventListener("storage", sync);
  document.addEventListener("visibilitychange", visibility);
  return () => {
    document.removeEventListener("pointerdown", resume, true);
    window.removeEventListener("vellum:storage-saved", save);
    window.removeEventListener("vellum:storage-error", error);
    document.removeEventListener("click", interaction, true);
    document.removeEventListener("keydown", keyboard, true);
    window.removeEventListener("storage", sync);
    document.removeEventListener("visibilitychange", visibility);
  };
}
