'use client';
import Select from './Select';
import {useDialog} from './DialogProvider';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  useEditor,
  EditorContent,
  ReactNodeViewRenderer,
  NodeViewWrapper,
  NodeViewContent,
  type ReactNodeViewProps,
} from '@tiptap/react';
import { Node, mergeAttributes } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import Image from '@tiptap/extension-image';
import Link from '@tiptap/extension-link';
import Underline from '@tiptap/extension-underline';
import { Markdown } from 'tiptap-markdown';
import { common, createLowlight } from 'lowlight';
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  Code2,
  List,
  ListOrdered,
  ListTodo,
  Quote,
  Heading1,
  Heading2,
  Heading3,
  Table2,
  ChartNoAxesColumnIncreasing,
  Waves,
  Paperclip,
  Minus,
  Image as ImageIcon,
  ChevronDown,
  ChevronRight,
  Undo2,
  Redo2,
  Link2,
  X,
  ArrowDown,
  ArrowUp,
  Search,
  Check,
  AlignLeft,
  Type,
  TextQuote,
  Plus,
} from 'lucide-react';
import { TableBlock, ChartBlock, GraphBlock, AttachmentBlock } from './DataBlocks';
import CodeBlock from './CodeBlock';
import { useStudio } from './StudioContext';
import type { Note } from '@/lib/types';
import type { Editor as EditorType } from '@tiptap/core';
const lowlight = createLowlight(common);
const hydrateWiki = (md: string) =>
  md.replace(
    /\[\[([^\]\n]+)\]\](?!\()/g,
    (_, title: string) => `[[${title}]](#wiki:${encodeURIComponent(title)})`,
  );
