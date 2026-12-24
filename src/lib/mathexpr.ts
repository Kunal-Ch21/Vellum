/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
/**
 * A small maths expression engine.
 *
 * Supports numbers, variables, + - * / % ^, comparisons, implicit
 * multiplication (2x, 3sin(x)), the usual functions, spreadsheet
 * aggregates (SUM, AVERAGE, …) and the "calculus" forms used by graphs:
 *
 *   sum(expr, k, a, b)        series / summation
 *   prod(expr, k, a, b)       product
 *   integral(expr[, a[, b]])  integral over the graph axis (0..x by default)
 *   integral(expr, x, a, b)   numeric integral (Simpson)
 *   deriv(expr[, order])      derivative at the current axis value
 *   deriv(expr, x, at[, n])   numeric derivative
 */

export type Lookup = (name: string) => number | undefined;

export type Node =
  | { k: "num"; v: number }
  | { k: "var"; name: string }
  | { k: "neg"; a: Node }
  | { k: "bin"; op: string; a: Node; b: Node }
  | { k: "call"; name: string; args: Node[] };

/* ---------------- tokenizer ---------------- */

type Tok = { t: "num" | "id" | "op"; v: string };

const OPS = [
  "<=",
  ">=",
  "==",
  "!=",
  "<>",
  "+",
  "-",
  "*",
  "/",
  "%",
  "^",
  "(",
  ")",
  ",",
  "<",
  ">",
  "=",
];

export class ExprError extends Error {}

const tokenize = (src: string): Tok[] => {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i]!;
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let j = i;
      while (j < src.length && /[0-9.]/.test(src[j]!)) j++;
      // scientific notation: 1e-3
      if (/[eE]/.test(src[j] ?? "") && /[0-9+-]/.test(src[j + 1] ?? "")) {
        j += 2;
        while (j < src.length && /[0-9]/.test(src[j]!)) j++;
      }
      const raw = src.slice(i, j);
      if (!Number.isFinite(Number(raw))) throw new ExprError(`Bad number "${raw}"`);
      out.push({ t: "num", v: raw });
      i = j;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < src.length && /[A-Za-z0-9_.]/.test(src[j]!)) j++;
      out.push({ t: "id", v: src.slice(i, j) });
      i = j;
      continue;
    }
    const op = OPS.find((o) => src.startsWith(o, i));
    if (!op) throw new ExprError(`Unexpected character "${ch}"`);
    out.push({ t: "op", v: op });
    i += op.length;
  }
  return out;
};

/* ---------------- parser ---------------- */

export const parse = (src: string): Node => {
  const toks = tokenize(src);
  let p = 0;
  const peek = () => toks[p];
  const eat = (v: string) => {
    if (toks[p]?.t === "op" && toks[p]!.v === v) {
      p++;
      return true;
    }
    return false;
  };
  const expect = (v: string) => {
    if (!eat(v)) throw new ExprError(`Expected "${v}"`);
  };

  const parseExpr = (): Node => parseCompare();

  const parseCompare = (): Node => {
    let a = parseAdd();
    for (;;) {
      const t = peek();
      if (t?.t === "op" && ["<", ">", "<=", ">=", "==", "=", "!=", "<>"].includes(t.v)) {
        p++;
        a = { k: "bin", op: t.v, a, b: parseAdd() };
      } else return a;
    }
  };

  const parseAdd = (): Node => {
    let a = parseMul();
    for (;;) {
      const t = peek();
      if (t?.t === "op" && (t.v === "+" || t.v === "-")) {
        p++;
        a = { k: "bin", op: t.v, a, b: parseMul() };
      } else return a;
    }
  };

  const startsPrimary = (t: Tok | undefined) =>
    !!t && (t.t === "num" || t.t === "id" || (t.t === "op" && t.v === "("));

  const parseMul = (): Node => {
    let a = parseUnary();
    for (;;) {
      const t = peek();
      if (t?.t === "op" && (t.v === "*" || t.v === "/" || t.v === "%")) {
        p++;
        a = { k: "bin", op: t.v, a, b: parseUnary() };
      } else if (startsPrimary(t)) {
        // implicit multiplication: 2x, 3(x+1), 2sin(x)
        a = { k: "bin", op: "*", a, b: parseUnary() };
      } else return a;
    }
  };

  const parseUnary = (): Node => {
    if (eat("-")) return { k: "neg", a: parseUnary() };
    if (eat("+")) return parseUnary();
    return parsePow();
  };

  const parsePow = (): Node => {
    const base = parsePrimary();
    if (eat("^")) return { k: "bin", op: "^", a: base, b: parseUnary() };
    return base;
  };

  const parsePrimary = (): Node => {
    const t = peek();
    if (!t) throw new ExprError("Unexpected end of expression");
    if (t.t === "num") {
      p++;
      return { k: "num", v: Number(t.v) };
    }
    if (t.t === "id") {
      p++;
      if (peek()?.t === "op" && peek()!.v === "(") {
        p++;
        const args: Node[] = [];
        if (!eat(")")) {
          do {
            args.push(parseExpr());
          } while (eat(","));
          expect(")");
        }
        return { k: "call", name: t.v, args };
      }
      return { k: "var", name: t.v };
    }
    if (t.t === "op" && t.v === "(") {
      p++;
      const inner = parseExpr();
      expect(")");
      return inner;
    }
    throw new ExprError(`Unexpected "${t.v}"`);
  };

  const node = parseExpr();
  if (p < toks.length) throw new ExprError(`Unexpected "${toks[p]!.v}"`);
  return node;
};

