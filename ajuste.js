import { resolverGauss, matTable } from './sistemas.js';

const sum = a => a.reduce((s, v) => s + v, 0);
const sub = n => String(n).split('').map(c => '₀₁₂₃₄₅₆₇₈₉'[+c]).join('');

function estadistica(y, yhat, parametros) {
  const n = y.length, ym = sum(y) / n;
  const St = sum(y.map(v => (v - ym) ** 2));
  const Sr = sum(y.map((v, i) => (v - yhat[i]) ** 2));
  const gl = n - parametros;
  const Sy = n > 1 ? Math.sqrt(St / (n - 1)) : NaN;
  const Syx = gl > 0 ? Math.sqrt(Sr / gl) : NaN;
  const r2 = St === 0 ? NaN : (St - Sr) / St;
  return { n, ym, St, Sr, Sy, Syx, r2, r: Math.sqrt(Math.max(r2, 0)) };
}

function resumenEstadistica(e) {
  return [
    ['n', e.n], ['Ȳ', e.ym], ['St = Σ(yi − Ȳ)²', e.St], ['Sr', e.Sr],
    ['Sy', e.Sy], ['Sy/x', e.Syx],
    ['Criterio', e.Syx < e.Sy ? 'Es adecuado (Sy/x < Sy)' : 'No es adecuado (Sy/x ≥ Sy)'],
    ['r²', e.r2], ['r', e.r]
  ];
}

export function regresionLineal(v) {
  const { x, y } = v;
  const n = x.length;
  if (n < 2) throw new Error('Se necesitan al menos 2 puntos.');
  const sx = sum(x), sy = sum(y), sxx = sum(x.map(a => a * a)), sxy = sum(x.map((a, i) => a * y[i]));
  const den = n * sxx - sx * sx;
  if (den === 0) throw new Error('Todos los valores de x son iguales.');
  const a1 = (n * sxy - sx * sy) / den, a0 = sy / n - a1 * sx / n;
  const yhat = x.map(a => a0 + a1 * a);
  const e = estadistica(y, yhat, 2);
  const rows = x.map((a, i) => [i + 1, a, y[i], (y[i] - e.ym) ** 2, (y[i] - a0 - a1 * a) ** 2]);
  const lo = Math.min(...x), hi = Math.max(...x), d = (hi - lo) * 0.05;
  return {
    summary: [['a0', a0], ['a1', a1], ['Ecuación', `y = ${r6(a0)} ${a1 < 0 ? '−' : '+'} ${r6(Math.abs(a1))}·x`], ['x̄', sx / n], ['Σxi', sx], ['Σyi', sy], ['Σxi²', sxx], ['Σxi·yi', sxy], ...resumenEstadistica(e)],
    converged: true,
    tables: [{ title: 'Datos y sumas', cols: ['n', 'Xi', 'Yi', '(Yi − Ȳ)²', '(yi − a0 − a1·xi)²'], rows, last: -1, compact: true, total: ['Σ', sx, sy, e.St, e.Sr] }],
    charts: [{
      title: 'Datos y recta de regresión',
      series: [
        { label: 'Datos', points: x.map((a, i) => ({ x: a, y: y[i] })), line: false, big: true },
        { label: 'Recta', points: [{ x: lo - d, y: a0 + a1 * (lo - d) }, { x: hi + d, y: a0 + a1 * (hi + d) }], line: true }
      ]
    }],
    notes: ['Sy se calcula como √(St/(n−1)).']
  };
}

