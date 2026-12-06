import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeVlm, readVlm, VlmReader } from '../lib/vlmBinary';
import { evaluateCell, compileExpression } from '../lib/formulas';
import { sanitizeCSS } from '../lib/cssSanitizer';
import { seedNotes } from '../lib/seed';

test('formulas: range aggregates, arithmetic, references, and cycles', () => {
  const rows = [
    ['1', '2'],
    ['3', '4'],
    ['=SUM(A1:B2)', '=AVERAGE(A1:B2)'],
    ['=MIN(A1:B2)', '=MAX(A1:B2)'],
    ['=COUNT(A1:B2)', '=A1+B2*2'],
    ['=A6', ''],
  ];
  assert.equal(evaluateCell(rows, 2, 0), 10);
  assert.equal(evaluateCell(rows, 2, 1), 2.5);
  assert.equal(evaluateCell(rows, 3, 0), 1);
  assert.equal(evaluateCell(rows, 3, 1), 4);
  assert.equal(evaluateCell(rows, 4, 0), 4);
  assert.equal(evaluateCell(rows, 4, 1), 9);
  assert.equal(evaluateCell(rows, 5, 0), '#CYCLE!');
});
test('math expressions are mathematical only', () => {
  assert.equal(compileExpression('y = a * x^2')(3, 2), 18);
  assert.equal(compileExpression('sin(x) * x')(0, 1), 0);
  assert.throws(() => compileExpression('import("evil")'));
  assert.throws(() => compileExpression('a = 5'));
});
test('CSS selectors are scoped; unsafe styles are rejected', () => {
  const css = sanitizeCSS(
    'h2, p:hover { color: red; } @media (min-width: 600px) { p { font-size: 20px; } }',
  );
  assert.match(css, /\.vellum-theme-scope h2/);
  assert.match(css, /\.vellum-theme-scope\s+p:hover/);
  assert.throws(() => sanitizeCSS('@import "https://example.org/evil.css";'));
  assert.throws(() => sanitizeCSS('p { background: u/**/rl(https://example.org/x); }'));
  assert.throws(() => sanitizeCSS('p { width: expression(alert(1)); }'));
  assert.throws(() => sanitizeCSS('p { position: fixed; }'));
  assert.throws(() => sanitizeCSS('@font-face { src: "https://example.org/x"; }'));
});
test('VLM round trip, binary deduplication, and lazy assets', async () => {
  const note = structuredClone(seedNotes[0]);
  const bytes = new Uint8Array([1, 2, 3, 255, 0, 90]);
  note.assets = [
    { id: 'a', name: 'one.bin', mime: 'application/octet-stream', image: false, bytes },
    { id: 'b', name: 'two.bin', mime: 'application/octet-stream', image: false, bytes },
  ];
  const binary = await writeVlm(note);
  assert.deepEqual([...binary.slice(0, 8)], [86, 76, 77, 48, 49, 1, 0, 0]);
  const reader = await VlmReader.open(new Blob([binary]));
  assert.equal(reader.assetCount, 2);
  assert.equal(reader.note.assets.length, 0);
  const back = await reader.materialize();
  assert.equal(back.content, note.content);
  assert.equal(back.assets.length, 2);
  assert.deepEqual(back.assets[0].bytes, bytes);
  const tail = new DataView(binary.buffer, binary.length - 24);
  const offset = Number(tail.getBigUint64(0, true));
  const length = Number(tail.getBigUint64(8, true));
  const index = JSON.parse(new TextDecoder().decode(binary.slice(offset, offset + length)));
  assert.equal(Object.keys(index.assets).length, 1);
});
test('VLM rejects invalid magic, offsets, and checksum corruption', async () => {
  await assert.rejects(() => readVlm(new Blob(['not a note'])));
  const binary = await writeVlm(structuredClone(seedNotes[0]));
  const head = binary.slice();
  head[0] = 0;
  await assert.rejects(() => VlmReader.open(new Blob([head])), /magic/);
  const corrupt = binary.slice();
  corrupt[20] ^= 255;
  await assert.rejects(() => VlmReader.open(new Blob([corrupt])), /checksum/);
  const badOffset = binary.slice();
  new DataView(badOffset.buffer).setBigUint64(badOffset.length - 24, 1n, true);
  await assert.rejects(() => VlmReader.open(new Blob([badOffset])), /boundaries/);
});
test('VLM validates attachment hashes before importing', async () => {
  const note = structuredClone(seedNotes[0]);
  note.assets = [
    {
      id: 'x',
      name: 'x.bin',
      mime: 'application/octet-stream',
      image: false,
      bytes: new Uint8Array([90, 91, 92]),
    },
  ];
  const binary = await writeVlm(note);
  const tail = new DataView(binary.buffer, binary.length - 24);
  const offset = Number(tail.getBigUint64(0, true));
  const index = JSON.parse(new TextDecoder().decode(binary.slice(offset, binary.length - 24)));
  const asset = Object.values(index.assets)[0] as { offset: number };
  binary[asset.offset] = 0;
  const reader = await VlmReader.open(new Blob([binary]));
  assert.equal(reader.note.title, note.title);
  await assert.rejects(() => reader.materialize(), /checksum/i);
});
test('VLM stores image bytes only once and rehydrates Markdown references', async () => {
  const note = structuredClone(seedNotes[0]);
  note.assets = [
    {
      id: 'img',
      name: 'pixel.png',
      mime: 'image/png',
      image: true,
      bytes: new Uint8Array([1, 2, 3]),
    },
  ];
  note.content = '![pixel](data:image/png;base64,AQID)\n\n![again](data:image/png;base64,AQID)';
  const bytes = await writeVlm(note);
  const reader = await VlmReader.open(new Blob([bytes]));
  assert.ok(!reader.note.content.includes('data:image'));
  assert.match(reader.note.content, /vellum-asset:img/);
  const restored = await reader.materialize();
  assert.equal(restored.content, note.content);
});
test('safe importing retains heavy attachments lazily in the original Blob', async () => {
  const { importVlm, resolveAsset } = await import('../lib/vlmBinary');
  const note = structuredClone(seedNotes[0]);
  const data = new Uint8Array(1024 * 1024).fill(42);
  note.assets = [
    { id: 'heavy', name: 'large.bin', mime: 'application/octet-stream', image: false, bytes: data },
  ];
  const binary = await writeVlm(note);
  const imported = await importVlm(new Blob([binary]));
  assert.equal(imported.assets[0].bytes.length, 0);
  assert.equal(imported.assets[0].lazy, true);
  assert.ok(imported.container instanceof Blob);
  assert.deepEqual((await resolveAsset(imported, imported.assets[0])).bytes, data);
  const roundTrip = await readVlm(new Blob([await writeVlm(imported)]));
  assert.deepEqual(roundTrip.assets[0].bytes, data);
});

