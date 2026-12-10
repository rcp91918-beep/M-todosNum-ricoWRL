import { compileFx } from '../expr.js';
import { curva } from './raices.js';

const GL = {
  2: { t: [-0.5773502691896257, 0.5773502691896257], w: [1, 1] },
  3: { t: [-0.7745966692414834, 0, 0.7745966692414834], w: [0.5555555555555556, 0.8888888888888888, 0.5555555555555556] },
  4: { t: [-0.8611363115940526, -0.3399810435848563, 0.3399810435848563, 0.8611363115940526], w: [0.3478548451374538, 0.6521451548625461, 0.6521451548625461, 0.3478548451374538] },
  5: { t: [-0.906179845938664, -0.5384693101056831, 0, 0.5384693101056831, 0.906179845938664], w: [0.2369268850561891, 0.4786286704993665, 0.5688888888888889, 0.4786286704993665, 0.2369268850561891] }
};

export function referencia(f, a, b) {
  const g = GL[5], P = 400;
  let s = 0;
  for (let p = 0; p < P; p++) {
    const lo = a + (b - a) * p / P, hi = a + (b - a) * (p + 1) / P;
    const c = (hi + lo) / 2, h = (hi - lo) / 2;
    for (let i = 0; i < 5; i++) s += g.w[i] * f(c + h * g.t[i]) * h;
  }
  return s;
}

function real(v, f) {
  if (v.real != null && Number.isFinite(v.real)) return { val: v.real, texto: 'Valor real' };
  return { val: referencia(f, v.a, v.b), texto: 'Valor de referencia' };
}

function resumen(I, v, f, extra = []) {
  const r = real(v, f);
  const et = r.val - I;
  return [
    ...extra,
    ['Integral aproximada I', I],
    [r.texto, r.val],
    ['Et = real − I', et],
    ['εt (%)', r.val === 0 ? '—' : { pct: Math.abs(et / r.val) * 100 }]
  ];
}

function grafica(f, a, b, xs) {
  const d = (b - a) * 0.05;
  return [{
    title: 'f(x) y puntos usados',
    series: [
      { label: 'f(x)', points: curva(f, a - d, b + d), line: true },
      { label: 'Puntos xi', points: xs.map(x => ({ x, y: f(x) })), line: false, big: true },
      { label: 'Eje x', points: [{ x: a - d, y: 0 }, { x: b + d, y: 0 }], line: true, dash: true, muted: true }
    ]
  }];
}

function puntos(f, a, b, n) {
  const h = (b - a) / n;
  return Array.from({ length: n + 1 }, (_, i) => { const x = a + i * h; return [i, x, f(x)]; });
}

function valida(v) {
  if (!(v.b > v.a)) throw new Error('Se necesita a < b.');
}

export function trapecioMultiple(v) {
  valida(v);
  const f = compileFx(v.f), n = v.n;
  if (!(n >= 1) || !Number.isInteger(n)) throw new Error('n debe ser un entero ≥ 1.');
  const P = puntos(f, v.a, v.b, n), h = (v.b - v.a) / n;
  const f0 = P[0][2], fn = P[n][2], s = P.slice(1, n).reduce((t, r) => t + r[2], 0);
  const I = (h / 2) * (f0 + 2 * s + fn);
  return {
    summary: resumen(I, v, f, [['h', h], ['F(x0)', f0], ['Σ F(xi), i = 1…n−1', s], ['F(xn)', fn]]),
    converged: true,
    tables: [{ title: 'Puntos de la integral', cols: ['i', 'Xi', 'F(xi)'], rows: P, last: -1, compact: true }],
    charts: grafica(f, v.a, v.b, P.map(r => r[1])), notes: ['I = (h/2)·[F(x0) + 2·ΣF(xi) + F(xn)]']
  };
}

export function simpson13Simple(v) {
  valida(v);
  const f = compileFx(v.f), P = puntos(f, v.a, v.b, 2), h = (v.b - v.a) / 2;
  const I = (h / 3) * (P[0][2] + 4 * P[1][2] + P[2][2]);
  return {
    summary: resumen(I, v, f, [['h', h]]),
    converged: true,
    tables: [{ title: 'Puntos de la integral', cols: ['i', 'Xi', 'F(xi)'], rows: P, last: -1, compact: true }],
    charts: grafica(f, v.a, v.b, P.map(r => r[1])), notes: ['I = (h/3)·[F(x0) + 4·F(x1) + F(x2)]']
  };
}

export function simpson13Multiple(v) {
  valida(v);
  const n = v.n;
  if (!Number.isInteger(n) || n < 2 || n % 2) throw new Error('n debe ser un entero par ≥ 2.');
  const f = compileFx(v.f), P = puntos(f, v.a, v.b, n), h = (v.b - v.a) / n;
  const impares = P.filter((r, i) => i % 2 === 1 && i < n).reduce((t, r) => t + r[2], 0);
  const pares = P.filter((r, i) => i % 2 === 0 && i > 0 && i < n).reduce((t, r) => t + r[2], 0);
  const I = (v.b - v.a) * (P[0][2] + 4 * impares + 2 * pares + P[n][2]) / (3 * n);
  return {
    summary: resumen(I, v, f, [['h', h], ['Σ F(xi) impares', impares], ['Σ F(xi) pares', pares], ['F(x0)', P[0][2]], ['F(xn)', P[n][2]]]),
    converged: true,
    tables: [{ title: 'Puntos de la integral', cols: ['i', 'Xi', 'F(xi)'], rows: P, last: -1, compact: true }],
    charts: grafica(f, v.a, v.b, P.map(r => r[1])), notes: ['I = (b−a)·[F(x0) + 4·ΣF(impares) + 2·ΣF(pares) + F(xn)] / (3n)']
  };
}

