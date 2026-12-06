'use client';
import BlockFrame from './BlockFrame';
import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import { useStudio } from './StudioContext';
import Graph from './Graph';
import { resolveAsset } from '@/lib/vlmBinary';
export {default as TableBlock} from './SpreadsheetBlock';
export {default as ChartBlock} from './ChartBlock';
export function GraphBlock(props:NodeViewProps){return <BlockFrame {...props} kind="graph"><Graph embedded/></BlockFrame>;}
export function AttachmentBlock({ node }: NodeViewProps) {
  const { note, notify } = useStudio();
  const asset = note.assets.find((a) => a.id === node.attrs.id);
  return (
    <NodeViewWrapper className="attachment-card" contentEditable={false}>
      <span>↳</span>
      <div>
        <strong>{asset?.name ?? node.attrs.name ?? 'Attachment'}</strong>
        <small>
          {asset
            ? `${((asset.size ?? asset.bytes.length) / 1024).toFixed(1)} KB · Stored locally`
            : 'File reference · binary not included'}
        </small>
      </div>
      <button
        className="secondary-button"
        onClick={async () => {
          if (!asset) {
            notify('This is a file reference; binary data was not included.');
            return;
          }
          const loaded = await resolveAsset(note, asset);
          const a = document.createElement('a');
          a.href = URL.createObjectURL(
            new Blob([new Uint8Array(loaded.bytes)], { type: asset.mime }),
          );
          a.download = asset.name;
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        }}
      >
        Download
      </button>
    </NodeViewWrapper>
  );
}
