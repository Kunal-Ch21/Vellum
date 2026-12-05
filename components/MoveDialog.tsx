'use client';
import { useState } from 'react';
import { Folder, Search, Check, CornerUpLeft, ArrowRight } from 'lucide-react';
import { Modal } from './Modals';
import Select from './Select';
import type { Folder as FolderType } from '@/lib/types';
import { descendants, folderPath, ordered, type Placement } from '@/lib/organization';
import type { LibraryItem } from './LibraryTree';
export default function MoveDialog({item,name,current,folders,onMove,onClose}:{item:LibraryItem;name:string;current:string;folders:FolderType[];onMove:(destination:string,placement:Placement)=>void;onClose:()=>void}){
  const [destination,setDestination]=useState(current),[position,setPosition]=useState<Placement>('bottom'),[query,setQuery]=useState('');
  const excluded=item.kind==='folder'?descendants(folders,item.id):new Set<string>();
  const options=[{id:'',name:item.kind==='folder'?'Top-level folders':'Unfiled notes'},...ordered(folders).filter(folder=>!excluded.has(folder.id)).map(folder=>({id:folder.id,name:folderPath(folders,folder.id)}))].filter(folder=>folder.name.toLowerCase().includes(query.toLowerCase()));
  return <Modal title={item.kind==='folder'?'Move folder':'Move note'} subtitle={`Choose a new home for “${name}”.`} onClose={onClose}>
    <div className="move-search search-field"><Search size={17}/><input autoFocus aria-label="Search destination folders" placeholder="Find a folder…" value={query} onChange={event=>setQuery(event.target.value)}/></div>
    <div className="move-destinations" role="radiogroup" aria-label="Destination folder" onKeyDown={event=>{
      if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;
      event.preventDefault();
      const index=options.findIndex(option=>option.id===destination);
      const next=event.key==='Home'?0:event.key==='End'?options.length-1:(index+(event.key==='ArrowUp'?-1:1)+options.length)%options.length;
      if(options[next]){setDestination(options[next].id);event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next]?.focus();}
    }}>{options.map(folder=><button role="radio" tabIndex={destination===folder.id||(!options.some(option=>option.id===destination)&&options[0]?.id===folder.id)?0:-1} aria-checked={destination===folder.id} className={destination===folder.id?'selected':''} key={folder.id} onClick={()=>setDestination(folder.id)}>{folder.id?<Folder size={19}/>:<CornerUpLeft size={19}/>}<span>{folder.name}{folder.id===current&&<small>Current location</small>}</span>{destination===folder.id&&<Check size={17}/>}</button>)}{!options.length&&<p className="empty-state">No matching folders.</p>}</div>
    <div className="move-position"><span>Place at</span><Select aria-label="Position in destination" value={position} onChange={event=>setPosition(event.target.value as Placement)}><option value="top">Top</option><option value="bottom">Bottom</option></Select></div>
    <div className="modal-footer"><span>{item.kind==='folder'?'Subfolders and notes move with this folder.':'Your note content stays unchanged.'}</span><button className="secondary-button" onClick={onClose}>Cancel</button><button className="primary-button" onClick={()=>{onMove(destination,position);onClose();}}>Move {item.kind}<ArrowRight size={15}/></button></div>
  </Modal>;
}
