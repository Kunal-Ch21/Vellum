'use client';
import { useEffect, useRef, useState, type DragEvent } from 'react';
import { ChevronDown, ChevronRight, Folder, FileText, Plus, MoreHorizontal, Trash2, Inbox, GripVertical, BookOpen, FlaskConical } from 'lucide-react';
import type { Folder as FolderType, Note } from '@/lib/types';
import { ordered, descendants, type Placement } from '@/lib/organization';
export type LibraryItem={kind:'note'|'folder';id:string};
type DropTarget=LibraryItem&{edge:'before'|'after'|'inside'};
interface Props{
  folders:FolderType[];notes:Note[];activeId:string;filter:string;collapsed:string[];
  onCollapsed:(update:(current:string[])=>string[])=>void;
  onSelect:(id:string)=>void;onNewNote:(folder:string)=>void;onNewFolder:(parent?:string)=>void;
  onMenu:(item:LibraryItem,x:number,y:number)=>void;onTrash:(note:Note)=>void;
  onMove:(item:LibraryItem,destination:string,placement:Placement,anchor?:string)=>void;
}
interface TreeState extends Props{
  dragging:LibraryItem|null;over:DropTarget|null;
  start:(event:DragEvent,item:LibraryItem)=>void;end:()=>void;
  hover:(event:DragEvent,target:DropTarget)=>void;drop:(event:DragEvent,destination:string,placement:Placement,anchor?:string)=>void;
}
function NoteRow({note:n,tree}:{note:Note;tree:TreeState}){
  const Icon=n.icon==='flask'?FlaskConical:n.icon==='book'?BookOpen:FileText;
  const edge=tree.over?.kind==='note'&&tree.over.id===n.id?tree.over.edge:undefined;
  return <div data-note-id={n.id} data-drop={edge} className={`note-row ${tree.activeId===n.id?'is-active':''} ${tree.dragging?.id===n.id?'is-dragging':''}`} draggable onDragStart={event=>tree.start(event,{kind:'note',id:n.id})} onDragEnd={tree.end} onDragOver={event=>{if(tree.dragging?.kind==='note')tree.hover(event,{kind:'note',id:n.id,edge:event.clientY<event.currentTarget.getBoundingClientRect().top+event.currentTarget.offsetHeight/2?'before':'after'});}} onDrop={event=>{if(tree.dragging?.kind==='note')tree.drop(event,n.folder,edge==='before'?'before':'after',n.id);}}>
    <button className={`note-nav nested-note ${tree.activeId===n.id?'active':''}`} aria-current={tree.activeId===n.id?'page':undefined} onClick={()=>tree.onSelect(n.id)}><Icon size={15}/><span>{n.title}</span></button>
    <div className="note-row-actions"><button title={`More actions for ${n.title}`} aria-label={`More actions for ${n.title}`} onClick={event=>{const box=event.currentTarget.getBoundingClientRect();tree.onMenu({kind:'note',id:n.id},box.right+6,box.top);}}><MoreHorizontal size={15}/></button><button className="note-trash" title={`Move ${n.title} to trash`} aria-label={`Move ${n.title} to trash`} onClick={()=>tree.onTrash(n)}><Trash2 size={14}/></button></div>
  </div>;
}
function FolderBranch({folder:f,tree,depth=0}:{folder:FolderType;tree:TreeState;depth?:number}){
  const closed=tree.collapsed.includes(f.id);
  const notes=ordered(tree.notes.filter(note=>!note.deletedAt&&note.folder===f.id&&(tree.filter==='all'||(tree.filter==='pinned'&&note.pinned)||note.tags.includes(tree.filter))));
  const children=ordered(tree.folders.filter(folder=>folder.parent===f.id));
  const edge=tree.over?.kind==='folder'&&tree.over.id===f.id?tree.over.edge:undefined;
  return <div className="folder-branch" style={{marginLeft:depth?8:0}}>
    <div className={`folder-nav ${tree.dragging?.id===f.id?'is-dragging':''}`} data-folder-id={f.id} data-drop={edge} draggable onDragStart={event=>tree.start(event,{kind:'folder',id:f.id})} onDragEnd={tree.end} onDragOver={event=>{
      const box=event.currentTarget.getBoundingClientRect(),ratio=(event.clientY-box.top)/box.height;
      tree.hover(event,{kind:'folder',id:f.id,edge:tree.dragging?.kind==='note'?'inside':ratio<.25?'before':ratio>.75?'after':'inside'});
    }} onDrop={event=>tree.drop(event,edge==='before'||edge==='after'?f.parent??'':f.id,edge==='before'?'before':edge==='after'?'after':'bottom',edge==='inside'?undefined:f.id)}>
      <button aria-expanded={!closed} onClick={()=>tree.onCollapsed(current=>current.includes(f.id)?current.filter(id=>id!==f.id):[...current,f.id])}>{closed?<ChevronRight size={12}/>:<ChevronDown size={12}/>}<Folder size={15}/><span>{f.name}</span><small>{notes.length}</small></button>
      <div className="folder-row-actions"><button className="folder-add" title="Add nested folder" aria-label={`Add subfolder to ${f.name}`} onClick={()=>tree.onNewFolder(f.id)}><Plus size={13}/></button><button title={`More actions for folder ${f.name}`} aria-label={`More actions for folder ${f.name}`} onClick={event=>{const box=event.currentTarget.getBoundingClientRect();tree.onMenu({kind:'folder',id:f.id},box.right+6,box.top);}}><MoreHorizontal size={15}/></button></div>
    </div>
    {!closed&&<div className="folder-children">{notes.map(note=><NoteRow key={note.id} note={note} tree={tree}/>)}{children.map(folder=><FolderBranch key={folder.id} folder={folder} tree={tree} depth={depth+1}/>)}{!notes.length&&!children.length&&<button className="empty-folder" onClick={()=>tree.onNewNote(f.id)}><Plus size={12}/>New note here</button>}</div>}
  </div>;
}
export default function LibraryTree(props:Props){
  const [dragging,setDragging]=useState<LibraryItem|null>(null),[over,setOver]=useState<DropTarget|null>(null);
  const source=useRef<LibraryItem|null>(null);
  const end=()=>{source.current=null;setDragging(null);setOver(null);};
  const valid=(target:DropTarget)=>{
    const item=source.current;if(!item||item.id===target.id)return false;
    if(item.kind==='folder'){
      if(target.kind==='note')return false;
      const folder=props.folders.find(folder=>folder.id===target.id);
      const parent=target.edge==='inside'?target.id:folder?.parent;
      if(parent&&descendants(props.folders,item.id).has(parent))return false;
    }
    return true;
  };
  useEffect(()=>{if(!over||over.edge!=='inside'||over.id==='')return;const timer=setTimeout(()=>props.onCollapsed(current=>current.filter(id=>id!==over.id)),650);return()=>clearTimeout(timer);},[over?.id,over?.edge]);
  const tree:TreeState={...props,dragging,over,end,
    start:(event,item)=>{if((event.target as HTMLElement).closest('.note-row-actions,.folder-row-actions')){event.preventDefault();return;}event.stopPropagation();source.current=item;event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('application/x-vellum-library',JSON.stringify(item));event.dataTransfer.setData('text/plain',item.kind==='note'?props.notes.find(note=>note.id===item.id)?.title??'Note':props.folders.find(folder=>folder.id===item.id)?.name??'Folder');setDragging(item);},
    hover:(event,target)=>{event.stopPropagation();if(!valid(target)){event.dataTransfer.dropEffect='none';setOver(null);return;}event.preventDefault();event.dataTransfer.dropEffect='move';setOver(current=>current?.id===target.id&&current.edge===target.edge?current:target);},
    drop:(event,destination,placement,anchor)=>{event.preventDefault();event.stopPropagation();const item=source.current;if(item&&over&&valid(over))props.onMove(item,destination,placement,anchor);end();},
  };
  const rootNotes=ordered(props.notes.filter(note=>!note.deletedAt&&(!note.folder||!props.folders.some(folder=>folder.id===note.folder))&&(props.filter==='all'||(props.filter==='pinned'&&note.pinned)||note.tags.includes(props.filter))));
  return <div className={`folders ${dragging?'library-dragging':''}`} onDragLeave={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node))setOver(null);}}>
    <div className="library-root-drop" data-library-root data-drop={over?.id===''?'inside':undefined} onDragOver={event=>tree.hover(event,{kind:'folder',id:'',edge:'inside'})} onDrop={event=>tree.drop(event,'','bottom')}><Inbox size={14}/><span>{dragging?.kind==='folder'?'Move to top level':'Unfiled notes'}</span>{!!dragging&&<span className="drop-here">Drop here</span>}</div>
    {rootNotes.map(note=><NoteRow key={note.id} note={note} tree={tree}/>)}
    {ordered(props.folders.filter(folder=>!folder.parent)).map(folder=><FolderBranch key={folder.id} folder={folder} tree={tree}/>)}
    {dragging&&<div className="library-drag-hint" role="status"><GripVertical size={14}/>Drop between rows to reorder, or on a folder to move inside.</div>}
  </div>;
}
