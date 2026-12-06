// A small, safe expression language for formula columns (no eval).
//   prop("Price") * prop("Qty")
//   if(prop("Done"), "✓", "…")
//   round(prop("Score") / 3, 1)
export type FormulaValue = number | string | boolean | null;

type Token =
  | { t: 'num'; v: number }
  | { t: 'str'; v: string }
  | { t: 'id'; v: string }
  | { t: 'op'; v: string };

function tokenize(src: string): Token[] {
  const out: Token[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src.charAt(i);
    if (/\s/.test(c)) {
      i++;
    } else if (/[0-9.]/.test(c)) {
      let j = i;
      while (j < src.length && /[0-9.]/.test(src.charAt(j))) j++;
      out.push({ t: 'num', v: Number(src.slice(i, j)) });
      i = j;
    } else if (c === '"' || c === "'") {
      let j = i + 1;
      let v = '';
      while (j < src.length && src.charAt(j) !== c) {
        if (src.charAt(j) === '\\' && j + 1 < src.length) j++;
        v += src.charAt(j++);
      }
      if (j >= src.length) throw new Error('Unterminated string');
      out.push({ t: 'str', v });
      i = j + 1;
    } else if (/[\p{L}_]/u.test(c)) {
      let j = i;
      while (j < src.length && /[\p{L}\p{N}_]/u.test(src.charAt(j))) j++;
      out.push({ t: 'id', v: src.slice(i, j) });
      i = j;
    } else {
      const two = src.slice(i, i + 2);
      if (['==', '!=', '<=', '>=', '&&', '||'].includes(two)) {
        out.push({ t: 'op', v: two });
        i += 2;
      } else if ('+-*/%<>(),!'.includes(c)) {
        out.push({ t: 'op', v: c });
        i++;
      } else {
        throw new Error(`Unexpected "${c}"`);
      }
    }
  }
  return out;
}

type Node =
  | { k: 'lit'; v: FormulaValue }
  | { k: 'un'; op: string; a: Node }
  | { k: 'bin'; op: string; a: Node; b: Node }
  | { k: 'call'; name: string; args: Node[] };

function parse(tokens: Token[]): Node {
  let p = 0;
  const peek = (): Token | undefined => tokens[p];
  const isOp = (v: string) =>
    peek()?.t === 'op' && (peek() as Token & { v: string }).v === v;
  const eat = (v: string) => {
    if (!isOp(v)) throw new Error(`Expected "${v}"`);
    p++;
  };
  const level = (ops: string[], next: () => Node) => (): Node => {
    let a = next();
    while (peek()?.t === 'op' && ops.includes((peek() as { v: string }).v)) {
      const op = (tokens[p++] as { v: string }).v;
      a = { k: 'bin', op, a, b: next() };
    }
    return a;
  };
  const primary = (): Node => {
    const tok = tokens[p++];
    if (!tok) throw new Error('Unexpected end');
    if (tok.t === 'num' || tok.t === 'str') return { k: 'lit', v: tok.v };
    if (tok.t === 'id') {
      if (isOp('(')) {
        p++;
        const args: Node[] = [];
        if (!isOp(')')) {
          do args.push(or());
          while (isOp(',') && ++p);
        }
        eat(')');
        return { k: 'call', name: tok.v.toLowerCase(), args };
      }
      if (tok.v === 'true') return { k: 'lit', v: true };
      if (tok.v === 'false') return { k: 'lit', v: false };
      throw new Error(`Unknown name "${tok.v}"`);
    }
    if (tok.v === '(') {
      const e = or();
      eat(')');
      return e;
    }
    if (tok.v === '-' || tok.v === '!') {
      return { k: 'un', op: tok.v, a: unary() };
    }
    throw new Error(`Unexpected "${tok.v}"`);
  };
  const unary = (): Node => primary();
  const mul = level(['*', '/', '%'], unary);
  const add = level(['+', '-'], mul);
  const cmp = level(['<', '>', '<=', '>='], add);
  const eq = level(['==', '!='], cmp);
  const and = level(['&&'], eq);
  const or: () => Node = level(['||'], and);
  const root = or();
  if (p < tokens.length) throw new Error('Unexpected trailing input');
  return root;
}