test('keyboard shortcuts match exact modifiers, shifted digits, and context menu keys', async () => {
  const { matchesShortcut, shortcuts } = await import('../lib/shortcuts');
  const key = (patch: Record<string, unknown>) =>
    ({
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      shiftKey: false,
      key: '',
      code: '',
      ...patch,
    }) as KeyboardEvent;
  assert.equal(matchesShortcut(key({ ctrlKey: true, key: 'k', code: 'KeyK' }), 'Mod+K'), true);
  assert.equal(matchesShortcut(key({ metaKey: true, key: 'k', code: 'KeyK' }), 'Mod+K'), true);
  assert.equal(
    matchesShortcut(key({ ctrlKey: true, altKey: true, key: 'k', code: 'KeyK' }), 'Mod+K'),
    false,
  );
  assert.equal(
    matchesShortcut(
      key({ ctrlKey: true, shiftKey: true, key: '!', code: 'Digit1' }),
      'Mod+Shift+1',
    ),
    true,
  );
  assert.equal(
    matchesShortcut(key({ shiftKey: true, key: 'F10', code: 'F10' }), 'Shift+F10'),
    true,
  );
  assert.equal(matchesShortcut(key({ ctrlKey: true, key: '/', code: 'Slash' }), 'Mod+/'), true);
  assert.equal(new Set(shortcuts.map((s) => s.keys)).size, shortcuts.length);
  assert.ok(shortcuts.length >= 45);
});

test('custom shortcuts: capture, resolve, unassign, and report every duplicate', async () => {
  const { eventToShortcut, resolveShortcuts, shortcutConflicts, matchesShortcut } = await import('../lib/shortcuts');
  const event = (patch: Record<string, unknown>) => ({ctrlKey:false,metaKey:false,altKey:false,shiftKey:false,key:'',code:'',...patch}) as KeyboardEvent;
  assert.equal(eventToShortcut(event({ctrlKey:true,altKey:true,key:'b',code:'KeyB'})),'Mod+Alt+B');
  assert.equal(eventToShortcut(event({metaKey:true,shiftKey:true,key:'+',code:'Equal'})),'Mod+Shift+=');
  assert.equal(eventToShortcut(event({key:'a',code:'KeyA'})),null);
  assert.equal(eventToShortcut(event({key:'F8',code:'F8'})),'F8');
  assert.equal(eventToShortcut(event({key:'Escape',code:'Escape'})),null);
  assert.equal(eventToShortcut(event({ctrlKey:true,key:' ',code:'Space'})),'Mod+Space');
  assert.equal(matchesShortcut(event({ctrlKey:true,shiftKey:true,key:'+',code:'Equal'}),'Mod+Shift+='),true);
  assert.equal(matchesShortcut(event({key:'a'}),''),false);
  const bindings=resolveShortcuts({'format:bold':'Mod+K',search:'Mod+K',new:'Mod+K',focus:''});
  assert.equal(bindings.find(binding=>binding.id==='focus')?.keys,'');
  const conflicts=shortcutConflicts(bindings);
  assert.equal(conflicts.length,1);
  assert.equal(conflicts[0].length,3);
  assert.deepEqual(shortcutConflicts(resolveShortcuts({})),[]);
});

