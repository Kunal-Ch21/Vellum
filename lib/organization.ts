import type { Folder, Note } from './types';
export type Placement = 'top' | 'bottom' | 'before' | 'after';
export function ordered<T extends { order?: number }>(items: T[]): T[] {
  return items.map((item,index)=>({item,index})).sort((a,b)=>(a.item.order??a.index)-(b.item.order??b.index)||a.index-b.index).map(entry=>entry.item);
}
export function descendants(folders: Folder[], id: string): Set<string> {
  const found=new Set([id]);
  let changed=true;
  while(changed){changed=false;for(const folder of folders)if(folder.parent&&found.has(folder.parent)&&!found.has(folder.id)){found.add(folder.id);changed=true;}}
  return found;
}
export function folderPath(folders: Folder[], id: string): string {
  const names:string[]=[],seen=new Set<string>();
  let current=folders.find(folder=>folder.id===id);
  while(current&&!seen.has(current.id)){seen.add(current.id);names.unshift(current.name);current=folders.find(folder=>folder.id===current?.parent);}
  return names.join(' / ');
}
function insert<T extends { id: string }>(siblings:T[],item:T,placement:Placement,anchor?:string):T[]{
  const next=[...siblings];
  const index=anchor?next.findIndex(sibling=>sibling.id===anchor):-1;
  if(placement==='top')next.unshift(item);
  else if((placement==='before'||placement==='after')&&index>=0)next.splice(index+(placement==='after'?1:0),0,item);
  else next.push(item);
  return next;
}
export function moveNote(notes: Note[], id: string, destination: string, placement: Placement='bottom', anchor?: string): Note[] {
  const item=notes.find(note=>note.id===id&&!note.deletedAt);if(!item||anchor===id)return notes;
  const siblings=ordered(notes.filter(note=>note.id!==id&&!note.deletedAt&&note.folder===destination));
  const sequence=insert(siblings,{...item,folder:destination,updatedAt:Date.now()},placement,anchor);
  const updates=new Map(sequence.map((note,order)=>[note.id,{...note,order}]));
  return notes.map(note=>updates.get(note.id)??note);
}
export function moveFolder(folders: Folder[], id:string, destination:string|undefined, placement:Placement='bottom', anchor?:string):Folder[]{
  const item=folders.find(folder=>folder.id===id);if(!item||anchor===id)return folders;
  if(destination&&!folders.some(folder=>folder.id===destination))throw new Error('That folder no longer exists.');
  if(destination&&descendants(folders,id).has(destination))throw new Error('A folder cannot be moved into itself or one of its subfolders.');
  const siblings=ordered(folders.filter(folder=>folder.id!==id&&(folder.parent??'')===(destination??'')));
  const sequence=insert(siblings,{...item,parent:destination||undefined},placement,anchor);
  const updates=new Map(sequence.map((folder,order)=>[folder.id,{...folder,order}]));
  return folders.map(folder=>updates.get(folder.id)??folder);
}
export function removeFolder(folders:Folder[],notes:Note[],id:string):{folders:Folder[];notes:Note[]}{
  const target=folders.find(folder=>folder.id===id);if(!target)return{folders,notes};
  let nextFolders=folders;
  for(const child of ordered(folders.filter(folder=>folder.parent===id)))nextFolders=moveFolder(nextFolders,child.id,target.parent,'bottom');
  let nextNotes=notes;
  for(const note of ordered(notes.filter(note=>note.folder===id&&!note.deletedAt)))nextNotes=moveNote(nextNotes,note.id,target.parent??'','bottom');
  // Trashed notes must still restore to a valid destination after the folder is removed.
  nextNotes=nextNotes.map(note=>note.folder===id?{...note,folder:target.parent??''}:note);
  return{folders:nextFolders.filter(folder=>folder.id!==id),notes:nextNotes};
}
