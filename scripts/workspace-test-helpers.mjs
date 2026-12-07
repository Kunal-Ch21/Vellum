/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { unpackWorkspace } from "../src/lib/vlm-package.ts";
export const decodeVlm = (bytes) => JSON.parse(unpackWorkspace(new Uint8Array(bytes)));
export async function readWorkspace(page, key = "kanban:v6") {
  return page.evaluate(async (key) => {
    await window.vellumFlush?.();
    return new Promise((resolve, reject) => {
      const open = indexedDB.open("vellum-workspace", 1);
      open.onsuccess = () => {
        const db = open.result,
          req = db.transaction("workspace").objectStore("workspace").get(key);
        req.onsuccess = () => {
          resolve(req.result ?? null);
          db.close();
        };
        req.onerror = () => reject(req.error);
      };
      open.onerror = () => reject(open.error);
    });
  }, key);
}
export async function writeWorkspace(page, value, key = "kanban:v6") {
  return page.evaluate(
    async ({ key, value }) => {
      await window.vellumFlush?.();
      return new Promise((resolve, reject) => {
        const open = indexedDB.open("vellum-workspace", 1);
        open.onsuccess = () => {
          const db = open.result,
            tx = db.transaction("workspace", "readwrite");
          tx.objectStore("workspace").put(value, key);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
        open.onerror = () => reject(open.error);
      });
    },
    { key, value },
  );
}