export function simpson38(v) {
  valida(v);
  const f = compileFx(v.f), P = puntos(f, v.a, v.b, 3), h = (v.b - v.a) / 3;
  const I = (3 * h / 8) * (P[0][2] + 3 * P[1][2] + 3 * P[2][2] + P[3][2]);
  return {
    summary: resumen(I, v, f, [['h', h]]),
    converged: true,
    tables: [{ title: 'Puntos de la integral', cols: ['i', 'Xi', 'F(xi)'], rows: P, last: -1, compact: true }],
    charts: grafica(f, v.a, v.b, P.map(r => r[1])), notes: ['I = (3h/8)·[F(x0) + 3·F(x1) + 3·F(x2) + F(x3)]']
  };
}

export function romberg(v) {
  valida(v);
  const f = compileFx(v.f), K = v.niveles;
  if (!Number.isInteger(K) || K < 2 || K > 8) throw new Error('Los niveles deben estar entre 2 y 8.');
  const { a, b } = v;
  const R = Array.from({ length: K }, () => new Array(K).fill(null));
  const filas = [];
  for (let j = 0; j < K; j++) {
    const n = 2 ** j, h = (b - a) / n;
    let s = f(a) + f(b);
    for (let i = 1; i < n; i++) s += 2 * f(a + i * h);
    R[j][0] = (h / 2) * s;
  }
  for (let k = 1; k < K; k++) for (let j = 0; j < K - k; j++) R[j][k] = (4 ** k * R[j + 1][k - 1] - R[j][k - 1]) / (4 ** k - 1);
  for (let j = 0; j < K; j++) filas.push([j + 1, 2 ** j, (b - a) / 2 ** j, ...R[j].slice(0, K - j), ...new Array(j).fill(null)]);
  const I = R[0][K - 1];
  return {
    summary: resumen(I, v, f, [['Integral ≈ I(1,' + K + ')', I]]).filter((r, i) => i !== 1),
    converged: true,
    tables: [{ title: 'Tabla de Romberg', cols: ['j', 'n (tramos)', 'h', ...Array.from({ length: K }, (_, k) => `k=${k + 1}  O(h^${2 * (k + 1)})`)], rows: filas, last: -1, compact: true }],
    charts: grafica(f, a, b, Array.from({ length: 2 ** (K - 1) + 1 }, (_, i) => a + (b - a) * i / 2 ** (K - 1))), notes: ['I(j,k) = [4^(k−1)·I(j+1,k−1) − I(j,k−1)] / (4^(k−1) − 1)']
  };
}

export function gaussLegendre(v) {
  valida(v);
  const f = compileFx(v.f), { a, b } = v;
  const c1 = (b - a) / 2, c2 = (b + a) / 2;
  const tablas = [], res = [];
  let usados = [];
  for (const n of [2, 3, 4, 5]) {
    const g = GL[n];
    const rows = g.t.map((t, i) => { const x = c2 + c1 * t; const fx = f(x); return [i + 1, t, g.w[i], x, fx, g.w[i] * fx]; });
    const I = c1 * rows.reduce((s, r) => s + r[5], 0);
    res.push([n, I]);
    tablas.push({ title: `n = ${n} puntos:  I ≈ (b − a)/2 · Σ wi·f(xi) = ${I}`, cols: ['i', 'ti', 'wi', 'xi', 'f(xi)', 'wi·f(xi)'], rows, last: -1, compact: true });
    if (n === 5) usados = rows.map(r => r[3]);
  }
  const r = real(v, f);
  const resRows = res.map(([n, I]) => [n, I, Math.abs(I - r.val)]);
  return {
    summary: [...res.map(([n, I]) => [`Integral con n = ${n}`, I]), [r.texto, r.val]],
    converged: true,
    tables: [{ title: 'Resumen por número de puntos', cols: ['n (puntos)', 'Integral ≈', 'Error absoluto'], rows: resRows, last: -1, compact: true }, ...tablas],
    charts: grafica(f, a, b, usados), notes: ['Cambio de variable: x = ((b−a)/2)·t + (b+a)/2']
  };
}

const NC = { 2: { c: [1], d: 1 }, 3: { c: [1, 1], d: 2 }, 4: { c: [2, -1, 2], d: 3 }, 5: { c: [11, 1, 1, 11], d: 24 }, 6: { c: [11, -14, 26, -14, 11], d: 20 } };

export function newtonCotesAbiertas(v) {
  valida(v);
  const f = compileFx(v.f), { a, b } = v;
  const r = real(v, f);
  const rows = [];
  for (const n of [2, 3, 4, 5, 6]) {
    const { c, d } = NC[n], h = (b - a) / n;
    const xs = c.map((_, i) => a + (i + 1) * h);
    const fs = xs.map(f);
    const I = (b - a) * c.reduce((s, ci, i) => s + ci * fs[i], 0) / d;
    const et = r.val - I;
    rows.push([n, c.length, h, I, et, r.val === 0 ? null : Math.abs(et / r.val) * 100, c.join(' , ') + ' / ' + d]);
  }
  const best = rows.reduce((m, x) => (Math.abs(x[4]) < Math.abs(m[4]) ? x : m));
  return {
    summary: [[r.texto, r.val], ['Mejor resultado (n segmentos)', best[0]], ['I del mejor', best[3]]],
    converged: true,
    tables: [{ title: 'Fórmulas de Newton-Cotes abiertas', cols: ['n (segmentos)', 'Puntos', 'h', 'I', 'Et = real − I', 'εt (%)', 'Coeficientes / divisor'], rows, last: -1, compact: true }],
    charts: grafica(f, a, b, []), notes: ['I = (b−a)·Σ ci·f(xi) / divisor, con xi = a + i·h, i = 1…n−1']
  };
}
