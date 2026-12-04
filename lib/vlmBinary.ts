import { compressSync, Decompress, strToU8, strFromU8 } from 'fflate';
import type { Note, Asset } from './types';
const MAGIC = new Uint8Array([86, 76, 77, 48, 49, 1, 0, 0]);
const FOOTER = strToU8('VLMXREF1');
interface Entry {
  offset: number;
  length: number;
  hash: string;
}
interface AssetRef {
  id: string;
  name: string;
  mime: string;
  image: boolean;
  hash: string;
}
interface Index {
  version: 1;
  stream: Entry;
  assets: Record<string, Entry>;
  refs: AssetRef[];
}
export async function sha256(bytes: Uint8Array): Promise<string> {
  return [
    ...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes.slice().buffer as ArrayBuffer)),
  ]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
export function assetDataURL(asset: Asset) {
  let binary = '';
  const bytes = new Uint8Array(asset.bytes);
  for (let i = 0; i < bytes.length; i += 8192)
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return `data:${asset.mime};base64,${btoa(binary)}`;
}
export async function writeVlm(note: Note): Promise<Uint8Array> {
  const resolvedAssets: Asset[] = [];
  for (const asset of note.assets) resolvedAssets.push(await resolveAsset(note, asset));
  note = { ...note, assets: resolvedAssets };
  const parts: Uint8Array[] = [MAGIC];
  let offset = 8;
  let content = note.content;
  for (const asset of note.assets.filter((a) => a.image))
    content = content.split(assetDataURL(asset)).join(`vellum-asset:${asset.id}`);
  const stream = compressSync(
    strToU8(JSON.stringify({ ...note, content, assets: [], container: undefined })),
  );
  const streamEntry = { offset, length: stream.length, hash: await sha256(stream) };
  parts.push(stream);
  offset += stream.length;
  const assets: Record<string, Entry> = {};
  const refs: AssetRef[] = [];
  for (const a of note.assets) {
    const bytes = new Uint8Array(a.bytes);
    const hash = await sha256(bytes);
    refs.push({ id: a.id, name: a.name, mime: a.mime, image: a.image, hash });
    if (!assets[hash]) {
      assets[hash] = { offset, length: bytes.length, hash };
      parts.push(bytes);
      offset += bytes.length;
    }
  }
  const index: Index = { version: 1, stream: streamEntry, assets, refs };
  const indexBytes = strToU8(JSON.stringify(index));
  const tail = new Uint8Array(24);
  const view = new DataView(tail.buffer);
  view.setBigUint64(0, BigInt(offset), true);
  view.setBigUint64(8, BigInt(indexBytes.length), true);
  tail.set(FOOTER, 16);
  parts.push(indexBytes, tail);
  const out = new Uint8Array(offset + indexBytes.length + 24);
  let pos = 0;
  for (const p of parts) {
    out.set(p, pos);
    pos += p.length;
  }
  return out;
}
export class VlmReader {
  private constructor(
    private blob: Blob,
    private index: Index,
    public note: Note,
  ) {}
  static async open(blob: Blob): Promise<VlmReader> {
    if (blob.size < 32) throw Error('Not a Vellum file: incomplete header.');
    const head = new Uint8Array(await blob.slice(0, 8).arrayBuffer());
    if (!MAGIC.every((v, i) => head[i] === v))
      throw Error('Invalid Vellum magic bytes or unsupported version.');
    const tail = await blob.slice(-24).arrayBuffer();
    const t = new Uint8Array(tail);
    if (!FOOTER.every((v, i) => t[16 + i] === v))
      throw Error('Missing Vellum cross-reference footer.');
    const dv = new DataView(tail);
    const offset = Number(dv.getBigUint64(0, true)),
      length = Number(dv.getBigUint64(8, true));
    if (
      !Number.isSafeInteger(offset) ||
      !Number.isSafeInteger(length) ||
      offset < 8 ||
      length <= 0 ||
      length > 16 * 1024 * 1024 ||
      offset + length !== blob.size - 24
    )
      throw Error('Invalid cross-reference boundaries.');
    const index = JSON.parse(await blob.slice(offset, offset + length).text()) as Index;
    if (
      index.version !== 1 ||
      !index.stream ||
      !index.assets ||
      !Array.isArray(index.refs) ||
      index.refs.length > 10000
    )
      throw Error('Invalid cross-reference structure.');
    if (index.stream.length > 20 * 1024 * 1024)
      throw Error('Compressed note stream exceeds 20 MB.');
    const entries = [index.stream, ...Object.values(index.assets)].sort(
      (a, b) => a.offset - b.offset,
    );
    let end = 8;
    for (const entry of entries) {
      if (
        !Number.isSafeInteger(entry.offset) ||
        !Number.isSafeInteger(entry.length) ||
        entry.offset < end ||
        entry.length < 0 ||
        entry.offset + entry.length > offset ||
        !/^[a-f0-9]{64}$/.test(entry.hash)
      )
        throw Error('Invalid or overlapping byte offsets.');
      end = entry.offset + entry.length;
    }
    for (const [hash, entry] of Object.entries(index.assets))
      if (hash !== entry.hash) throw Error('Inconsistent asset index.');
    for (const ref of index.refs)
      if (
        typeof ref.id !== 'string' ||
        typeof ref.name !== 'string' ||
        typeof ref.mime !== 'string' ||
        !index.assets[ref.hash]
      )
        throw Error('Invalid asset reference.');
    const stream = new Uint8Array(
      await blob
        .slice(index.stream.offset, index.stream.offset + index.stream.length)
        .arrayBuffer(),
    );
    if ((await sha256(stream)) !== index.stream.hash) throw Error('Note stream checksum mismatch.');
    // Stream decompression in small compressed chunks; reject before retaining oversized output.
    let total = 0;
    const chunks: Uint8Array[] = [];
    const decoder = new Decompress((chunk) => {
      total += chunk.length;
      if (total > 20 * 1024 * 1024) throw Error('Note stream exceeds 20 MB.');
      chunks.push(chunk);
    });
    for (let i = 0; i < stream.length; i += 512)
      decoder.push(stream.subarray(i, i + 512), i + 512 >= stream.length);
    const unpacked = new Uint8Array(total);
    let writeAt = 0;
    for (const chunk of chunks) {
      unpacked.set(chunk, writeAt);
      writeAt += chunk.length;
    }
    const note = JSON.parse(strFromU8(unpacked)) as Note;
    if (
      typeof note.id !== 'string' ||
      typeof note.title !== 'string' ||
      typeof note.content !== 'string' ||
      !Array.isArray(note.tables) ||
      !Array.isArray(note.tags) ||
      !note.graph ||
      !Array.isArray(note.graph.equations)
    )
      throw Error('Invalid note document.');
    validateDocument(note);
    note.assets = [];
    note.container = undefined;
    return new VlmReader(blob, index, note);
  }
  async getAsset(id: string): Promise<Asset> {
    const ref = this.index.refs.find((a) => a.id === id);
    if (!ref) throw Error('Unknown asset');
    const e = this.index.assets[ref.hash];
    const bytes = new Uint8Array(
      await this.blob.slice(e.offset, e.offset + e.length).arrayBuffer(),
    );
    if ((await sha256(bytes)) !== e.hash) throw Error(`Checksum mismatch: ${ref.name}`);
    return { ...ref, bytes };
  }
  async validateAll(): Promise<void> {
    for (const e of Object.values(this.index.assets)) {
      const b = new Uint8Array(await this.blob.slice(e.offset, e.offset + e.length).arrayBuffer());
      if ((await sha256(b)) !== e.hash) throw Error('Attachment checksum mismatch.');
    }
  }
  async materialize(): Promise<Note> {
    await this.validateAll();
    const assets = await Promise.all(this.index.refs.map((a) => this.getAsset(a.id)));
    let content = this.note.content;
    for (const asset of assets.filter((a) => a.image))
      content = content.split(`vellum-asset:${asset.id}`).join(assetDataURL(asset));
    return { ...this.note, content, assets };
  }
  get assetCount() {
    return this.index.refs.length;
  }
  listAssets(): Asset[] {
    return this.index.refs.map((ref) => ({
      ...ref,
      bytes: new Uint8Array(),
      lazy: true,
      size: this.index.assets[ref.hash].length,
    }));
  }
}
export async function readVlm(blob: Blob) {
  return (await VlmReader.open(blob)).materialize();
}