/* ---------------- evaluation ---------------- */

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  PI: Math.PI,
  tau: Math.PI * 2,
  e: Math.E,
  inf: Infinity,
};

const UNARY: Record<string, (x: number) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  sinh: Math.sinh,
  cosh: Math.cosh,
  tanh: Math.tanh,
  sqrt: Math.sqrt,
  cbrt: Math.cbrt,
  abs: Math.abs,
  sign: Math.sign,
  ln: Math.log,
  log: Math.log10,
  log2: Math.log2,
  log10: Math.log10,
  exp: Math.exp,
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  trunc: Math.trunc,
  int: Math.floor,
  not: (x) => (x ? 0 : 1),
  fact: (x) => {
    if (x < 0 || x > 170) return NaN;
    let r = 1;
    for (let i = 2; i <= Math.floor(x); i++) r *= i;
    return r;
  },
  roundup: (x) => (x < 0 ? Math.floor(x) : Math.ceil(x)),
  rounddown: Math.trunc,
  radians: (x) => (x * Math.PI) / 180,
  degrees: (x) => (x * 180) / Math.PI,
  even: (x) => 2 * Math.ceil(x / 2),
  odd: (x) => 2 * Math.floor(x / 2) + 1,
};

const numbers = (v: number[]) => v.filter((n) => Number.isFinite(n));

const VARIADIC: Record<string, (v: number[]) => number> = {
  sum: (v) => v.reduce((a, b) => a + b, 0),
  total: (v) => v.reduce((a, b) => a + b, 0),
  product: (v) => v.reduce((a, b) => a * b, 1),
  prod: (v) => v.reduce((a, b) => a * b, 1),
  min: (v) => (v.length ? Math.min(...v) : 0),
  max: (v) => (v.length ? Math.max(...v) : 0),
  average: (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0),
  avg: (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0),
  mean: (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0),
  count: (v) => numbers(v).length,
  median: (v) => {
    const s = [...v].sort((a, b) => a - b);
    if (!s.length) return 0;
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
  },
  stdev: (v) => {
    if (v.length < 2) return 0;
    const m = v.reduce((a, b) => a + b, 0) / v.length;
    return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1));
  },
  range: (v) => (v.length ? Math.max(...v) - Math.min(...v) : 0),
  and: (v) => (v.every((n) => n !== 0) ? 1 : 0),
  or: (v) => (v.some((n) => n !== 0) ? 1 : 0),
  pi: () => Math.PI,
  rand: () => Math.random(),
  sumsq: (v) => v.reduce((a, b) => a + b * b, 0),
  var: (v) => {
    if (v.length < 2) return 0;
    const m = v.reduce((a, b) => a + b, 0) / v.length;
    return v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1);
  },
  mode: (v) => {
    const counts = new Map<number, number>();
    v.forEach((n) => counts.set(n, (counts.get(n) ?? 0) + 1));
    let best = v[0] ?? 0;
    counts.forEach((c, n) => c > (counts.get(best) ?? 0) && (best = n));
    return best;
  },
  gcd: (v) =>
    v
      .map((n) => Math.abs(Math.round(n)))
      .reduce((a, b) => {
        while (b) [a, b] = [b, a % b];
        return a;
      }, 0),
};

