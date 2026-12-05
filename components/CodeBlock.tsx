'use client';
import Select from './Select';
import { NodeViewWrapper, NodeViewContent, type NodeViewProps } from '@tiptap/react';
import { Copy, Check, Code2 } from 'lucide-react';
import { useState } from 'react';
import { useStudio } from './StudioContext';
export default function CodeBlock({ node, updateAttributes }: NodeViewProps) {
  const [copied, setCopied] = useState(false);
  const { mode } = useStudio();
  return (
    <NodeViewWrapper className="code-block">
      <div className="code-header" contentEditable={false}>
        <span>
          <Code2 size={14} />
          <Select
            aria-label="Code language"
            value={node.attrs.language || 'auto'}
            disabled={mode === 'readonly'}
            onChange={(e) =>
              updateAttributes({ language: e.target.value === 'auto' ? null : e.target.value })
            }
          >
            {[
              'auto',
              'python',
              'javascript',
              'typescript',
              'html',
              'css',
              'json',
              'sql',
              'bash',
              'cpp',
              'java',
              'rust',
            ].map((l) => (
              <option key={l}>{l}</option>
            ))}
          </Select>
        </span>
        <button
          title="Copy code"
          onClick={async () => {
            await navigator.clipboard.writeText(node.textContent);
            setCopied(true);
            setTimeout(() => setCopied(false), 1600);
          }}
        >
          {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? 'Copied' : 'Copy code'}
        </button>
      </div>
      <div className="code-body">
        <div className="line-numbers" contentEditable={false}>
          {node.textContent.split('\n').map((_, i) => (
            <span key={i}>{i + 1}</span>
          ))}
        </div>
        <pre>
          <NodeViewContent as="code" className={`language-${node.attrs.language || 'auto'}`} />
        </pre>
      </div>
      <div className="code-bottom" contentEditable={false}>
        <i /> {node.attrs.language || 'Auto-detect'}
        <span>UTF-8</span>
      </div>
    </NodeViewWrapper>
  );
}
