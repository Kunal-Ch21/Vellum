import { evaluate, parse } from 'mathjs';
export function columnLabel(index: number): string {
  let s = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26))
    s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}
export function evaluateCell(
  rows: string[][],
  row: number,
  col: number,
  visited = new Set<string>(),
): string | number {
  const raw = rows[row]?.[col] ?? '';
  if (!raw.startsWith('=')) return raw;
  const key = `${row}:${col}`;
  if (visited.has(key)) return '#CYCLE!';
  const seen = new Set(visited).add(key);
  const ref = (r: number, c: number): number => {
    const v = evaluateCell(rows, r, c, seen);
    if (String(v).startsWith('#')) throw new Error(String(v));
    return Number(v) || 0;
  };
  const address = (s: string) => {
    const m = s.match(/^([A-Z]+)(\d+)$/)!;
    let c = 0;
    for (const ch of m[1]) c = c * 26 + ch.charCodeAt(0) - 64;
    return { r: Number(m[2]) - 1, c: c - 1 };
  };
  try {
    let expr = raw
      .slice(1)
      .toUpperCase().replace(/\$/g,'')
      .replace(/(SUM|AVERAGE|MIN|MAX|COUNT)\(([^()]*)\)/g, (_, fn: string, args: string) => {
        const values: number[] = [];
        for (const item of args.split(',')) {
          const range = item.trim().split(':');
          if (range.length === 2) {
            const a = address(range[0]),
              b = address(range[1]);
            if ((b.r - a.r + 1) * (b.c - a.c + 1) > 10000) throw Error('Range too large');
            for (let r = a.r; r <= b.r; r++)
              for (let c = a.c; c <= b.c; c++) {
                if (fn === 'COUNT') {
                  const v = evaluateCell(rows, r, c, seen);
                  if (v !== '' && Number.isFinite(Number(v))) values.push(Number(v));
                } else values.push(ref(r, c));
              }
          } else if (/^[A-Z]+\d+$/.test(item.trim())) {
            const a = address(item.trim());
            values.push(ref(a.r, a.c));
          } else if (item.trim()) values.push(Number(item));
        }
        const sum = values.reduce((a, b) => a + b, 0);
        const result =
          fn === 'SUM'
            ? sum
            : fn === 'AVERAGE'
              ? sum / values.length
              : fn === 'MIN'
                ? Math.min(...values)
                : fn === 'MAX'
                  ? Math.max(...values)
                  : values.length;
        return String(result);
      })
      .replace(/\b([A-Z]+\d+)\b/g, (s) => {
        const a = address(s);
        return String(ref(a.r, a.c));
      });
    expr=expr.replace(/\b(ROUND|ABS|SQRT|FLOOR|CEIL)\b/g,name=>name.toLowerCase());
    const parsed=parse(expr);
    parsed.traverse(node=>{
      if(['AssignmentNode','FunctionAssignmentNode','BlockNode','AccessorNode','ObjectNode','ArrayNode','IndexNode'].includes(node.type))throw Error('Unsafe formula');
      if(node.type==='SymbolNode'&&!['round','abs','sqrt','floor','ceil','e','E'].includes(node.toString()))throw Error('Unknown formula function');
    });
    const value=parsed.compile().evaluate();
    return Number.isFinite(value) ? Math.round(value * 10000) / 10000 : '#ERROR!';
  } catch (e) {
    return String(e).includes('#CYCLE!') ? '#CYCLE!' : '#ERROR!';
  }
}
export function compileExpression(expression: string, degrees=false) {
  const clean = expression.replace(/^y\s*=\s*/i, '').replace(/π/g, 'pi');
  const node = parse(clean);
  node.traverse((n) => {
    if (
      [
        'AssignmentNode',
        'FunctionAssignmentNode',
        'BlockNode',
        'AccessorNode',
        'ObjectNode',
        'ArrayNode',
        'IndexNode',
      ].includes(n.type)
    )
      throw Error('Only mathematical expressions are supported');
    if (
      n.type === 'SymbolNode' &&
      ![
        'x',
        'a',
        'pi',
        'e',
        'sin',
        'cos',
        'tan',
        'sqrt',
        'abs',
        'log',
        'exp',
        'asin',
        'acos',
        'atan',
        'floor',
        'ceil',
        'pow',
      ].includes(n.toString())
    )
      throw Error('Use x, a, and standard math functions');
  });
  const compiled = node.compile();
  return (x: number, a: number) => {
    const angle=degrees?Math.PI/180:1;
    const n = compiled.evaluate({ x, a, sin:(n:number)=>Math.sin(n*angle),cos:(n:number)=>Math.cos(n*angle),tan:(n:number)=>Math.tan(n*angle),asin:(n:number)=>Math.asin(n)/angle,acos:(n:number)=>Math.acos(n)/angle,atan:(n:number)=>Math.atan(n)/angle });
    return typeof n === 'number' ? n : NaN;
  };
}
