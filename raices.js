import { compileFx, derivativeOf } from '../expr.js';

const MAXIT_DEFAULT = 100;

export function curva(f, a, b, n = 240) {
  const pts = [];
  for (let k = 0; k <= n; k++) {
    const x = a + (b - a) * k / n;
    const y = f(x);
    pts.push({ x, y: Number.isFinite(y) ? y : null });
  }
  return pts;
}

function rango(xs, margen = 0.15) {
  const lo = Math.min(...xs), hi = Math.max(...xs);
  const d = (hi - lo) || Math.abs(hi) || 1;
  return [lo - d * margen, hi + d * margen];
}

function informe(res, iters, raiz, ea, es) {
  return [
    ['N° de iteraciones', iters],
    ['Error aproximado', ea == null ? '—' : fmtPct(ea)],
    ['Error soportado', fmtPct(es)],
    ['Raíz aproximada', raiz]
  ];
}
const fmtPct = v => ({ pct: v });

function bracket(v, formula) {
  const f = compileFx(v.f);
  let xl = v.xl, xu = v.xu;
  const es = v.es, maxIt = v.maxit || MAXIT_DEFAULT;
  if (!(xl < xu)) throw new Error('Se necesita XL < XU.');
  if (!(f(xl) * f(xu) < 0)) throw new Error('f(XL) y f(XU) deben tener signo opuesto: no hay cambio de signo en el intervalo.');
  const rows = [];
  let xrPrev = null, ea = null, fin = false, xr = null;
  for (let k = 1; k <= maxIt; k++) {
    const fl = f(xl), fu = f(xu);
    xr = formula(xl, xu, fl, fu);
    const fr = f(xr);
    ea = xrPrev == null ? null : Math.abs((xr - xrPrev) / xr) * 100;
    fin = ea != null && (formula.estricto ? ea < es : ea <= es);
    rows.push([k, xl, xu, fl, fu, xr, fr, ea, fin ? 'fin' : '']);
    if (fin || fr === 0) { fin = true; break; }
    const p = fl * fr;
    const nxl = p > 0 ? xr : xl, nxu = p < 0 ? xr : xu;
    xl = nxl; xu = nxu; xrPrev = xr;
  }
  const a0 = v.xl, b0 = v.xu;
  const [lo, hi] = [a0 - (b0 - a0) * 0.1, b0 + (b0 - a0) * 0.1];
  return {
    summary: informe(null, rows.length, xr, ea, es),
    converged: fin,
    tables: [{
      title: 'Tabla de iteraciones',
      cols: ['No. Iteración', 'XL', 'XU', 'f(XL)', 'f(XU)', 'XR', 'f(XR)', 'Ea (%)', 'Es (%)'],
      rows, last: rows.length - 1
    }],
    charts: [{
      title: 'f(x) y aproximaciones de la raíz',
      series: [
        { label: 'f(x)', points: curva(f, lo, hi), line: true },
        { label: 'Eje x', points: [{ x: lo, y: 0 }, { x: hi, y: 0 }], line: true, dash: true, muted: true },
        { label: 'XR por iteración', points: rows.map(r => ({ x: r[5], y: 0 })), line: false },
        { label: 'Raíz', points: [{ x: xr, y: 0 }], line: false, big: true }
      ]
    }],
    notes: fin ? [] : ['No alcanzó el error soportado en el máximo de iteraciones.']
  };
}

export function biseccion(v) {
  return bracket(v, (xl, xu) => (xl + xu) / 2);
}

export function falsaPosicion(v) {
  const fp = (xl, xu, fl, fu) => xu - (fu * (xl - xu)) / (fl - fu);
  fp.estricto = true;
  return bracket(v, fp);
}

