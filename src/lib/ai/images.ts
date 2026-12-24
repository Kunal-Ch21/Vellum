/** Pictures are found on the web with Brave (strict safe search, needs a key) or, without one,
 *  among Wikipedia article pictures and Openverse. They are downloaded once and kept in the note. */
import { Capacitor, CapacitorHttp, registerPlugin } from "@capacitor/core";
import { fetchImageOnce } from "@/lib/image-source";
import type { BlockSpec, Operation } from "./protocol";
import { bridge } from "./providers";

export interface Found {
  url: string;
  caption: string;
}
type Json = Record<string, any>;

/* ---------------- the optional Brave key ---------------- */

const KEY_ID = "image-search";
const BRAVE = "https://api.search.brave.com/res/v1";
const SAVED = "vellum:image-key";
type Native = {
  imageSearch: (o: { query: string; count: number }) => Promise<{ status: number; body: string }>;
};
let plugin: Native | undefined;

export const hasImageKey = () => !!bridge() && localStorage.getItem(SAVED) === "1";
export async function saveImageKey(key: string) {
  const native = bridge();
  if (!native) throw Error("A key can be saved in the Windows and Android apps only.");
  if (key.trim()) await native.saveKey(KEY_ID, BRAVE, key.trim());
  else await native.removeKey(KEY_ID);
  localStorage.setItem(SAVED, key.trim() ? "1" : "");
}

/** The request is made by the app itself, so the key never comes back to the page. */
async function brave(query: string, count: number): Promise<Found[]> {
  const reply = window.vellumAi
    ? ((await window.vellumAi.invoke("imageSearch", { id: KEY_ID, query, count })) as {
        status: number;
        body: string;
      })
    : await (plugin ??= registerPlugin<Native>("VellumAi")).imageSearch({ query, count });
  if (reply.status === 401 || reply.status === 403 || reply.status === 422)
    throw Error("Brave did not accept the picture search key. Check it in API settings.");
  if (reply.status === 429) throw Error("The Brave picture search limit is used up for now.");
  if (reply.status >= 300) throw Error(`Picture search returned ${reply.status}.`);
  const data = JSON.parse(reply.body) as Json;
  return ((data["results"] ?? []) as Json[]).flatMap((r) => {
    const url = String(r["thumbnail"]?.["src"] ?? "");
    return url
      ? [{ url, caption: [plain(r["title"]), plain(r["source"])].filter(Boolean).join(" · ") }]
      : [];
  });
}

/* ---------------- safety and search words ---------------- */

const EXPLICIT =
  /\b(porn\w*|nudes?|nudity|naked|sex|sexy|sexual|xxx|erotic\w*|nsfw|hentai|genital\w*|penis|vagina|boobs?|nipples?|topless|fetish\w*|orgasm\w*|intercourse|gore|behead\w*)\b/i;