test('library organization: note moves and relative ordering do not change content', async () => {
  const {moveNote,ordered}=await import('../lib/organization');
  const notes=seedNotes.slice(0,3).map((note,index)=>({...structuredClone(note),id:`n${index}`,folder:index<2?'a':'b'}));
  let moved=moveNote(notes,'n0','b','top');
  assert.deepEqual(ordered(moved.filter(note=>note.folder==='b')).map(note=>note.id),['n0','n2']);
  assert.equal(moved.find(note=>note.id==='n0')?.content,notes[0].content);
  moved=moveNote(moved,'n2','b','before','n0');
  assert.deepEqual(ordered(moved.filter(note=>note.folder==='b')).map(note=>note.id),['n2','n0']);
  moved=moveNote(moved,'n2','','bottom');
  assert.equal(moved.find(note=>note.id==='n2')?.folder,'');
  assert.equal(notes[0].folder,'a');
});

test('library organization: folder nesting, boundaries, cycles, and safe removal',async()=>{
  const {moveFolder,removeFolder,ordered,descendants,folderPath}=await import('../lib/organization');
  let folders=[{id:'a',name:'Alpha',parent:undefined},{id:'b',name:'Beta',parent:undefined},{id:'c',name:'Child',parent:'a'},{id:'d',name:'Deep',parent:'c'}];
  assert.deepEqual([...descendants(folders,'a')].sort(),['a','c','d']);
  assert.equal(folderPath(folders,'d'),'Alpha / Child / Deep');
  assert.throws(()=>moveFolder(folders,'a','d'),/itself|subfolder/);
  assert.throws(()=>moveFolder(folders,'a','a'),/itself|subfolder/);
  assert.throws(()=>moveFolder(folders,'a','missing'),/no longer exists/);
  folders=moveFolder(folders,'b',undefined,'top') as typeof folders;
  assert.deepEqual(ordered(folders.filter(folder=>!folder.parent)).map(folder=>folder.id),['b','a']);
  folders=moveFolder(folders,'c','b') as typeof folders;
  assert.equal(folderPath(folders,'d'),'Beta / Child / Deep');
  const notes=seedNotes.slice(0,2).map((note,index)=>({...structuredClone(note),id:`n${index}`,folder:'b',deletedAt:index?Date.now():undefined}));
  const result=removeFolder(folders,notes,'b');
  assert.ok(!result.folders.some(folder=>folder.id==='b'));
  assert.equal(result.folders.find(folder=>folder.id==='c')?.parent,undefined);
  assert.equal(result.folders.find(folder=>folder.id==='d')?.parent,'c');
  assert.equal(result.notes.length,2);
  assert.ok(result.notes.every(note=>note.folder===''));
  assert.equal(result.notes[1].deletedAt,notes[1].deletedAt);
  assert.equal(result.notes[0].content,notes[0].content);
});

test('spreadsheet helpers: rectangular paste and relative/absolute fill references',async()=>{
 const {pasteCells,translateFormula,cellRange}=await import('../lib/spreadsheet');
 assert.deepEqual(cellRange([3,4],[1,2]),{top:1,bottom:3,left:2,right:4});
 assert.equal(translateFormula('=SUM(A1:$B$3)+C$2+$D4',2,1),'=SUM(B3:$B$3)+D$2+$D6');
 assert.equal(translateFormula('=A1',-1,0),'=#REF!');
 const pasted=pasteCells([['1']],['A'],[1,1],[['2','3'],['4','5']]);
 assert.equal(pasted.rows.length,3);assert.equal(pasted.headers.length,3);assert.equal(pasted.rows[2][2],'5');
 assert.throws(()=>pasteCells([['']],['A'],[1000,0],[['1']]),/10,000/);
});
test('expanded formulas stay restricted and graph angles support degrees',()=>{
 const rows=[['1.234','=ROUND(A1,2)','=SQRT(16)','=ABS(-5)','=FLOOR(2.9)','=CEIL(2.1)']];
 assert.equal(evaluateCell(rows,0,1),1.23);assert.equal(evaluateCell(rows,0,2),4);assert.equal(evaluateCell(rows,0,3),5);assert.equal(evaluateCell(rows,0,4),2);assert.equal(evaluateCell(rows,0,5),3);
 assert.equal(evaluateCell([['=import("x")']],0,0),'#ERROR!');
 assert.equal(evaluateCell([['=a=1']],0,0),'#ERROR!');
 assert.ok(Math.abs(compileExpression('sin(x)',true)(90,1)-1)<1e-10);
});
