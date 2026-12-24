/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
/**
 * Turns a picked image file into a compressed data URL so it fits comfortably
 * in the browser's local storage. Large photos are scaled down before saving.
 */
const MAX_EDGE = 1400;
const QUALITY = 0.82;

export const fileToImageDataUrl = (
  file: File,
  maxEdge = MAX_EDGE,
  original = false,
): Promise<string> =>
  new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/") || file.type === "image/svg+xml") {
      reject(new Error("That file is not an image."));
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      reject(new Error("Choose an image smaller than 20 MB."));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read that image."));
    reader.onload = () => {
      const src = String(reader.result);
      // GIFs would lose their animation on a canvas — keep them as-is.
      if (original || file.type === "image/gif") {
        resolve(src);
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error("Could not open that image."));
      img.onload = () => {
        const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        try {
          resolve(
            canvas.toDataURL(
              file.type === "image/png" || file.type === "image/webp" ? "image/png" : "image/jpeg",
              QUALITY,
            ),
          );
        } catch {
          resolve(src);
        }
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });

export const filesToImageDataUrls = async (files: File[], maxEdge = MAX_EDGE) => {
  const out: string[] = [];
  for (const file of files) {
    try {
      out.push(await fileToImageDataUrl(file, maxEdge));
    } catch {
      /* skip unreadable files */
    }
  }
  return out;
};