/** "5 images of a whale" is a search for "whale". */
export function searchWords(text: string): string {
  const words = text
    .replace(/[“”"']/g, "")
    .replace(/^\s*(please\s+)?(add|find|get|show|insert|give me)\s+/i, "")
    .replace(/\b(an?|the|some|\d+)\s+(?=(images?|pictures?|photos?|pics?)\b)/gi, "")
    .replace(/\b(images?|pictures?|photos?|photographs?|pics?)(\s+of)?\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(of\s+)?(an?|the)\s+/i, "");
  return words || text.trim();
}

export function allowedSearch(text: string): boolean {
  return !EXPLICIT.test(text);
}

/* ---------------- sources that need no key ---------------- */

async function getJson(url: string): Promise<Json> {
  const desktop = (window as unknown as { vellumImage?: { search?: (u: string) => Promise<Json> } })
    .vellumImage;
  if (desktop?.search) return desktop.search(url);
  if (Capacitor.isNativePlatform()) {
    const r = await CapacitorHttp.get({
      url,
      headers: { "User-Agent": "Vellum notes app (image search)" },
      connectTimeout: 15000,
      readTimeout: 15000,
    });
    if (r.status >= 300) throw Error(`Image search returned ${r.status}.`);
    return typeof r.data === "string" ? JSON.parse(r.data) : r.data;
  }
  const r = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer" });
  if (!r.ok) throw Error(`Image search returned ${r.status}.`);
  return r.json();
}

const plain = (html: unknown) =>
  String(html ?? "")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
/** Maps, logos and drawings are not what someone asking for a picture means. */
const NOT_A_PHOTO =
  /\.svg|map|logo|icon|flag|locator|topograph|bathymetr|diagram|chart|range|distribution|symbol|edit-|ambox|question_book/i;

/** Artworks and old prints are left out unless they were asked for. */
const ARTWORK =
  /painting|portrait|engraving|drawing|sketch|miniature|lithograph|woodcut|fresco|manuscript|expedition|stamp|coin\b|mughal art/i;

/** The same file at two sizes, or its "edited" copy, is one picture. */
export function sameShot(url: string): string {
  let name = url.split("?")[0]!.split("/").pop() ?? url;
  try {
    name = decodeURIComponent(name);
  } catch {
    /* Kept as it is. */
  }
  return name
    .toLowerCase()
    .replace(/^\d+px-/, "")
    .replace(/\.\w+$/, "")
    .replace(/[_ ()-]*(edited|edit\d*|cropped|crop)\)?/g, "")
    .replace(/\W|_/g, "");
}

interface Article {
  title: string;
  lead?: string | undefined;
  file: string;
}

async function articles(query: string): Promise<Article[]> {
  const data = await getJson(
    "https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=15&redirects=1" +
      `&gsrsearch=${encodeURIComponent(query)}&prop=pageimages&piprop=thumbnail|name&pithumbsize=960&pilicense=free`,
  );
  return (Object.values(data["query"]?.["pages"] ?? {}) as Json[])
    .sort((a, b) => a["index"] - b["index"])
    .map((p) => ({
      title: String(p["title"]),
      lead: p["thumbnail"]?.["source"],
      file: String(p["pageimage"] ?? ""),
    }))
    .filter((p) => !/disambiguation/i.test(p.title));
}

/** The pictures inside one article, in the order they appear. */
async function gallery(title: string): Promise<Found[]> {
  const data = await getJson(
    `https://en.wikipedia.org/api/rest_v1/page/media-list/${encodeURIComponent(title.replace(/ /g, "_"))}`,
  );
  return ((data["items"] ?? []) as Json[]).flatMap((item) => {
    const file = String(item["title"] ?? "");
    let url = String(item["srcset"]?.[0]?.["src"] ?? "");
    if (url.startsWith("//")) url = `https:${url}`;
    if (item["type"] !== "image" || !item["showInGallery"] || !url || NOT_A_PHOTO.test(file))
      return [];
    const caption =
      plain(item["caption"]?.["text"]) || file.replace(/^File:|\.\w+$/g, "").replace(/_/g, " ");
    return [{ url, caption: `${caption.slice(0, 90)} · Wikipedia` }];
  });
}

async function wikipedia(query: string, count: number): Promise<Found[]> {
  const list = await articles(query);
  const main = list[0];
  if (!main) return [];
  const lead = (a: Article): Found[] =>
    a.lead && !NOT_A_PHOTO.test(a.file) ? [{ url: a.lead, caption: `${a.title} · Wikipedia` }] : [];
  const found = lead(main);
  if (found.length >= count) return found;
  // Kinds of the thing asked for ("Blue whale" for "whale") before the rest of the main article.
  const wanted = query.toLowerCase();
  for (const a of list.slice(1))
    if (a.title.toLowerCase().endsWith(` ${wanted}`) && !/ (of|in|the) /i.test(a.title))
      found.push(...lead(a));
  if (found.length < count) {
    const inside = await gallery(main.title).catch(() => []);
    // Those that name the subject come first.
    const named = (f: Found) => (f.caption.toLowerCase().includes(wanted) ? 0 : 1);
    found.push(
      ...inside
        .filter((f) => ARTWORK.test(wanted) || !ARTWORK.test(f.caption + f.url))
        .sort((a, b) => named(a) - named(b)),
    );
  }
  return found;
}

async function openverse(query: string, count: number): Promise<Found[]> {
  const data = await getJson(
    `https://api.openverse.org/v1/images/?mature=false&category=photograph&page_size=${Math.min(20, count * 3)}&q=${encodeURIComponent(query)}`,
  );
  const words = query.toLowerCase().split(/\s+/);
  return ((data["results"] ?? []) as Json[])
    .filter((r) => !r["mature"] && words.some((w) => String(r["title"]).toLowerCase().includes(w)))
    .map((r) => ({
      url: String(r["thumbnail"] || r["url"]),
      caption: [
        plain(r["title"]),
        plain(r["creator"]),
        `CC ${r["license"]}`.toUpperCase(),
        "Openverse",
      ]
        .filter(Boolean)
        .join(" · "),
    }));
}

export async function searchImages(text: string, count: number): Promise<Found[]> {
  const query = searchWords(text);
  if (!allowedSearch(text))
    throw Error("Safe search is always on, so Vellum does not look for that.");
  // Ask for spares: some files cannot be downloaded.
  const spare = count + 4;
  let found: Found[];
  if (hasImageKey()) found = await brave(query, spare);
  else {
    found = await wikipedia(query, spare).catch(() => []);
    if (found.length < spare) found.push(...(await openverse(query, spare).catch(() => [])));
  }
  const seen = new Set<string>();
  return found.filter((f) => {
    const shot = sameShot(f.url);
    return allowedSearch(f.caption) && !seen.has(shot) && !!seen.add(shot);
  });
}

/** Smaller copies keep notes and chats light. */
async function asData(file: File): Promise<string> {
  const read = (blob: Blob) =>
    new Promise<string>((done, fail) => {
      const reader = new FileReader();
      reader.onload = () => done(String(reader.result));
      reader.onerror = () => fail(reader.error);
      reader.readAsDataURL(blob);
    });
  if (file.size < 200_000 || typeof createImageBitmap !== "function") return read(file);
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1000 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.82);
}