export function regresionPolinomial(v) {
  const { x, y, m } = v;
  const n = x.length;
  if (n < m + 1) throw new Error(`Para grado ${m} se necesitan al menos ${m + 1} puntos.`);
  const N = m + 1;
  const A = Array.from({ length: N }, (_, i) => Array.from({ length: N }, (_, j) => sum(x.map(a => a ** (i + j)))));
  const B = Array.from({ length: N }, (_, i) => sum(x.map((a, k) => a ** i * y[k])));
  const a = resolverGauss(A, B);
  const p = t => a.reduce((s, c, i) => s + c * t ** i, 0);
  const yhat = x.map(p);
  const e = estadistica(y, yhat, N);
  const rows = x.map((t, i) => [i + 1, t, y[i], yhat[i], (y[i] - e.ym) ** 2, (y[i] - yhat[i]) ** 2]);
  const lo = Math.min(...x), hi = Math.max(...x), d = (hi - lo) * 0.05;
  const pts = [];
  for (let k = 0; k <= 200; k++) { const t = lo - d + (hi - lo + 2 * d) * k / 200; pts.push({ x: t, y: p(t) }); }
  return {
    summary: [...a.map((c, i) => ['a' + sub(i), c]), ...resumenEstadistica(e)],
    converged: true,
    tables: [
      matTable('Sistema de ecuaciones normales: [A]·{a} = {B}', A.map((r, i) => [...r, B[i]]), [...a.map((_, i) => 'a' + sub(i)), 'B']),
      { title: 'Datos y sumas', cols: ['n', 'Xi', 'Yi', 'ŷi', '(Yi − Ȳ)²', '(yi − ŷi)²'], rows, last: -1, compact: true }
    ],
    charts: [{ title: `Datos y polinomio de grado ${m}`, series: [{ label: 'Datos', points: x.map((t, i) => ({ x: t, y: y[i] })), line: false, big: true }, { label: 'Polinomio', points: pts, line: true }] }],
    notes: []
  };
}

export function regresionMultiple(v) {
  const { X, y } = v;           // X: filas de [x1, x2, ...]
  const n = y.length, k = X[0].length;
  if (n < k + 1) throw new Error(`Se necesitan al menos ${k + 1} puntos.`);
  const Z = X.map(r => [1, ...r]);
  const N = k + 1;
  const A = Array.from({ length: N }, (_, i) => Array.from({ length: N }, (_, j) => sum(Z.map(r => r[i] * r[j]))));
  const B = Array.from({ length: N }, (_, i) => sum(Z.map((r, q) => r[i] * y[q])));
  const a = resolverGauss(A, B);
  const yhat = Z.map(r => sum(r.map((c, i) => c * a[i])));
  const e = estadistica(y, yhat, N);
  const rows = X.map((r, i) => [i + 1, y[i], ...r, yhat[i], (y[i] - e.ym) ** 2, (y[i] - yhat[i]) ** 2]);
  const cols = ['n', 'Y', ...X[0].map((_, i) => 'X' + (i + 1)), 'ŷ', '(Y − Ȳ)²', '(Y − ŷ)²'];
  const eq = 'y = ' + r6(a[0]) + a.slice(1).map((c, i) => (c < 0 ? ' − ' : ' + ') + r6(Math.abs(c)) + `·x${i + 1}`).join('');
  return {
    summary: [...a.map((c, i) => ['a' + sub(i), c]), ['Ecuación', eq], ...resumenEstadistica(e)],
    converged: true,
    tables: [
      matTable('Sistema de ecuaciones normales: [A]·{a} = {B}', A.map((r, i) => [...r, B[i]]), [...a.map((_, i) => 'a' + sub(i)), 'B']),
      { title: 'Datos y sumas', cols, rows, last: -1, compact: true }
    ],
    charts: [{
      title: 'Valores reales contra valores ajustados',
      xlabel: 'y real', ylabel: 'ŷ ajustado',
      series: [
        { label: 'Puntos', points: y.map((t, i) => ({ x: t, y: yhat[i] })), line: false, big: true },
        { label: 'Ajuste perfecto', points: [{ x: Math.min(...y), y: Math.min(...y) }, { x: Math.max(...y), y: Math.max(...y) }], line: true, dash: true, muted: true }
      ]
    }],
    notes: []
  };
}

function diferenciasDivididas(xs, ys) {
  const n = xs.length;
  const T = [ys.slice()];
  for (let o = 1; o < n; o++) {
    const prev = T[o - 1], cur = [];
    for (let i = 0; i < n - o; i++) cur.push((prev[i + 1] - prev[i]) / (xs[i + o] - xs[i]));
    T.push(cur);
  }
  return T;
}