const num = (v: FormulaValue | undefined): number => {
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  const n = Number(v);
  return Number.isFinite(n) ? n : NaN;
};
const str = (v: FormulaValue | undefined): string =>
  v == null ? '' : typeof v === 'number' ? String(+v.toFixed(10)) : String(v);
const truthy = (v: FormulaValue | undefined) =>
  typeof v === 'string' ? v !== '' : !!v;

export type FormulaContext = { prop: (name: string) => FormulaValue };

function run(node: Node, ctx: FormulaContext): FormulaValue {
  switch (node.k) {
    case 'lit':
      return node.v;
    case 'un': {
      const a = run(node.a, ctx);
      return node.op === '-' ? -num(a) : !truthy(a);
    }
    case 'bin': {
      if (node.op === '&&') {
        const a = run(node.a, ctx);
        return truthy(a) ? run(node.b, ctx) : a;
      }
      if (node.op === '||') {
        const a = run(node.a, ctx);
        return truthy(a) ? a : run(node.b, ctx);
      }
      const a = run(node.a, ctx);
      const b = run(node.b, ctx);
      switch (node.op) {
        case '+':
          return typeof a === 'string' || typeof b === 'string'
            ? str(a) + str(b)
            : num(a) + num(b);
        case '-':
          return num(a) - num(b);
        case '*':
          return num(a) * num(b);
        case '/':
          return num(b) === 0 ? null : num(a) / num(b);
        case '%':
          return num(b) === 0 ? null : num(a) % num(b);
        case '==':
          return a === b || str(a) === str(b);
        case '!=':
          return !(a === b || str(a) === str(b));
        case '<':
          return num(a) < num(b);
        case '>':
          return num(a) > num(b);
        case '<=':
          return num(a) <= num(b);
        default:
          return num(a) >= num(b);
      }
    }
    case 'call': {
      if (node.name === 'if') {
        const [c, yes, no] = node.args;
        return c && truthy(run(c, ctx))
          ? yes
            ? run(yes, ctx)
            : null
          : no
            ? run(no, ctx)
            : null;
      }
      const a = node.args.map(x => run(x, ctx));
      switch (node.name) {
        case 'prop':
          return ctx.prop(str(a[0]));
        case 'round': {
          const f = 10 ** (a[1] === undefined ? 0 : num(a[1]));
          return Math.round(num(a[0]) * f) / f;
        }
        case 'floor':
          return Math.floor(num(a[0]));
        case 'ceil':
          return Math.ceil(num(a[0]));
        case 'abs':
          return Math.abs(num(a[0]));
        case 'min':
          return Math.min(...a.map(num));
        case 'max':
          return Math.max(...a.map(num));
        case 'sum':
          return a.reduce<number>((s, x) => s + (num(x) || 0), 0);
        case 'concat':
          return a.map(str).join('');
        case 'length':
          return str(a[0]).length;
        case 'empty':
          return a[0] === null || a[0] === '' || a[0] === undefined;
        case 'contains':
          return str(a[0]).includes(str(a[1]));
        case 'tonumber':
          return num(a[0]);
        case 'now':
          return Date.now();
        case 'datebetween': {
          const unit = str(a[2] ?? 'days');
          const ms = num(a[0]) - num(a[1]);
          const div = unit.startsWith('hour')
            ? 3_600_000
            : unit.startsWith('week')
              ? 604_800_000
              : 86_400_000;
          return Math.floor(ms / div);
        }
        default:
          throw new Error(`Unknown function ${node.name}()`);
      }
    }
  }
}

const cache = new Map<string, Node>();

/** Returns the value, or an error message prefixed with "⚠ ". */
export function evaluateFormula(
  expression: string,
  ctx: FormulaContext
): FormulaValue {
  if (!expression.trim()) return null;
  try {
    let ast = cache.get(expression);
    if (!ast) {
      ast = parse(tokenize(expression));
      if (cache.size > 200) cache.clear();
      cache.set(expression, ast);
    }
    const v = run(ast, ctx);
    return typeof v === 'number' && !Number.isFinite(v) ? null : v;
  } catch (error) {
    return `⚠ ${(error as Error).message}`;
  }
}