const BINARY: Record<string, (a: number, b: number) => number> = {
  pow: Math.pow,
  mod: (a, b) => ((a % b) + b) % b,
  atan2: Math.atan2,
  nthroot: (a, b) => Math.sign(a) * Math.abs(a) ** (1 / b),
  power: Math.pow,
  round: (a, b) => Math.round(a * 10 ** b) / 10 ** b,
  roundup: (a, b) => (a < 0 ? Math.floor(a * 10 ** b) : Math.ceil(a * 10 ** b)) / 10 ** b,
  rounddown: (a, b) => Math.trunc(a * 10 ** b) / 10 ** b,
  log: (a, b) => Math.log(a) / Math.log(b),
  randbetween: (a, b) =>
    Math.floor(Math.random() * (Math.floor(b) - Math.ceil(a) + 1)) + Math.ceil(a),
  percent: (a, b) => (b ? (a / b) * 100 : NaN),
};

interface Ctx {
  lookup?: Lookup;
  locals: Record<string, number>;
  depth: number;
  /** Names that make up the graph's horizontal axis (all share its value). */
  axis?: string[];
}

const DERIV_H = [1e-5, 1e-3, 4e-3, 1e-2, 2e-2, 3e-2];
const binom = (n: number, k: number) => {
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return r;
};
/** n-th derivative by central finite differences (order 1–6). */
export const nthDerivative = (f: (x: number) => number, x: number, order = 1): number => {
  const n = Math.max(1, Math.min(6, Math.round(order) || 1));
  const h = DERIV_H[n - 1]! * Math.max(1, Math.abs(x));
  let acc = 0;
  for (let k = 0; k <= n; k++) acc += (k % 2 ? -1 : 1) * binom(n, k) * f(x + (n / 2 - k) * h);
  return acc / Math.pow(h, n);
};

const truthy = (n: number) => Number.isFinite(n) && n !== 0;

const evalNode = (n: Node, ctx: Ctx): number => {
  switch (n.k) {
    case "num":
      return n.v;
    case "neg":
      return -evalNode(n.a, ctx);
    case "var": {
      if (n.name in ctx.locals) return ctx.locals[n.name]!;
      const found = ctx.lookup?.(n.name);
      if (found !== undefined) return found;
      if (n.name in CONSTANTS) return CONSTANTS[n.name]!;
      const lower = n.name.toLowerCase();
      if (lower in CONSTANTS) return CONSTANTS[lower]!;
      throw new ExprError(`Unknown name "${n.name}"`);
    }
    case "bin": {
      const a = evalNode(n.a, ctx);
      const b = evalNode(n.b, ctx);
      switch (n.op) {
        case "+":
          return a + b;
        case "-":
          return a - b;
        case "*":
          return a * b;
        case "/":
          return a / b;
        case "%":
          return a % b;
        case "^":
          return Math.pow(a, b);
        case "<":
          return a < b ? 1 : 0;
        case ">":
          return a > b ? 1 : 0;
        case "<=":
          return a <= b ? 1 : 0;
        case ">=":
          return a >= b ? 1 : 0;
        case "=":
        case "==":
          return a === b ? 1 : 0;
        default:
          return a !== b ? 1 : 0;
      }
    }
    case "call":
      return evalCall(n, ctx);
  }
};

const bindName = (node: Node): string => {
  if (node.k !== "var") throw new ExprError("Expected a variable name");
  return node.name;
};

