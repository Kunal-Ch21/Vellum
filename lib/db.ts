import Dexie, { type EntityTable } from 'dexie';
import type { Note, Snapshot, Folder } from './types';
class VellumDB extends Dexie {
  notes!: EntityTable<Note, 'id'>;
  snapshots!: EntityTable<Snapshot, 'id'>;
  folders!: EntityTable<Folder, 'id'>;
  constructor() {
    super('vellum-studio');
    this.version(1).stores({
      notes: 'id,folder,updatedAt,deletedAt',
      snapshots: '++id,noteId,createdAt',
      folders: 'id,parent',
    });
  }
}
export const db = new VellumDB();
export async function pruneTrash() {
  const expired = (await db.notes.toArray()).filter(
    (n) => n.deletedAt && n.deletedAt < Date.now() - 30 * 86400000,
  );
  for (const n of expired) {
    await db.notes.delete(n.id);
    await db.snapshots.where('noteId').equals(n.id).delete();
  }
}

// Keep folder deletion/reparenting and its affected notes in the same transaction.
export async function persistLibrary(notes: Note[], folders: Folder[]) {
  await db.transaction('rw', db.notes, db.folders, async () => {
    await db.notes.bulkPut(notes);
    await db.folders.clear();
    if(folders.length) await db.folders.bulkPut(folders);
  });
}