function ToggleView() {
  const [open, setOpen] = useState(true);
  return (
    <NodeViewWrapper className="toggle-block">
      <button contentEditable={false} onClick={() => setOpen(!open)}>
        {open ? <ChevronDown size={15} /> : <ChevronRight size={15} />} Toggle notes
      </button>
      <div hidden={!open}>
        <NodeViewContent />
      </div>
    </NodeViewWrapper>
  );
}
function block(name: string, type: string, component: React.ComponentType<ReactNodeViewProps>) {
  return Node.create({
    name,
    group: 'block',
    atom: true,
    draggable: true,
    addAttributes() {
      return {
        id: { default: '', parseHTML: (el) => el.getAttribute('data-id') },
        chart: { default: 'bar', parseHTML: (el) => el.getAttribute('data-chart') },
        name: { default: 'Attachment', parseHTML: (el) => el.getAttribute('data-name') },
        width: {default:100,parseHTML:el=>Number(el.getAttribute('data-width')??100)},
        height: {default:320,parseHTML:el=>Number(el.getAttribute('data-height')??320)},
        config: {default:'{}',parseHTML:el=>el.getAttribute('data-config')??'{}'},
      };
    },
    parseHTML() {
      return [{ tag: `div[data-type="${type}"]` }];
    },
    renderHTML({ HTMLAttributes }) {
      return [
        'div',
        mergeAttributes({
          'data-type': type,
          'data-id': HTMLAttributes.id,
          'data-chart': HTMLAttributes.chart,
          'data-name': HTMLAttributes.name,
          'data-width': HTMLAttributes.width,
          'data-height': HTMLAttributes.height,
          'data-config': HTMLAttributes.config,
        }),
      ];
    },
    addNodeView() {
      return ReactNodeViewRenderer(component);
    },
    addStorage() {
      return {
        markdown: {
          serialize(
            state: { write: (s: string) => void; closeBlock: (n: unknown) => void },
            node: { attrs: Record<string, string> },
          ) {
            const esc = (s: string) =>
              String(s).replace(
                /[&"<>]/g,
                (c) => ({ '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' })[c]!,
              );
            state.write(
              `<div data-type="${type}" data-id="${esc(node.attrs.id)}" data-chart="${esc(node.attrs.chart)}" data-name="${esc(node.attrs.name)}" data-width="${esc(node.attrs.width??'100')}" data-height="${esc(node.attrs.height??'320')}" data-config="${esc(node.attrs.config??'{}')}"></div>`,
            );
            state.closeBlock(node);
          },
          parse: {},
        },
      };
    },
  });
}
export const getMarkdown = (editor: EditorType) =>
  (editor.storage.markdown.getMarkdown() as string).replace(
    /\[(?:\\.|[^\]])*\]\(#wiki:([^)]+)\)/g,
    (_, encoded: string) => `[${decodeURIComponent(encoded)}](#wiki:${encoded})`,
  );
const commands = [
  {id:'link',label:'Link to note',description:'Find and link another note',icon:Link2},
  {id:'web-link',label:'Web link',description:'Insert a web address',icon:Link2},
  { id: 'h1', label: 'Heading 1', description: 'A big idea starts here', icon: Heading1 },
  { id: 'h2', label: 'Heading 2', description: 'Give your thoughts structure', icon: Heading2 },
  { id: 'h3', label: 'Heading 3', description: 'A little more detail', icon: Heading3 },
  { id: 'code', label: 'Code block', description: 'Syntax-highlighted, any language', icon: Code2 },
  {
    id: 'table',
    label: 'Smart table',
    description: 'Data, formulas, and possibilities',
    icon: Table2,
  },
  {
    id: 'chart',
    label: 'Live chart',
    description: 'Let your data tell a story',
    icon: ChartNoAxesColumnIncreasing,
  },
  { id: 'graph', label: 'Math graph', description: 'Explore an interactive function', icon: Waves },
  { id: 'callout', label: 'Callout', description: 'Make something stand out', icon: Quote },
  { id: 'toggle', label: 'Toggle list', description: 'A little room for more', icon: ChevronRight },
  { id: 'checklist', label: 'Checklist', description: 'One small step at a time', icon: ListTodo },
  {
    id: 'image',
    label: 'Image',
    description: 'A picture is worth a thousand words',
    icon: ImageIcon,
  },
  {
    id: 'file',
    label: 'File attachment',
    description: 'Keep everything together',
    icon: Paperclip,
  },
  { id: 'divider', label: 'Divider', description: 'A quiet pause between ideas', icon: Minus },
];
export default function Editor({
  notes,
  onOutline,
  onStats,
  findOpen,
  setFindOpen,
  onEditor,
  toolbarOpen,
  onToolbarToggle,
}: {
  notes: Note[];
  onOutline: (v: { text: string; level: number; pos: number }[]) => void;
  onStats: (words: number, chars: number) => void;
  findOpen: boolean;
  setFindOpen: (v: boolean) => void;
  onEditor: (e: EditorType | null) => void;
  toolbarOpen:boolean;
  onToolbarToggle:()=>void;
}) {
  const askDialog=useDialog();
  const studio = useStudio(),
    { note, mode, updateNote, notify, openNote } = studio;
  const ref = useRef(studio);
  ref.current = studio;
  const notesRef = useRef(notes);
  notesRef.current = notes;
  const [bubble, setBubble] = useState<{ left: number; top: number } | null>(null);
  const [insert, setInsert] = useState<{
      kind: 'slash' | 'wiki';
      from: number;
      to: number;
      query: string;
      x: number;
      y: number;
    } | null>(null),
    [active, setActive] = useState(0),
    [query, setQuery] = useState(''),
    [replace, setReplace] = useState(''),
    [matchIndex, setMatchIndex] = useState(0);
  const lastEmitted = useRef(note.content);
  const fileRef = useRef<HTMLInputElement>(null),
    imageRef = useRef<HTMLInputElement>(null);
  const extensions = useMemo(
    () => [
      StarterKit.configure({ codeBlock: false }),
      Underline,
      Placeholder.configure({
        placeholder: 'A thought, a question, a little curiosity… Type / for blocks.',
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      CodeBlockLowlight.extend({
        addNodeView() {
          return ReactNodeViewRenderer(CodeBlock);
        },
      }).configure({ lowlight, defaultLanguage: null }),
      Image.configure({ allowBase64: true }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: { rel: 'noopener noreferrer' },
        validate: (href) => /^(https?:|mailto:|#)/.test(href),
      }),
      Markdown.configure({ html: true, transformPastedText: true, transformCopiedText: true }),
      block('smartTable', 'smart-table', TableBlock),
      block('liveChart', 'live-chart', ChartBlock),
      block('mathGraph', 'math-graph', GraphBlock),
      block('attachment', 'attachment', AttachmentBlock),
      Node.create({
        name: 'toggle',
        group: 'block',
        content: 'block+',
        parseHTML() {
          return [{ tag: 'details' }];
        },
        renderHTML() {
          return ['details', { open: 'open' }, ['summary', {}, 'Toggle notes'], ['div', 0]];
        },
        addNodeView() {
          return ReactNodeViewRenderer(ToggleView);
        },
      }),
    ],
    [],
  );
  const editor = useEditor({
    extensions,
    content: hydrateWiki(note.content),
    immediatelyRender: false,
    editable: mode !== 'readonly',
    editorProps: {
      attributes: { class: 'vellum-prose', spellcheck: 'false' },
      handleClick(_view, _pos, event) {
        const target = (event.target as HTMLElement).closest('a');
        if (target?.getAttribute('href')?.startsWith('#wiki:')) {
          event.preventDefault();
          ref.current.openNote(decodeURIComponent(target.getAttribute('href')!.slice(6)));
          return true;
        }
        return false;
      },
    },
    onSelectionUpdate: ({ editor: e }) => {
      if (e.state.selection.empty || !e.isEditable || !e.view.hasFocus()) {
        setBubble(null);
        return;
      }
      const start = e.view.coordsAtPos(e.state.selection.from),
        end = e.view.coordsAtPos(e.state.selection.to);
      setBubble({
        left: Math.max(10, Math.min((start.left + end.left) / 2 - 90, window.innerWidth - 190)),
        top: Math.max(10, Math.min(start.top, end.top) - 43),
      });
    },
    onBlur: () => {
      setTimeout(() => setBubble(null), 150);
    },
    onUpdate: ({ editor: e }) => {
      const md = getMarkdown(e);
      lastEmitted.current = md;
      ref.current.updateNote({ content: md });
      refreshStats(e);
      const { from, $from } = e.state.selection;
      const text = $from.parent.textBetween(0, $from.parentOffset, '\n');
      const slash = text.match(/(?:^|\s)\/([^/\n]*)$/);
      const wiki = text.match(/(?:^|\s)\/link\s+([^\n]*)$/i);
      const found = wiki ?? slash;
      if (found) {
        const kind = wiki ? 'wiki' : 'slash';
        const length = found[1].length + (wiki ? 6 : 1);
        const coords = e.view.coordsAtPos(from);
        setInsert({
          kind,
          from: from - length,
          to: from,
          query: found[1],
          x: Math.max(12, Math.min(coords.left, window.innerWidth - 330)),
          y: Math.min(coords.bottom + 8, window.innerHeight - 340),
        });
        setActive(0);
      } else setInsert(null);
    },
  });
  function refreshStats(e: EditorType) {
    const text = e.getText();
    onStats(text.trim().split(/\s+/).filter(Boolean).length, text.length);
    const outline: { text: string; level: number; pos: number }[] = [];
    e.state.doc.descendants((n, pos) => {
      if (n.type.name === 'heading')
        outline.push({ text: n.textContent, level: n.attrs.level, pos });
    });
    onOutline(outline);
  }
  useEffect(() => {
    if (!editor) return;
    onEditor(editor);
    refreshStats(editor);
    return () => onEditor(null);
  }, [editor]);
  useEffect(() => {
    if (editor) {
      if (lastEmitted.current !== note.content) {
        lastEmitted.current = note.content;
        editor.commands.setContent(hydrateWiki(note.content), false);
        refreshStats(editor);
      }
    }
  }, [note.id, note.content, editor]);
  useEffect(() => {
    editor?.setEditable(mode !== 'readonly');
    if (mode === 'readonly') {
      setInsert(null);
      editor?.commands.blur();
    }
  }, [mode, editor]);
  const filtered = commands.filter((c) =>
    c.label.toLowerCase().includes(insert?.query.toLowerCase() ?? ''),
  );
  const wikiMatches = notes
    .filter(
      (n) => !n.deletedAt && n.title.toLowerCase().includes(insert?.query.toLowerCase() ?? ''),
    )
    .slice(0, 7);
  const run = (id: string) => {
    if (!editor || mode === 'readonly') return;
    if(id==='link'&&insert){editor.chain().focus().deleteRange({from:insert.from,to:insert.to}).insertContent('/link ').run();setActive(0);return;}
    if(id==='web-link'){if(insert)editor.chain().focus().deleteRange({from:insert.from,to:insert.to}).run();setInsert(null);window.dispatchEvent(new CustomEvent('vellum:editor-action',{detail:'format:link'}));return;}
    if (insert) editor.chain().focus().deleteRange({ from: insert.from, to: insert.to }).run();
    setInsert(null);
    const chain = editor.chain().focus();
    if (id === 'h1' || id === 'h2' || id === 'h3')
      chain.toggleHeading({ level: Number(id.slice(1)) as 1 | 2 | 3 }).run();
    if (id === 'code') chain.setCodeBlock({ language: 'python' }).run();
    if (id === 'callout') chain.toggleBlockquote().run();
    if (id === 'checklist') chain.toggleTaskList().run();
    if (id === 'divider') chain.setHorizontalRule().run();
    if (id === 'toggle')
      chain
        .insertContent({
          type: 'toggle',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Write something worth unfolding…' }],
            },
          ],
        })
        .run();
    if (id === 'table') {
      const t = {
        id: crypto.randomUUID(),
        name: `Table ${ref.current.note.tables.length + 1}`,
        headers: ['Label', 'Value', 'Notes'],
        rows: [
          ['A', '10', ''],
          ['B', '20', ''],
          ['C', '=SUM(B1:B2)', ''],
        ],
      };
      ref.current.updateNote({ tables: [...ref.current.note.tables, t] });
      chain
        .insertContent([{ type: 'smartTable', attrs: { id: t.id } }, { type: 'paragraph' }])
        .run();
    }
    if (id === 'chart')
      chain
        .insertContent([
          { type: 'liveChart', attrs: { id: ref.current.note.tables[0]?.id ?? '', chart: 'bar' } },
          { type: 'paragraph' },
        ])
        .run();
    if (id === 'graph') chain.insertContent([{ type: 'mathGraph' }, { type: 'paragraph' }]).run();
    if (id === 'image') imageRef.current?.click();
    if (id === 'file') fileRef.current?.click();
  };
  const openInsertMenu=()=>{
    if(!editor||!editor.isEditable)return;editor.commands.focus();const from=editor.state.selection.from;const coords=editor.view.coordsAtPos(from);
    setInsert({kind:'slash',from,to:from,query:'',x:Math.max(12,Math.min(coords.left,innerWidth-330)),y:Math.max(12,Math.min(coords.bottom+10,innerHeight-415))});setActive(0);
  };
  const insertWiki = (n: Note) => {
    if (!editor || !insert) return;
    editor
      .chain()
      .focus()
      .deleteRange({ from: insert.from, to: insert.to })
      .insertContent({
        type: 'text',
        text: n.title,
        marks: [{ type: 'link', attrs: { href: '#wiki:' + encodeURIComponent(n.title) } }],
      })
      .insertContent(' ')
      .run();
    setInsert(null);
  };
  useEffect(() => {
    if (!insert) return;
    const key = (e: KeyboardEvent) => {
      const count = insert.kind === 'slash' ? filtered.length : wikiMatches.length;
      if (e.key === 'Escape') {
        e.preventDefault();
        setInsert(null);
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        setActive((a) => (a + (e.key === 'ArrowDown' ? 1 : -1) + count) % Math.max(1, count));
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        if (insert.kind === 'slash' && filtered[active]) run(filtered[active].id);
        if (insert.kind === 'wiki' && wikiMatches[active]) insertWiki(wikiMatches[active]);
      }
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [insert, active, filtered, wikiMatches]);
  useEffect(()=>{
    const list=document.querySelector<HTMLElement>('.insert-menu-items'),item=list?.querySelector<HTMLElement>('button.active');
    if(!list||!item)return;
    if(item.offsetTop+item.offsetHeight>list.scrollTop+list.clientHeight)list.scrollTop=item.offsetTop+item.offsetHeight-list.clientHeight;
    else if(item.offsetTop<list.scrollTop)list.scrollTop=item.offsetTop;
  },[active,insert?.kind]);
  const upload = async (file: File | undefined, isImage: boolean) => {
    if (!file || !editor) return;
    if (file.size > 25 * 1024 * 1024) {
      notify('Please choose a file smaller than 25 MB.');
      return;
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const asset = {
      id: crypto.randomUUID(),
      name: file.name,
      mime: file.type,
      bytes,
      image: isImage,
    };
    ref.current.updateNote({ assets: [...ref.current.note.assets, asset] });
    if (isImage) {
      const data = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.readAsDataURL(file);
      });
      editor.chain().focus().setImage({ src: data, alt: file.name }).run();
    } else
      editor
        .chain()
        .focus()
        .insertContent([
          { type: 'attachment', attrs: { id: asset.id, name: asset.name } },
          { type: 'paragraph' },
        ])
        .run();
  };
  const matches = useMemo(() => {
    if (!editor || !query) return [];
    const result: { from: number; to: number }[] = [];
    editor.state.doc.descendants((n, pos) => {
      if (n.isText) {
        let from = 0;
        const text = (n.text ?? '').toLowerCase();
        while ((from = text.indexOf(query.toLowerCase(), from)) !== -1) {
          result.push({ from: pos + from, to: pos + from + query.length });
          from += query.length;
        }
      }
    });
    return result;
  }, [editor, note.content, query]);
  const go = (direction: number) => {
    if (!editor || !matches.length) return;
    const i = (matchIndex + direction + matches.length) % matches.length;
    setMatchIndex(i);
    editor.chain().setTextSelection(matches[i]).scrollIntoView().run();
  };
  useEffect(() => {
    const handle = async (event: Event) => {
      if (!editor) return;
      const id = (event as CustomEvent<string>).detail;
      if(id==='menu:insert'){openInsertMenu();return;}
      if (id.startsWith('insert:')) {
        run(id.slice(7));
        return;
      }
      const name = id.replace('format:', '');
      const { from, to } = editor.state.selection;
      if (name === 'copy' || name === 'cut') {
        const text = editor.state.doc.textBetween(from, to, '\n');
        if (!text) {
          notify('Select some text first.');
          return;
        }
        try {
          await navigator.clipboard.writeText(text);
          if (name === 'cut' && editor.isEditable)
            editor.chain().focus().deleteRange({ from, to }).run();
          notify(name === 'cut' ? 'Selection cut.' : 'Selection copied.');
        } catch {
          notify('Clipboard permission was denied. Use Ctrl/Cmd+C instead.');
        }
        return;
      }
      if (name === 'select-all') {
        editor.chain().focus().selectAll().run();
        return;
      }
      if (!editor.isEditable) return;
      if (name === 'paste') {
        try {
          const text = await navigator.clipboard.readText();
          if (text) editor.chain().focus().insertContent(text).run();
        } catch {
          notify('Use Ctrl/Cmd+V to paste, or grant clipboard permission.');
        }
        return;
      }
      const c = editor.chain().focus();
      switch (name) {
        case 'bold':
          c.toggleBold().run();
          break;
        case 'italic':
          c.toggleItalic().run();
          break;
        case 'underline':
          c.toggleUnderline().run();
          break;
        case 'strike':
          c.toggleStrike().run();
          break;
        case 'undo':
          c.undo().run();
          break;
        case 'redo':
        case 'redo-alt':
          c.redo().run();
          break;
        case 'paragraph':
          c.setParagraph().run();
          break;
        case 'bullet':
          c.toggleBulletList().run();
          break;
        case 'ordered':
          c.toggleOrderedList().run();
          break;
        case 'link': {
          const url=await askDialog({title:'Insert link',message:'Add a web address to the selected text.',inputLabel:'Web address',defaultValue:editor.getAttributes('link').href??'',placeholder:'https://example.com',confirmLabel:'Insert link',maxLength:2000,validate:value=>/^https?:\/\//i.test(value)?undefined:'Use a full http:// or https:// web address.'});
          if (url && /^https?:\/\//i.test(url))
            c.extendMarkRange('link').setLink({ href: url }).run();
          else if (url) notify('Please use an http:// or https:// link.');
          break;
        }
      }
    };
    window.addEventListener('vellum:editor-action', handle);
    return () => window.removeEventListener('vellum:editor-action', handle);
  });
  if (!editor)
    return (
      <div className="editor-loading">
        <i /> Preparing your space…
      </div>
    );
  const toolbarButton = (
    label: string,
    Icon: typeof Bold,
    action: () => void,
    isActive = false,
  ) => (
    <button
      key={label}
      className={`format-button ${isActive ? 'is-active' : ''}`}
      title={label}
      aria-label={label}
      onMouseDown={(e) => e.preventDefault()}
      onClick={action}
    >
      <Icon size={16} />
    </button>
  );
  return (
    <>
      {findOpen && (
        <div className="find-bar">
          <Search size={14} />
          <input
            autoFocus
            aria-label="Find in note"
            placeholder="Find in note…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setMatchIndex(0);
            }}
          />
          <span>
            {matches.length
              ? `${Math.min(matchIndex + 1, matches.length)}/${matches.length}`
              : '0/0'}
          </span>
          <button title="Previous match" onClick={() => go(-1)}>
            <ArrowUp size={14} />
          </button>
          <button title="Next match" onClick={() => go(1)}>
            <ArrowDown size={14} />
          </button>
          {mode !== 'readonly' && (
            <>
              <input
                aria-label="Replacement text"
                placeholder="Replace with…"
                value={replace}
                onChange={(e) => setReplace(e.target.value)}
              />
              <button
                onClick={() => {
                  const m = matches[matchIndex % matches.length];
                  if (m) editor.chain().insertContentAt(m, replace).run();
                }}
              >
                Replace
              </button>
              <button
                onClick={() => {
                  const tr = editor.state.tr;
                  [...matches].reverse().forEach((m) => tr.insertText(replace, m.from, m.to));
                  editor.view.dispatch(tr);
                }}
              >
                All
              </button>
            </>
          )}
          <button title="Close find" onClick={() => setFindOpen(false)}>
            <X size={14} />
          </button>
        </div>
      )}
      {toolbarOpen&&mode !== 'readonly' && mode !== 'raw' && (
        <div className="format-toolbar"><div className="format-panel-title"><span>Text formatting</span><button title="Close formatting" onClick={onToolbarToggle}><X size={17}/></button></div>
          <div className="format-main">
            <Select
              aria-label="Paragraph style"
              value={
                editor.isActive('heading', { level: 1 })
                  ? 'h1'
                  : editor.isActive('heading', { level: 2 })
                    ? 'h2'
                    : editor.isActive('heading', { level: 3 })
                      ? 'h3'
                      : 'p'
              }
              onChange={(e) =>
                e.target.value === 'p'
                  ? editor.chain().focus().setParagraph().run()
                  : run(e.target.value)
              }
            >
              <option value="p">Normal text</option>
              <option value="h1">Heading 1</option>
              <option value="h2">Heading 2</option>
              <option value="h3">Heading 3</option>
            </Select>
            <i className="toolbar-separator" />
            {toolbarButton(
              'Bold',
              Bold,
              () => {
                editor.chain().focus().toggleBold().run();
              },
              editor.isActive('bold'),
            )}
            {toolbarButton(
              'Italic',
              Italic,
              () => {
                editor.chain().focus().toggleItalic().run();
              },
              editor.isActive('italic'),
            )}
            {toolbarButton(
              'Underline',
              UnderlineIcon,
              () => {
                editor.chain().focus().toggleUnderline().run();
              },
              editor.isActive('underline'),
            )}
            {toolbarButton(
              'Strikethrough',
              Strikethrough,
              () => {
                editor.chain().focus().toggleStrike().run();
              },
              editor.isActive('strike'),
            )}
            <i className="toolbar-separator" />
            {toolbarButton(
              'Bullet list',
              List,
              () => {
                editor.chain().focus().toggleBulletList().run();
              },
              editor.isActive('bulletList'),
            )}
            {toolbarButton('Numbered list', ListOrdered, () => {
              editor.chain().focus().toggleOrderedList().run();
            })}
            {toolbarButton('Checklist', ListTodo, () => run('checklist'))}
            {toolbarButton('Quote', TextQuote, () => run('callout'))}
            <i className="toolbar-separator" />
            {toolbarButton('Insert link', Link2, async () => {
              const url=await askDialog({title:'Insert link',message:'Add a web address to the selected text.',inputLabel:'Web address',defaultValue:editor.getAttributes('link').href??'',placeholder:'https://example.com',confirmLabel:'Insert link',maxLength:2000,validate:value=>/^https?:\/\//i.test(value)?undefined:'Use a full http:// or https:// web address.'});
              if (url) {
                if (!/^https?:\/\//i.test(url)) {
                  notify('Please use an https:// or http:// link.');
                  return;
                }
                editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
              }
            })}
            {toolbarButton('Code block', Code2, () => run('code'))}
            {toolbarButton('Insert table', Table2, () => run('table'))}
            {toolbarButton('Attach file', Paperclip, () => run('file'))}
          </div>
          <div className="format-history">
            {toolbarButton('Undo', Undo2, () => {
              editor.chain().focus().undo().run();
            })}
            {toolbarButton('Redo', Redo2, () => {
              editor.chain().focus().redo().run();
            })}
          </div>
        </div>
      )}
      {mode!=='readonly'&&mode!=='raw'&&<div className="quick-toolbar" role="toolbar" aria-label="Note tools">
        <button title="Insert block" aria-label="Insert block" onMouseDown={e=>e.preventDefault()} onClick={openInsertMenu}><Plus size={22}/></button>
        <span/>
        <button title="Text formatting" aria-label="Text formatting" aria-expanded={toolbarOpen} className={toolbarOpen?'active':''} onMouseDown={e=>e.preventDefault()} onClick={onToolbarToggle}><span className="type-symbol">Aa</span></button>
        <button title="Checklist" aria-label="Checklist" onMouseDown={e=>e.preventDefault()} onClick={()=>run('checklist')}><ListTodo size={21}/></button>
        <button title="Undo" aria-label="Undo" onMouseDown={e=>e.preventDefault()} onClick={()=>editor.chain().focus().undo().run()}><Undo2 size={21}/></button>
      </div>}
      <div className={`editor-panes mode-${mode}`}>
        {(mode === 'raw' || mode === 'split') && (
          <div className="raw-pane">
            <div className="raw-pane-label">
              <Code2 size={13} /> MARKDOWN <span>Two-way sync</span>
            </div>
            <textarea
              spellCheck={false}
              aria-label="Raw Markdown editor"
              value={note.content}
              onChange={(e) => {
                lastEmitted.current = e.target.value;
                updateNote({ content: e.target.value });
                editor.commands.setContent(hydrateWiki(e.target.value), false);
                refreshStats(editor);
              }}
            />
          </div>
        )}
        <div className="formatted-pane" hidden={mode === 'raw'}>
          <EditorContent editor={editor} />
        </div>
      </div>
      {bubble && mode !== 'readonly' && mode !== 'raw' && (
        <div className="bubble-menu bubble-menu-floating" style={bubble}>
          {toolbarButton(
            'Bold',
            Bold,
            () => {
              editor.chain().focus().toggleBold().run();
            },
            editor.isActive('bold'),
          )}
          {toolbarButton(
            'Italic',
            Italic,
            () => {
              editor.chain().focus().toggleItalic().run();
            },
            editor.isActive('italic'),
          )}
          {toolbarButton('Underline', UnderlineIcon, () => {
            editor.chain().focus().toggleUnderline().run();
          })}
          {toolbarButton('Inline code', Code2, () => {
            editor.chain().focus().toggleCode().run();
          })}
          {toolbarButton('Highlight quote', Quote, () => run('callout'))}
        </div>
      )}
      {insert && mode !== 'readonly' && (
        <div className="insert-menu" style={{ left: insert.x, top: insert.y }}>
          <div className="insert-menu-title">
            {insert.kind === 'slash' ? 'ADD SOMETHING TO YOUR NOTE' : 'LINK TO A NOTE'}
            <kbd>esc</kbd>
          </div>
          <div className="insert-menu-items">
            {insert.kind === 'slash'
              ? filtered.map((c, i) => (
                  <button
                    key={c.id}
                    className={i === active ? 'active' : ''}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => run(c.id)}
                  >
                    <span className="insert-icon">
                      <c.icon size={18} />
                    </span>
                    <span>
                      <strong>{c.label}</strong>
                      <small>{c.description}</small>
                    </span>
                    {i === active && <kbd>↵</kbd>}
                  </button>
                ))
              : wikiMatches.map((n, i) => (
                  <button
                    key={n.id}
                    className={i === active ? 'active' : ''}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => insertWiki(n)}
                  >
                    <Link2 size={16} />
                    <strong>{n.title}</strong>
                  </button>
                ))}
            {!(insert.kind === 'slash' ? filtered.length : wikiMatches.length) && (
              <p className="empty-state">No matches. Keep exploring.</p>
            )}
          </div>
          <div className="insert-menu-footer">
            ↑ ↓ to navigate <span>↵ to insert</span>
          </div>
        </div>
      )}
      <input
        type="file"
        ref={fileRef}
        hidden
        onChange={(e) => {
          void upload(e.target.files?.[0], false);
          e.target.value = '';
        }}
      />
      <input
        type="file"
        ref={imageRef}
        hidden
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={(e) => {
          void upload(e.target.files?.[0], true);
          e.target.value = '';
        }}
      />
    </>
  );
}