type Wanted = Extract<BlockSpec, { type: "image" }>;

/** Downloads the pictures for every image block of a reply. Blocks with none are left out. */
export async function resolveImages(
  operations: Operation[],
  onStep: (step: string) => void = () => {},
): Promise<{ operations: Operation[]; problems: string[] }> {
  const problems: string[] = [];
  const fill = async (spec: Wanted): Promise<Wanted | null> => {
    if (spec.images?.length) return spec;
    const count = spec.count ?? 1;
    let wanted: Found[] = (spec.urls ?? []).map((url) => ({
      url,
      caption: url.split("/")[2] ?? "",
    }));
    if (!wanted.length && spec.search) {
      onStep(`Searching online for pictures of “${searchWords(spec.search)}”`);
      try {
        wanted = await searchImages(spec.search, count);
      } catch (error) {
        problems.push(error instanceof Error ? error.message : String(error));
        return null;
      }
    }
    const images: { src: string; caption: string }[] = [];
    for (const item of wanted) {
      if (images.length >= Math.max(count, spec.urls?.length ?? 0)) break;
      try {
        images.push({ src: await asData(await fetchImageOnce(item.url)), caption: item.caption });
      } catch {
        /* Try the next one. */
      }
    }
    if (!images.length) {
      problems.push(`No picture could be downloaded for “${spec.search ?? spec.urls?.[0]}”.`);
      return null;
    }
    return { ...spec, images };
  };
  const out: Operation[] = [];
  for (const op of operations) {
    if (!("blocks" in op) || !op.blocks.some((b) => b.type === "image")) {
      out.push(op);
      continue;
    }
    const blocks: BlockSpec[] = [];
    for (const spec of op.blocks) {
      const ready = spec.type === "image" ? await fill(spec) : spec;
      if (ready) blocks.push(ready);
    }
    if (blocks.length) out.push({ ...op, blocks } as Operation);
  }
  return { operations: out, problems };
}