export function puntoFijo(v) {
  const g = compileFx(v.g);
  const f = v.f && v.f.trim() ? compileFx(v.f) : null;
  const es = v.es, maxIt = v.maxit || MAXIT_DEFAULT;
  const rows = [];
  let x = v.x0, ea = null, fin = false, xn = x, diverge = false;
  for (let k = 0; k <= maxIt; k++) {
    const gx = g(x);
    xn = gx;
    if (!Number.isFinite(gx)) { diverge = true; rows.push([k, x, xn, gx, null, 'diverge']); break; }
    ea = k === 0 ? null : Math.abs((xn - x) / xn) * 100;
    fin = ea != null && ea <= es;
    rows.push([k, x, xn, gx, ea, fin ? 'fin' : '']);
    if (fin) break;
    x = xn;
  }
  const xs = rows.map(r => r[1]).filter(Number.isFinite);
  const [lo, hi] = rango([...xs, xn].filter(Number.isFinite));
  const web = [{ x: rows[0][1], y: rows[0][1] }];
  rows.forEach(r => { if (Number.isFinite(r[3])) { web.push({ x: r[1], y: r[3] }); web.push({ x: r[3], y: r[3] }); } });
  const series = [
    { label: 'g(x)', points: curva(g, lo, hi), line: true },
    { label: 'y = x', points: [{ x: lo, y: lo }, { x: hi, y: hi }], line: true, dash: true, muted: true },
    { label: 'Iteraciones', points: web, line: true, thin: true, accent: true }
  ];
  if (f) series.unshift({ label: 'f(x)', points: curva(f, lo, hi), line: true });
  const lastRow = rows[rows.length - 1];
  return {
    summary: informe(null, lastRow[0], lastRow[2], ea, es),
    converged: fin,
    tables: [{
      title: 'Tabla de iteraciones',
      cols: ['No. Iteración', 'Xi', 'Xi+1', 'g(xi)', 'Ea (%)', 'Es (%)'],
      rows, last: rows.length - 1
    }],
    charts: [{ title: 'Punto fijo: g(x) contra y = x', series }],
    notes: diverge ? ['El método diverge o sale del dominio de g(x). Prueba otro despeje g(x) o cambia x₀.'] : (fin ? [] : ['No alcanzó el error soportado: el método puede no converger con este g(x).'])
  };
}

export function newtonRaphson(v) {
  const f = compileFx(v.f);
  const df = v.df && v.df.trim() ? compileFx(v.df) : derivativeOf(f);
  const es = v.es, maxIt = v.maxit || MAXIT_DEFAULT;
  const rows = [];
  let x = v.x0, ea = null, fin = false, xn = x, prev = null, err = null;
  for (let k = 0; k < maxIt; k++) {
    const fx = f(x), dfx = df(x);
    if (dfx === 0 || !Number.isFinite(dfx)) { err = 'f\'(x) = 0 o no definida en x = ' + x + '.'; break; }
    xn = x - fx / dfx;
    ea = k === 0 ? null : Math.abs((xn - prev) / xn) * 100;
    fin = ea != null && ea < es;
    rows.push([k, x, fx, dfx, xn, ea, fin ? 'fin' : '']);
    if (fin) break;
    prev = xn; x = xn;
  }
  if (!rows.length) throw new Error(err || 'No se pudo iterar.');
  const xs = rows.map(r => r[1]).concat([xn]);
  const [lo, hi] = rango(xs.filter(Number.isFinite));
  return {
    summary: informe(null, rows[rows.length - 1][0], xn, ea, es),
    converged: fin,
    tables: [{ title: 'Tabla de iteraciones', cols: ['No. Iteración', 'Xi', 'f(x)', "f'(x)", 'Xi+1', 'Ea (%)', 'Es (%)'], rows, last: rows.length - 1 }],
    charts: [{
      title: 'f(x) y puntos de Newton-Raphson',
      series: [
        { label: 'f(x)', points: curva(f, lo, hi), line: true },
        { label: 'Eje x', points: [{ x: lo, y: 0 }, { x: hi, y: 0 }], line: true, dash: true, muted: true },
        { label: 'Xi', points: rows.map(r => ({ x: r[1], y: r[2] })), line: false },
        { label: 'Raíz', points: [{ x: xn, y: 0 }], line: false, big: true }
      ]
    }],
    notes: [...(v.df && v.df.trim() ? [] : ["f'(x) calculada automáticamente: " + df.expr]), ...(err ? [err] : []), ...(fin || err ? [] : ['No alcanzó el error soportado en el máximo de iteraciones.'])]
  };
}