function validateDocument(note: Note) {
  if (
    note.title.length > 1000 ||
    note.content.length > 20 * 1024 * 1024 ||
    typeof note.folder !== 'string' ||
    !Array.isArray(note.tags) ||
    note.tags.length > 200 ||
    !note.tags.every((t) => typeof t === 'string' && t.length <= 200)
  )
    throw Error('Invalid note metadata.');
  if (
    note.tables.length > 100 ||
    !note.tables.every(
      (t) =>
        t &&
        typeof t.id === 'string' &&
        typeof t.name === 'string' &&
        Array.isArray(t.headers) &&
        t.headers.length <= 100 &&
        t.headers.every((h) => typeof h === 'string') &&
        Array.isArray(t.rows) &&
        t.rows.length <= 10000 &&
        t.rows.every(
          (r) =>
            Array.isArray(r) &&
            r.length <= 100 &&
            r.every((c) => typeof c === 'string' && c.length <= 10000),
        ),
    )
  )
    throw Error('Invalid table structure.');
  if (
    !Number.isFinite(note.graph.a) ||
    note.graph.equations.length > 100 ||
    !note.graph.equations.every(
      (e) =>
        e &&
        typeof e.id === 'string' &&
        typeof e.expression === 'string' &&
        e.expression.length < 1000 &&
        typeof e.color === 'string' &&
        /^#[0-9a-f]{3,8}$/i.test(e.color) &&
        typeof e.visible === 'boolean',
    )
  )
    throw Error('Invalid graph structure.');
  note.updatedAt = Number.isFinite(note.updatedAt) ? note.updatedAt : Date.now();
  note.pinned = !!note.pinned;
  note.graphOpen = !!note.graphOpen;
  note.icon = typeof note.icon === 'string' ? note.icon : 'note';
}
export async function resolveAsset(note: Note, asset: Asset): Promise<Asset> {
  if (!asset.lazy) return asset;
  if (!note.container) throw Error('Original Vellum container is unavailable.');
  const reader = await VlmReader.open(note.container);
  return reader.getAsset(asset.id);
}
/** Validate every checksum sequentially, but retain heavy attachments as Blob-backed references. */
export async function importVlm(blob: Blob): Promise<Note> {
  const reader = await VlmReader.open(blob);
  await reader.validateAll();
  const note = { ...reader.note, assets: reader.listAssets(), container: blob };
  for (let i = 0; i < note.assets.length; i++) {
    const asset = note.assets[i];
    if (asset.image) {
      const loaded = await reader.getAsset(asset.id);
      note.assets[i] = loaded;
      note.content = note.content.split(`vellum-asset:${asset.id}`).join(assetDataURL(loaded));
    }
  }
  return note;
}
