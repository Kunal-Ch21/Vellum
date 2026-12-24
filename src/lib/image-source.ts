import { Capacitor, CapacitorHttp } from "@capacitor/core";
export const IMAGE_LIMIT = 20 * 1024 * 1024;
export function imageUrl(input: string) {
  const value = input.trim();
  if (value.startsWith("data:image/")) return value;
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password)
    throw Error("Use a public HTTPS image URL, without a login.");
  return url.href;
}
export async function fetchImageOnce(input: string, signal?: AbortSignal): Promise<File> {
  const url = imageUrl(input);
  let blob: Blob;
  // Decoded here: the desktop app's security rules do not let the page "fetch" a data URL.
  const inline = /^data:(image\/[\w+.-]+);base64,(.*)$/s.exec(url);
  if (inline) {
    const binary = atob(inline[2]!);
    if (inline[1] === "image/svg+xml" || binary.length > IMAGE_LIMIT)
      throw Error("Use a PNG, JPEG, WebP, GIF or other raster image under 20 MB.");
    return new File([Uint8Array.from(binary, (c) => c.charCodeAt(0))], "pasted-image", {
      type: inline[1]!,
    });
  }
  const bridge = (
    window as unknown as {
      vellumImage?: { fetch: (url: string) => Promise<{ data: string; type: string }> };
    }
  ).vellumImage;
  if (bridge && !url.startsWith("data:")) {
    const result = await bridge.fetch(url);
    const binary = atob(result.data);
    blob = new Blob([Uint8Array.from(binary, (c) => c.charCodeAt(0))], { type: result.type });
  } else if (Capacitor.isNativePlatform() && !url.startsWith("data:")) {
    const response = await CapacitorHttp.get({
      url,
      responseType: "arraybuffer",
      connectTimeout: 15000,
      readTimeout: 20000,
    });
    if (response.status < 200 || response.status >= 300)
      throw Error(`Image server returned ${response.status}.`);
    const type =
      Object.entries(response.headers)
        .find(([k]) => k.toLowerCase() === "content-type")?.[1]
        ?.split(";")[0] ?? "";
    if (typeof response.data !== "string" || response.data.length > IMAGE_LIMIT * 1.4)
      throw Error("Image is too large or unreadable.");
    const binary = atob(response.data);
    blob = new Blob([Uint8Array.from(binary, (c) => c.charCodeAt(0))], { type });
  } else {
    const response = await fetch(url, {
      signal: signal ?? null,
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
    if (!response.ok) throw Error(`Image server returned ${response.status}.`);
    if (Number(response.headers.get("content-length")) > IMAGE_LIMIT)
      throw Error("Choose an image smaller than 20 MB.");
    const reader = response.body?.getReader();
    if (!reader) throw Error("No image data received.");
    const parts: Uint8Array<ArrayBuffer>[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > IMAGE_LIMIT) {
        await reader.cancel();
        throw Error("Choose an image smaller than 20 MB.");
      }
      parts.push(value as Uint8Array<ArrayBuffer>);
    }
    blob = new Blob(parts, { type: response.headers.get("content-type")?.split(";")[0] ?? "" });
  }
  if (!blob.type.startsWith("image/") || blob.type === "image/svg+xml" || blob.size > IMAGE_LIMIT)
    throw Error("Use a PNG, JPEG, WebP, GIF or other raster image under 20 MB.");
  return new File([blob], "pasted-image", { type: blob.type });
}
