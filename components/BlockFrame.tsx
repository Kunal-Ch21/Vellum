'use client';
import {useRef,useState} from 'react';
import {NodeViewWrapper,type NodeViewProps} from '@tiptap/react';
import {NodeSelection} from '@tiptap/pm/state';
import {GripVertical,ArrowUp,ArrowDown,Trash2,Expand,Scaling} from 'lucide-react';
import {useStudio} from './StudioContext';
let draggingBlock:{editor:NodeViewProps['editor'];pos:number}|null=null;
export default function BlockFrame({children,kind,...props}:NodeViewProps&{children:React.ReactNode;kind:'table'|'chart'|'graph'}){
  const {mode}=useStudio(),readonly=mode==='readonly';
  const wrapper=useRef<HTMLDivElement>(null),resize=useRef<{x:number;y:number;width:number;height:number;parent:number}|null>(null);
  const [size,setSize]=useState<{width:number;height:number}|null>(null);
  const width=size?.width??Number(props.node.attrs.width??100),height=size?.height??Number(props.node.attrs.height??320);
  const move=(direction:-1|1)=>{
    const pos=props.getPos();if(typeof pos!=='number')return;
    const $pos=props.editor.state.doc.resolve(pos),index=$pos.index(),parent=$pos.parent;
    const adjacent=index+direction;if(adjacent<0||adjacent>=parent.childCount)return;
    const sibling=parent.child(adjacent),target=direction===-1?pos-sibling.nodeSize:pos+sibling.nodeSize;
    const tr=props.editor.state.tr.delete(pos,pos+props.node.nodeSize).insert(target,props.node);
    tr.setSelection(NodeSelection.create(tr.doc,target));props.editor.view.dispatch(tr);props.editor.view.focus();
  };
  return <NodeViewWrapper ref={wrapper} className={`${kind==='graph'?'embedded-graph':'data-block'} ${kind}-block block-frame`} contentEditable={false} onDragOver={(event:React.DragEvent)=>{if(!readonly&&draggingBlock?.editor===props.editor){event.preventDefault();event.dataTransfer.dropEffect='move';}}} onDrop={(event:React.DragEvent)=>{const source=draggingBlock,pos=props.getPos();if(readonly||source?.editor!==props.editor||typeof pos!=='number')return;event.preventDefault();event.stopPropagation();draggingBlock=null;if(source.pos===pos)return;const node=props.editor.state.doc.nodeAt(source.pos);if(!node)return;const box=wrapper.current!.getBoundingClientRect();let target=pos+(event.clientY>box.top+box.height/2?props.node.nodeSize:0);if(source.pos<target)target-=node.nodeSize;const tr=props.editor.state.tr.delete(source.pos,source.pos+node.nodeSize).insert(target,node);tr.setSelection(NodeSelection.create(tr.doc,target));props.editor.view.dispatch(tr);props.editor.view.focus();}} style={{width:`${Math.max(35,Math.min(100,width))}%`,'--block-height':`${height}px`}}>
    {!readonly&&<div className="block-frame-tools" aria-label={`${kind} block controls`}><span className="block-drag-handle" role="button" tabIndex={0} data-drag-handle draggable onDragStart={()=>{const pos=props.getPos();if(typeof pos==='number')draggingBlock={editor:props.editor,pos};}} onDragEnd={()=>{draggingBlock=null;}} title={`Drag ${kind} block`} aria-label={`Drag ${kind} block`}><GripVertical size={15}/></span><span className="block-kind-label">{kind}</span><button title={`Move ${kind} block up`} onClick={()=>move(-1)}><ArrowUp size={14}/></button><button title={`Move ${kind} block down`} onClick={()=>move(1)}><ArrowDown size={14}/></button><button title={`Full width ${kind} block`} onClick={()=>props.updateAttributes({width:100})}><Expand size={14}/></button><button className="danger" title={`Delete ${kind} block`} onClick={()=>props.deleteNode()}><Trash2 size={14}/></button></div>}
    {children}
    {!readonly&&<button className="block-resize-handle" title={`Resize ${kind} block`} aria-label={`Resize ${kind} block`} onPointerDown={event=>{event.preventDefault();event.currentTarget.setPointerCapture(event.pointerId);const box=wrapper.current!.getBoundingClientRect();resize.current={x:event.clientX,y:event.clientY,width,height,parent:box.width/(width/100)};}} onPointerMove={event=>{const start=resize.current;if(!start)return;setSize({width:Math.max(35,Math.min(100,start.width+(event.clientX-start.x)/start.parent*100)),height:Math.max(220,Math.min(700,start.height+event.clientY-start.y))});}} onPointerUp={()=>{if(resize.current&&size)props.updateAttributes(size);resize.current=null;setSize(null);}} onPointerCancel={()=>{resize.current=null;setSize(null);}}><Scaling size={14}/></button>}
  </NodeViewWrapper>;
}