const evalCall = (n: Node & { k: "call" }, ctx: Ctx): number => {
  if (ctx.depth > 40) throw new ExprError("Expression is too deeply nested");
  const name = n.name.toLowerCase();
  const inner: Ctx = { ...ctx, depth: ctx.depth + 1 };

  // ---- special forms ----
  if ((name === "sum" || name === "prod" || name === "product") && n.args.length === 4) {
    const v = bindName(n.args[1]!);
    const from = Math.round(evalNode(n.args[2]!, inner));
    const to = Math.round(evalNode(n.args[3]!, inner));
    if (!Number.isFinite(from) || !Number.isFinite(to)) return NaN;
    if (Math.abs(to - from) > 100000) throw new ExprError("Series range is too large");
    let acc = name === "sum" ? 0 : 1;
    const step = to >= from ? 1 : -1;
    for (let k = from; step > 0 ? k <= to : k >= to; k += step) {
      const val = evalNode(n.args[0]!, { ...inner, locals: { ...inner.locals, [v]: k } });
      acc = name === "sum" ? acc + val : acc * val;
    }
    return acc;
  }

  if (name === "integral" || name === "int" || name === "deriv" || name === "derivative") {
    const isInt = name === "integral" || name === "int";
    const axis = ctx.axis?.length ? ctx.axis : ["x"];
    const valueOf = (v: string): number => {
      if (v in ctx.locals) return ctx.locals[v]!;
      const f = ctx.lookup?.(v);
      if (f === undefined) throw new ExprError(`"${v}" has no value here`);
      return f;
    };
    // Function of the given variables, all moving together.
    const along = (vars: string[]) => (t: number) =>
      evalNode(n.args[0]!, {
        ...inner,
        locals: { ...inner.locals, ...Object.fromEntries(vars.map((v) => [v, t])) },
      });
    const isAxisVar = (a: Node | undefined): a is Node & { k: "var" } => {
      if (!a || a.k !== "var") return false;
      const l = a.name.toLowerCase();
      return axis.includes(l) || (!(a.name in ctx.locals) && ctx.lookup?.(a.name) === undefined);
    };
    const argc = n.args.length;
    if (!argc) throw new ExprError(`${name}() needs a formula`);
    if (isInt) {
      // integral(f) → 0..x · integral(f, a) → a..x · integral(f, a, b) · integral(f, t, a, b)
      if (argc === 4) {
        const v = bindName(n.args[1]!);
        return integrate(along([v]), evalNode(n.args[2]!, inner), evalNode(n.args[3]!, inner));
      }
      const here = valueOf(axis[0]!);
      const a = argc >= 2 ? evalNode(n.args[1]!, inner) : 0;
      const b = argc >= 3 ? evalNode(n.args[2]!, inner) : here;
      return integrate(along(axis), a, b, 200);
    }
    // deriv(f) · deriv(f, order) · deriv(f, t) · deriv(f, t, at) · deriv(f, t, at, order)
    if (argc >= 3) {
      const v = bindName(n.args[1]!);
      const order = argc >= 4 ? evalNode(n.args[3]!, inner) : 1;
      return nthDerivative(along([v]), evalNode(n.args[2]!, inner), order);
    }
    if (argc === 2 && isAxisVar(n.args[1])) {
      const v = n.args[1].name;
      return nthDerivative(along([v]), valueOf(v));
    }
    const order = argc === 2 ? evalNode(n.args[1]!, inner) : 1;
    return nthDerivative(along(axis), valueOf(axis[0]!), order);
  }

  if (name === "iferror" && n.args.length === 2) {
    try {
      const v = evalNode(n.args[0]!, inner);
      return Number.isFinite(v) ? v : evalNode(n.args[1]!, inner);
    } catch {
      return evalNode(n.args[1]!, inner);
    }
  }

  if (name === "clamp" && n.args.length === 3) {
    const [x, lo, hi] = n.args.map((a) => evalNode(a, inner)) as [number, number, number];
    return Math.min(hi, Math.max(lo, x));
  }

  if (name === "if" && n.args.length === 2) {
    return truthy(evalNode(n.args[0]!, inner)) ? evalNode(n.args[1]!, inner) : 0;
  }

  if (name === "if" && n.args.length === 3) {
    return truthy(evalNode(n.args[0]!, inner))
      ? evalNode(n.args[1]!, inner)
      : evalNode(n.args[2]!, inner);
  }

  // ---- plain functions ----
  const args = n.args.map((a) => evalNode(a, inner));
  if (name in UNARY && args.length === 1) return UNARY[name]!(args[0]!);
  if (name in BINARY && args.length === 2) return BINARY[name]!(args[0]!, args[1]!);
  if (name in VARIADIC) return VARIADIC[name]!(args);
  throw new ExprError(`Unknown function "${n.name}"`);
};

/** Simpson's rule with an adaptive-ish sample count. */
export const integrate = (f: (x: number) => number, a: number, b: number, steps = 600): number => {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return NaN;
  if (a === b) return 0;
  const n = steps % 2 === 0 ? steps : steps + 1;
  const h = (b - a) / n;
  let acc = 0;
  for (let i = 0; i <= n; i++) {
    const y = f(a + i * h);
    if (!Number.isFinite(y)) continue;
    acc += y * (i === 0 || i === n ? 1 : i % 2 ? 4 : 2);
  }
  return (acc * h) / 3;
};

/** Parse once, evaluate many times (used while sampling graphs). */
export const compile = (src: string): ((lookup?: Lookup, axis?: string[]) => number) => {
  const ast = parse(src);
  return (lookup, axis) =>
    evalNode(ast, {
      ...(lookup ? { lookup } : {}),
      ...(axis ? { axis } : {}),
      locals: {},
      depth: 0,
    });
};