export function secante(v) {
  const f = compileFx(v.f);
  const es = v.es, maxIt = v.maxit || MAXIT_DEFAULT;
  const rows = [];
  let a = v.x0, b = v.x1, ea = null, fin = false, xn = b, prev = null, err = null;
  for (let k = 1; k <= maxIt; k++) {
    const fa = f(a), fb = f(b);
    if (fa === fb) { err = 'f(xi-1) = f(xi): división entre cero.'; break; }
    xn = b - (fb * (a - b)) / (fa - fb);
    ea = prev == null ? null : Math.abs((xn - prev) / xn) * 100;
    fin = ea != null && ea < es;
    rows.push([k, a, b, fa, fb, xn, ea, fin ? 'fin' : '']);
    if (fin) break;
    prev = xn; a = b; b = xn;
  }
  if (!rows.length) throw new Error(err || 'No se pudo iterar.');
  const xs = rows.flatMap(r => [r[1], r[2]]).concat([xn]).filter(Number.isFinite);
  const [lo, hi] = rango(xs);
  return {
    summary: informe(null, rows.length, xn, ea, es),
    converged: fin,
    tables: [{ title: 'Tabla de iteraciones', cols: ['No. Iteración', 'Xi-1', 'Xi', 'f(xi-1)', 'f(xi)', 'Xi+1', 'Ea (%)', 'Es (%)'], rows, last: rows.length - 1 }],
    charts: [{
      title: 'f(x) y aproximaciones de la secante',
      series: [
        { label: 'f(x)', points: curva(f, lo, hi), line: true },
        { label: 'Eje x', points: [{ x: lo, y: 0 }, { x: hi, y: 0 }], line: true, dash: true, muted: true },
        { label: 'Xi+1', points: rows.map(r => ({ x: r[5], y: 0 })), line: false },
        { label: 'Raíz', points: [{ x: xn, y: 0 }], line: false, big: true }
      ]
    }],
    notes: [...(err ? [err] : []), ...(fin || err ? [] : ['No alcanzó el error soportado en el máximo de iteraciones.'])]
  };
}

export function muller(v) {
  const f = compileFx(v.f);
  const es = v.es, maxIt = v.maxit || MAXIT_DEFAULT;
  const rows = [];
  let x0 = v.x0, x1 = v.x1, x2 = v.x2, ea = null, fin = false, x3 = x2, err = null;
  for (let k = 1; k <= maxIt; k++) {
    const f0 = f(x0), f1 = f(x1), f2 = f(x2);
    const h0 = x1 - x0, h1 = x2 - x1;
    const d0 = (f1 - f0) / h0, d1 = (f2 - f1) / h1;
    const a = (d1 - d0) / (h1 + h0), b = a * h1 + d1, c = f2;
    const disc = b * b - 4 * a * c;
    if (disc < 0) { rows.push([k, x0, x1, x2, f0, f1, f2, h0, h1, d0, d1, a, b, c, 'Raíz Im.', null, '']); err = 'Raíz imaginaria: el discriminante es negativo en la iteración ' + k + '. Esta versión trabaja solo con raíces reales (como la hoja de Excel).'; break; }
    const rad = Math.sqrt(disc);
    x3 = b > 0 ? x2 + (-2 * c) / (b + rad) : x2 + (-2 * c) / (b - rad);
    ea = Math.abs((x3 - x2) / x3) * 100;
    fin = k > 1 && ea < es;
    rows.push([k, x0, x1, x2, f0, f1, f2, h0, h1, d0, d1, a, b, c, rad, x3, ea, fin ? 'fin' : '']);
    if (fin) break;
    x0 = x1; x1 = x2; x2 = x3;
  }
  const cols = ['No. Ite.', 'X0', 'X1', 'X2', 'f(X0)', 'f(X1)', 'f(X2)', 'h0', 'h1', 'δ0', 'δ1', 'a', 'b', 'c', '√(b²−4ac)', 'X3', 'Ea (%)', 'Es (%)'];
  rows.forEach(r => { while (r.length < cols.length - 1) r.push(null); });
  const xs = rows.flatMap(r => [r[1], r[2], r[3]]).filter(Number.isFinite);
  const [lo, hi] = rango(xs.concat([x3]).filter(Number.isFinite));
  return {
    summary: informe(null, rows.length, x3, ea, es),
    converged: fin,
    tables: [{ title: 'Tabla de iteraciones', cols, rows: rows.map(r => r.length === cols.length ? r : [...r, '']), last: rows.length - 1 }],
    charts: [{
      title: 'f(x) y raíz de Müller',
      series: [
        { label: 'f(x)', points: curva(f, lo, hi), line: true },
        { label: 'Eje x', points: [{ x: lo, y: 0 }, { x: hi, y: 0 }], line: true, dash: true, muted: true },
        { label: 'X3 por iteración', points: rows.filter(r => Number.isFinite(r[15])).map(r => ({ x: r[15], y: 0 })), line: false },
        { label: 'Raíz', points: [{ x: x3, y: 0 }], line: false, big: true }
      ]
    }],
    notes: [...(err ? [err] : []), ...(fin || err ? [] : ['No alcanzó el error soportado en el máximo de iteraciones.'])]
  };
}

