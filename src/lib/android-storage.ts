/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { Capacitor, registerPlugin } from "@capacitor/core";
import type { WorkspacePayload } from "./workspace-folder";

export const isAndroidApp = () => Capacitor.getPlatform() === "android";
const files = registerPlugin<{
  invoke: (options: { action: string; data?: unknown }) => Promise<unknown>;
}>("VellumFiles");
function invoke(action: string, data?: unknown) {
  return window.vellumFiles
    ? window.vellumFiles.invoke(action, data)
    : files.invoke({ action, data });
}
export const androidRecovery = {
  async read(): Promise<WorkspacePayload | null> {
    const value = await invoke("readRecovery");
    if (value == null) return null;
    if (typeof value !== "object") throw Error("The device recovery file is invalid.");
    if ("empty" in value && value.empty === true) return null;
    if (
      !("version" in value) ||
      value.version !== "v6" ||
      !("board" in value) ||
      !value.board ||
      !("config" in value) ||
      !value.config
    )
      throw Error("The device recovery file could not be read. It has not been replaced.");
    return value as WorkspacePayload;
  },
  async write(value: WorkspacePayload) {
    await invoke("writeRecovery", value);
  },
};
export type AndroidSaveIssue = { platform: "android"; kind: "recovery" | "memory"; reason: string };
export function androidSaveIssue(kind: AndroidSaveIssue["kind"], error: unknown) {
  const reason = error instanceof Error ? error.message : String(error);
  console.error("Vellum Android save", reason);
  window.dispatchEvent(
    new CustomEvent<AndroidSaveIssue>("vellum:storage-error", {
      detail: { platform: "android", kind, reason },
    }),
  );
}