export const compileNode = (src: string): Node => parse(src);

export const evaluateNode = (node: Node, lookup?: Lookup): number =>
  evalNode(node, { ...(lookup ? { lookup } : {}), locals: {}, depth: 0 });

/** One-shot evaluation. Throws ExprError on bad input. */
export const evaluate = (src: string, lookup?: Lookup): number =>
  evalNode(parse(src), { ...(lookup ? { lookup } : {}), locals: {}, depth: 0 });

/** Evaluation that never throws — returns null instead. */
export const tryEvaluate = (
  src: string,
  lookup?: Lookup,
): { value: number | null; error?: string } => {
  try {
    const v = evaluate(src, lookup);
    return Number.isFinite(v) ? { value: v } : { value: null, error: "Not a number" };
  } catch (err) {
    return { value: null, error: err instanceof Error ? err.message : "Bad expression" };
  }
};

export type FunctionCategory =
  | "Statistics"
  | "Logic"
  | "Rounding"
  | "Arithmetic"
  | "Powers & logs"
  | "Trigonometry"
  | "Calculus & series"
  | "Random & constants";

export interface FunctionDoc {
  name: string;
  sig: string;
  desc: string;
  cat: FunctionCategory;
  /** Usable on graphs (works with x, no cell ranges needed). */
  graph: boolean;
}

const D = (cat: FunctionCategory, graph: boolean, rows: string[][]): FunctionDoc[] =>
  rows.map(([name, sig, desc]) => ({ name: name!, sig: sig!, desc: desc!, cat, graph }));

/** Every supported function — drives autocomplete in tables and graphs, and the Help guide. */
export const FUNCTION_DOCS: FunctionDoc[] = [
  ...D("Statistics", false, [
    ["SUM", "SUM(A1:A5)", "Adds numbers"],
    ["TOTAL", "TOTAL(A1:A5)", "Same as SUM"],
    ["AVERAGE", "AVERAGE(A1:A5)", "Mean of numbers (also AVG, MEAN)"],
    ["MIN", "MIN(A1:A5)", "Smallest value"],
    ["MAX", "MAX(A1:A5)", "Largest value"],
    ["COUNT", "COUNT(A1:A5)", "How many numbers"],
    ["MEDIAN", "MEDIAN(A1:A5)", "Middle value"],
    ["MODE", "MODE(A1:A5)", "Most common value"],
    ["STDEV", "STDEV(A1:A5)", "Standard deviation"],
    ["VAR", "VAR(A1:A5)", "Variance"],
    ["PRODUCT", "PRODUCT(A1:A5)", "Multiplies numbers (also PROD)"],
    ["SUMSQ", "SUMSQ(A1:A5)", "Sum of squares"],
    ["RANGE", "RANGE(A1:A5)", "Max minus min"],
    ["GCD", "GCD(12, 18)", "Greatest common divisor"],
  ]),
  ...D("Logic", true, [
    [
      "IF",
      "IF(x>0, x, -x)",
      "Pick a value by condition; the third (false) value is optional and defaults to 0",
    ],
    ["IFERROR", "IFERROR(1/x, 0)", "Fallback when the first part fails"],
    ["AND", "AND(x>0, x<5)", "1 if all true"],
    ["OR", "OR(x<0, x>5)", "1 if any true"],
    ["NOT", "NOT(x>0)", "Flips true/false"],
    ["CLAMP", "CLAMP(x, 0, 100)", "Keep within limits"],
  ]),
  ...D("Rounding", true, [
    ["ROUND", "ROUND(x, 2)", "Round to digits (digits optional)"],
    ["ROUNDUP", "ROUNDUP(x, 0)", "Round away from zero (digits optional)"],
    ["ROUNDDOWN", "ROUNDDOWN(x, 0)", "Round toward zero (digits optional)"],
    ["FLOOR", "FLOOR(x)", "Whole number below"],
    ["CEIL", "CEIL(x)", "Whole number above"],
    ["INT", "INT(x)", "Whole number below"],
    ["TRUNC", "TRUNC(x)", "Drop the decimals"],
    ["EVEN", "EVEN(x)", "Round up to even"],
    ["ODD", "ODD(x)", "Round to odd"],
  ]),
  ...D("Arithmetic", true, [
    ["ABS", "ABS(x)", "Absolute value"],
    ["SIGN", "SIGN(x)", "-1, 0 or 1"],
    ["MOD", "MOD(x, 3)", "Remainder"],
    ["PERCENT", "PERCENT(A1, B1)", "A as % of B"],
    ["FACT", "FACT(5)", "Factorial"],
  ]),
  ...D("Powers & logs", true, [
    ["SQRT", "SQRT(x)", "Square root"],
    ["CBRT", "CBRT(x)", "Cube root"],
    ["NTHROOT", "NTHROOT(x, 3)", "n-th root"],
    ["POWER", "POWER(x, 2)", "Raise to a power (also POW, or x^2)"],
    ["EXP", "EXP(x)", "e to the power"],
    ["LN", "LN(x)", "Natural log"],
    ["LOG", "LOG(x)", "Log base 10, or LOG(x, base)"],
    ["LOG2", "LOG2(x)", "Log base 2"],
    ["LOG10", "LOG10(x)", "Log base 10"],
  ]),
  ...D("Trigonometry", true, [
    ["SIN", "SIN(x)", "Sine (radians)"],
    ["COS", "COS(x)", "Cosine"],
    ["TAN", "TAN(x)", "Tangent"],
    ["ASIN", "ASIN(x)", "Inverse sine"],
    ["ACOS", "ACOS(x)", "Inverse cosine"],
    ["ATAN", "ATAN(x)", "Inverse tangent"],
    ["ATAN2", "ATAN2(y, x)", "Angle of a point"],
    ["SINH", "SINH(x)", "Hyperbolic sine"],
    ["COSH", "COSH(x)", "Hyperbolic cosine"],
    ["TANH", "TANH(x)", "Hyperbolic tangent"],
    ["RADIANS", "RADIANS(180)", "Degrees to radians"],
    ["DEGREES", "DEGREES(pi)", "Radians to degrees"],
  ]),
  ...D("Calculus & series", true, [
    ["INTEGRAL", "INTEGRAL(f)", "Area from 0 to x — or INTEGRAL(f, a, b), INTEGRAL(f, t, a, b)"],
    ["DERIV", "DERIV(f)", "Slope at x — DERIV(f, 2) for 2nd order, or DERIV(f, t, at, n)"],
    ["SUM", "SUM(k^2, k, 1, 10)", "Series Σ over k"],
    ["PROD", "PROD(k, k, 1, 5)", "Product Π over k"],
  ]),
  ...D("Random & constants", true, [
    ["PI", "PI()", "3.14159… (or just pi)"],
    ["RAND", "RAND()", "Random 0–1"],
    ["RANDBETWEEN", "RANDBETWEEN(1, 6)", "Random whole number"],
  ]),
];