export function bairstow(v) {
  let a = v.coef.slice();            // a[0]=a_n ... a[n]=a_0
  const es = v.es, maxIt = v.maxit || MAXIT_DEFAULT;
  if (a.length < 3) throw new Error('El polinomio debe ser al menos de grado 2.');
  if (a[0] === 0) throw new Error('El coeficiente principal no puede ser 0.');
  const tables = [], notes = [], raices = [];
  const original = a.slice();
  let pasada = 0;
  const cuad = (r, s) => {
    const d = r * r + 4 * s;
    return d >= 0
      ? [[(r + Math.sqrt(d)) / 2, 0], [(r - Math.sqrt(d)) / 2, 0]]
      : [[r / 2, Math.sqrt(-d) / 2], [r / 2, -Math.sqrt(-d) / 2]];
  };
  let converged = true;
  while (a.length - 1 > 2) {
    pasada++;
    const n = a.length - 1;
    const A = a.slice().reverse();   // A[i]=a_i
    let r = v.r0, s = v.s0;
    const rows = [];
    let fin = false, B, C;
    for (let k = 1; k <= maxIt; k++) {
      B = new Array(n + 1).fill(0); C = new Array(n + 1).fill(0);
      B[n] = A[n]; B[n - 1] = A[n - 1] + r * B[n];
      for (let i = n - 2; i >= 0; i--) B[i] = A[i] + r * B[i + 1] + s * B[i + 2];
      C[n] = B[n]; C[n - 1] = B[n - 1] + r * C[n];
      for (let i = n - 2; i >= 1; i--) C[i] = B[i] + r * C[i + 1] + s * C[i + 2];
      const det = C[2] * C[2] - C[3] * C[1];
      if (det === 0) { notes.push('Determinante cero en la pasada ' + pasada + ': cambia r₀ y s₀.'); converged = false; break; }
      const dr = (-B[1] * C[2] + B[0] * C[3]) / det;
      const ds = (-B[0] * C[2] + B[1] * C[1]) / det;
      const rn = r + dr, sn = s + ds;
      const ear = Math.abs(dr / rn) * 100, eas = Math.abs(ds / sn) * 100;
      fin = ear < es && eas < es;
      rows.push([k, r, s, B[1], B[0], C[1], C[2], C[3], dr, ds, ear, eas, fin ? 'fin' : '']);
      r = rn; s = sn;
      if (fin) break;
    }
    if (!rows.length) break;
    if (!fin) { converged = false; notes.push('La pasada ' + pasada + ' no alcanzó el error soportado.'); }
    const q = B.slice(2).reverse();          // a_n ... a_2 -> nuevo polinomio
    tables.push({
      title: `Pasada ${pasada} — factor x² − (${fmtN(r)})x − (${fmtN(s)}) · grado ${n}`,
      cols: ['No. Ite.', 'r', 's', 'b1', 'b0', 'c1', 'c2', 'c3', 'Δr', 'Δs', 'Ea,r (%)', 'Ea,s (%)', 'Es (%)'],
      rows, last: rows.length - 1
    });
    cuad(r, s).forEach(z => raices.push(z));
    a = q;
  }
  if (a.length === 3) { const [c2, c1, c0] = a; const d = c1 * c1 - 4 * c2 * c0; if (d >= 0) { raices.push([(-c1 + Math.sqrt(d)) / (2 * c2), 0], [(-c1 - Math.sqrt(d)) / (2 * c2), 0]); } else raices.push([-c1 / (2 * c2), Math.sqrt(-d) / (2 * c2)], [-c1 / (2 * c2), -Math.sqrt(-d) / (2 * c2)]); }
  else if (a.length === 2) raices.push([-a[1] / a[0], 0]);
  const rootRows = raices.map((z, k) => [k + 1, z[0], z[1], z[1] === 0 ? 'real' : 'compleja']);
  const poly = x => original.reduce((acc, c) => acc * x + c, 0);
  const reales = raices.filter(z => z[1] === 0).map(z => z[0]);
  const [lo, hi] = rango(reales.length ? reales : [-1, 1], 0.4);
  return {
    summary: [['Grado', original.length - 1], ['Raíces halladas', raices.length], ['Error soportado', fmtPct(es)]],
    converged,
    tables: [
      ...tables,
      { title: 'Raíces del polinomio', cols: ['#', 'Parte real', 'Parte imaginaria', 'Tipo'], rows: rootRows, last: -1 }
    ],
    charts: [{
      title: 'Polinomio y raíces reales',
      series: [
        { label: 'P(x)', points: curva(poly, lo, hi), line: true },
        { label: 'Eje x', points: [{ x: lo, y: 0 }, { x: hi, y: 0 }], line: true, dash: true, muted: true },
        { label: 'Raíces reales', points: reales.map(x => ({ x, y: 0 })), line: false, big: true }
      ]
    }],
    notes
  };
}

const fmtN = x => (Math.round(x * 1e6) / 1e6).toString();
