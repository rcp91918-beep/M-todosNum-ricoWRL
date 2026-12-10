const FN = {
  sin: 'sin', cos: 'cos', tan: 'tan', cot: 'cot', sec: 'sec', csc: 'csc',
  arcsin: 'asin', arccos: 'acos', arctan: 'atan',
  sinh: 'sinh', cosh: 'cosh', tanh: 'tanh',
  ln: 'log', log: 'log10', lg: 'log10', exp: 'exp'
};
const SKIP = new Set(['\\,', '\\;', '\\!', '\\ ', '\\:', '\\quad', '\\qquad', '\\displaystyle', '\\left', '\\right', '\\mathrm', '\\operatorname']);

function tokenize(s) {
  const t = [];
  const re = /\\[a-zA-Z]+|\\.|\d+\.?\d*|\.\d+|[a-zA-Z]|\S/g;
  let m;
  while ((m = re.exec(s))) t.push(m[0] === '−' ? '-' : m[0]);
  return t;
}

export function latexToExpr(src) {
  const t = tokenize(src || '');
  let i = 0;

  function skipNoise() {
    while (i < t.length && (t[i] === '\\left' || t[i] === '\\right' || (SKIP.has(t[i]) && t[i] !== '\\mathrm' && t[i] !== '\\operatorname'))) i++;
  }

  function group() {
    skipNoise();
    if (t[i] === '{') { i++; const r = seq('}'); i++; return '(' + r + ')'; }
    return atom(true);
  }

  function name() {
    if (t[i] === '{') { i++; let n = ''; while (i < t.length && t[i] !== '}') n += t[i++]; i++; return n; }
    return t[i++];
  }

  function atom(noPost) {
    skipNoise();
    const tk = t[i++];
    let out;
    if (tk === undefined) throw new Error('Expresión incompleta');
    if (/^(\d|\.)/.test(tk)) out = tk;
    else if (tk === '(') { out = '(' + seq(')') + ')'; i++; }
    else if (tk === '[') { out = '(' + seq(']') + ')'; i++; }
    else if (tk === '{') { out = '(' + seq('}') + ')'; i++; }
    else if (tk === '|') { out = 'abs(' + seq('|') + ')'; i++; }
    else if (tk === '\\frac' || tk === '\\dfrac' || tk === '\\tfrac') { const a = group(), b = group(); out = '(' + a + '/' + b + ')'; }
    else if (tk === '\\sqrt') {
      let n = null;
      if (t[i] === '[') { i++; n = seq(']'); i++; }
      const a = group();
      out = n ? `nthRoot(${a},${n})` : `sqrt(${a})`;
    }
    else if (tk === '\\pi') out = 'pi';
    else if (tk === '\\exponentialE') out = 'e';
    else if (tk === '\\mathrm' || tk === '\\operatorname') {
      const n = name();
      out = fn(n);
    }
    else if (tk.startsWith('\\') && FN[tk.slice(1)]) out = fn(tk.slice(1));
    else if (tk === 'a' && t[i] === 'b' && t[i + 1] === 's' && (t[i + 2] === '(' || t[i + 2] === '\\left')) { i += 2; out = 'abs' + atom(true); }
    else if (/^[a-zA-Z]$/.test(tk)) {
      out = tk;
      if (t[i] === '_') { i++; out += name(); }
    }
    else throw new Error('No reconozco «' + tk + '»');
    if (!noPost) {
      while (t[i] === '^') { i++; out = out + '^' + group(); }
    }
    return out;
  }

  function fn(n) {
    if (n === 'e') return 'e';
    if (!FN[n]) return n;
    let pw = null;
    if (t[i] === '^') { i++; pw = group(); }
    const abierto = t[i] === '(' || (t[i] === '\\left' && t[i + 1] === '(');
    const arg = atom(abierto);
    const call = FN[n] + '(' + arg.replace(/^\((.*)\)$/s, (m, g) => balanced(g) ? g : m) + ')';
    return pw ? `(${call})^${pw}` : call;
  }

  function balanced(g) {
    let d = 0;
    for (const c of g) { if (c === '(') d++; else if (c === ')') { d--; if (d < 0) return false; } }
    return d === 0;
  }

  function seq(end) {
    let out = '', prevOperand = false;
    while (i < t.length) {
      skipNoise();
      const tk = t[i];
      if (tk === end) break;
      if (tk === undefined) break;
      if (tk === '+' || tk === '-' || tk === '*' || tk === '/') { out += tk; i++; prevOperand = false; continue; }
      if (tk === '\\cdot' || tk === '\\times') { out += '*'; i++; prevOperand = false; continue; }
      if (tk === '\\div') { out += '/'; i++; prevOperand = false; continue; }
      if (tk === '=' || tk === ')' || tk === '}' || tk === ']') throw new Error('Paréntesis o signo inesperado');
      if (prevOperand) out += '*';
      out += atom(false);
      prevOperand = true;
    }
    return out;
  }

  const r = seq(null);
  if (i < t.length) throw new Error('Expresión no válida');
  if (!r.trim()) throw new Error('Escribe una expresión');
  return r;
}

export function compileFx(latexOrExpr, vars = ['x'], isLatex = true) {
  const expr = isLatex ? latexToExpr(latexOrExpr) : latexOrExpr;
  const node = math.parse(expr);
  const code = node.compile();
  const f = (...a) => {
    const scope = {};
    vars.forEach((v, k) => (scope[v] = a[k]));
    const r = code.evaluate(scope);
    return typeof r === 'number' ? r : (r && typeof r.re === 'number' && r.im === 0 ? r.re : NaN);
  };
  f.expr = expr;
  f.node = node;
  return f;
}

export function derivativeOf(f) {
  try {
    const d = math.derivative(f.node, 'x');
    const code = d.compile();
    const g = x => { const r = code.evaluate({ x }); return typeof r === 'number' ? r : NaN; };
    g.expr = d.toString();
    return g;
  } catch (e) {
    const g = x => { const h = 1e-6 * Math.max(1, Math.abs(x)); return (f(x + h) - f(x - h)) / (2 * h); };
    g.expr = '(derivada numérica)';
    return g;
  }
}