export function newtonInterpolacion(v) {
  const { x, y, xp, real } = v;
  const n = x.length;
  if (new Set(x).size !== n) throw new Error('Los valores de x no deben repetirse.');
  const T = diferenciasDivididas(x, y);
  const nombres = ['f(xi)', 'primero', 'segundo', 'tercero', 'cuarto', 'quinto', 'sexto', 'séptimo', 'octavo', 'noveno'];
  const rows = x.map((xi, i) => [i, xi, ...T.map(col => (i < col.length ? col[i] : null))]);
  const b = T.map(c => c[0]);
  const pasos = [];
  let res = b[0], prod = 1;
  pasos.push([0, b[0], 1, res]);
  for (let k = 1; k < n; k++) { prod *= (xp - x[k - 1]); res += b[k] * prod; pasos.push([k, b[k], prod, res]); }
  const sumary = [['Resultado f' + (n - 1) + '(x)', res]];
  if (real != null && Number.isFinite(real)) { sumary.push(['Valor real', real]); sumary.push(['Error (%)', { pct: Math.abs(1 - res / real) * 100 }]); }
  const poly = t => { let r = b[0], p = 1; for (let k = 1; k < n; k++) { p *= (t - x[k - 1]); r += b[k] * p; } return r; };
  const lo = Math.min(...x, xp), hi = Math.max(...x, xp), d = (hi - lo) * 0.08;
  const pts = [];
  for (let k = 0; k <= 200; k++) { const t = lo - d + (hi - lo + 2 * d) * k / 200; pts.push({ x: t, y: poly(t) }); }
  return {
    summary: sumary,
    converged: true,
    tables: [
      { title: 'Diferencias divididas', cols: ['i', 'Xi', ...nombres.slice(0, n)], rows, last: -1, compact: true },
      { title: 'Construcción del polinomio de Newton', cols: ['k', 'bk', 'Π(x − xj)', 'Acumulado'], rows: pasos, last: pasos.length - 1, compact: true }
    ],
    charts: [{
      title: 'Polinomio interpolante',
      series: [
        { label: 'Polinomio', points: pts, line: true },
        { label: 'Puntos', points: x.map((t, i) => ({ x: t, y: y[i] })), line: false, big: true },
        { label: 'x buscado', points: [{ x: xp, y: res }], line: false, accent: true, big: true }
      ]
    }],
    notes: []
  };
}

export function lagrangeInterpolacion(v) {
  const { x, y, xp, real } = v;
  const n = x.length;
  if (new Set(x).size !== n) throw new Error('Los valores de x no deben repetirse.');
  const L = x.map((xi, i) => x.reduce((p, xj, j) => (j === i ? p : p * (xp - xj) / (xi - xj)), 1));
  const rows = x.map((xi, i) => [i, xi, y[i], L[i], L[i] * y[i]]);
  const res = sum(rows.map(r => r[4]));
  const sumary = [['P(x)', res]];
  if (real != null && Number.isFinite(real)) { sumary.push(['Valor real', real]); sumary.push(['Error (%)', { pct: Math.abs(1 - res / real) * 100 }]); }
  const poly = t => x.reduce((s, xi, i) => s + y[i] * x.reduce((p, xj, j) => (j === i ? p : p * (t - xj) / (xi - xj)), 1), 0);
  const lo = Math.min(...x, xp), hi = Math.max(...x, xp), d = (hi - lo) * 0.08;
  const pts = [];
  for (let k = 0; k <= 200; k++) { const t = lo - d + (hi - lo + 2 * d) * k / 200; pts.push({ x: t, y: poly(t) }); }
  return {
    summary: sumary,
    converged: true,
    tables: [{ title: 'Polinomios de Lagrange', cols: ['i', 'Xi', 'F(xi)', 'Li(x)', 'Li(x)·F(xi)'], rows, last: -1, compact: true, total: ['Σ', null, null, null, res] }],
    charts: [{
      title: 'Polinomio interpolante',
      series: [
        { label: 'Polinomio', points: pts, line: true },
        { label: 'Puntos', points: x.map((t, i) => ({ x: t, y: y[i] })), line: false, big: true },
        { label: 'x buscado', points: [{ x: xp, y: res }], line: false, accent: true, big: true }
      ]
    }],
    notes: []
  };
}

const r6 = c => (Math.round(c * 1e6) / 1e6).toString();