export const FUNCTION_CATEGORIES: FunctionCategory[] = [
  ...new Set(FUNCTION_DOCS.map((f) => f.cat)),
];

export const CONSTANT_DOCS: { name: string; desc: string }[] = [
  { name: "pi", desc: "π ≈ 3.14159" },
  { name: "tau", desc: "2π" },
  { name: "e", desc: "≈ 2.71828" },
];

/** Free variable names used in an expression (lower-cased), excluding constants and sum/prod index variables. */
export const freeVariables = (src: string): string[] => {
  const out = new Set<string>();
  const walk = (n: Node, bound: Set<string>) => {
    switch (n.k) {
      case "var": {
        const l = n.name.toLowerCase();
        if (!(l in CONSTANTS) && !bound.has(l)) out.add(l);
        return;
      }
      case "neg":
        return walk(n.a, bound);
      case "bin":
        walk(n.a, bound);
        walk(n.b, bound);
        return;
      case "call": {
        const name = n.name.toLowerCase();
        if (
          (name === "sum" || name === "prod" || name === "product") &&
          n.args.length === 4 &&
          n.args[1]!.k === "var"
        ) {
          const idx = (n.args[1] as { name: string }).name.toLowerCase();
          walk(n.args[2]!, bound);
          walk(n.args[3]!, bound);
          walk(n.args[0]!, new Set([...bound, idx]));
          return;
        }
        if (
          ["integral", "int", "deriv", "derivative"].includes(name) &&
          n.args.length >= 3 &&
          n.args[1]!.k === "var"
        ) {
          const idx = (n.args[1] as { name: string }).name.toLowerCase();
          n.args.slice(2).forEach((a) => walk(a, bound));
          walk(n.args[0]!, new Set([...bound, idx]));
          return;
        }
        n.args.forEach((a) => walk(a, bound));
        return;
      }
      default:
        return;
    }
  };
  try {
    walk(parse(src), new Set());
  } catch {
    return [];
  }
  return [...out];
};
