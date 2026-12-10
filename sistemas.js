const sub = n => 'X' + String(n).split('').map(c => '₀₁₂₃₄₅₆₇₈₉'[+c]).join('');

export function matTable(title, M, colLabels, rowLabel = 'i') {
  const n = M[0].length;
  const cols = [rowLabel, ...(colLabels || Array.from({ length: n }, (_, j) => String(j + 1)))];
  return { title, cols, rows: M.map((r, i) => [i + 1, ...r]), last: -1, compact: true };
}

export function matVec(A, x) { return A.map(r => r.reduce((s, a, j) => s + a * x[j], 0)); }

export function resolverGauss(A, b) {
  const n = b.length;
  const M = A.map((r, i) => [...r, b[i]]);
  for (let k = 0; k < n; k++) {
    let p = k;
    for (let i = k + 1; i < n; i++) if (Math.abs(M[i][k]) > Math.abs(M[p][k])) p = i;
    if (Math.abs(M[p][k]) < 1e-14) throw new Error('El sistema es singular.');
    [M[k], M[p]] = [M[p], M[k]];
    for (let i = k + 1; i < n; i++) {
      const f = M[i][k] / M[k][k];
      for (let j = k; j <= n; j++) M[i][j] -= f * M[k][j];
    }
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = M[i][n];
    for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j];
    x[i] = s / M[i][i];
  }
  return x;
}

function resultados(x, extra = []) {
  return [...x.map((v, i) => [sub(i + 1), v]), ...extra];
}

function verificacion(A, x, b) {
  const ax = matVec(A, x);
  const rows = ax.map((v, i) => [i + 1, v, b[i], Math.abs(v - b[i])]);
  return { title: 'Comprobación: A·X contra B', cols: ['Fila', 'A·X', 'B', '|A·X − B|'], rows, last: -1, compact: true };
}

export function gaussSeidel(v) {
  const { A, b, x0, es } = v;
  const n = b.length, maxIt = v.maxit || 100;
  for (let i = 0; i < n; i++) if (A[i][i] === 0) throw new Error('Hay un cero en la diagonal principal (fila ' + (i + 1) + '). Reordena las ecuaciones.');
  const dominante = A.every((r, i) => Math.abs(r[i]) >= r.reduce((s, a, j) => (j === i ? s : s + Math.abs(a)), 0));
  let x = x0.slice();
  const rows = [{ k: 0, x: x.slice(), ea: null }];
  let fin = false;
  for (let k = 1; k <= maxIt; k++) {
    const old = x.slice(), ea = [];
    for (let i = 0; i < n; i++) {
      let s = b[i];
      for (let j = 0; j < n; j++) if (j !== i) s -= A[i][j] * x[j];
      const nv = s / A[i][i];
      ea.push(nv === 0 ? (old[i] === 0 ? 0 : 100) : Math.abs((nv - old[i]) / nv) * 100);
      x[i] = nv;
    }
    fin = ea.every(e => e <= es);
    rows.push({ k, x: x.slice(), ea, fin });
    if (fin || !x.every(Number.isFinite)) break;
  }
  const cols = ['No. Ite.', ...x.map((_, i) => sub(i + 1)), ...x.map((_, i) => `Ea${i + 1} (%)`), 'Es (%)'];
  const trows = rows.map(r => [r.k, ...r.x, ...(r.ea || x.map(() => null)), r.fin ? 'fin' : '']);
  const last = rows.length - 1;
  const ult = rows[last];
  const series = x.map((_, i) => ({ label: sub(i + 1), points: rows.map(r => ({ x: r.k, y: r.x[i] })), line: true }));
  return {
    summary: [['N° de iteraciones', last], ['Error soportado', { pct: es }], ...resultados(ult.x)],
    converged: fin,
    tables: [{ title: 'Tabla de iteraciones', cols, rows: trows, last }, verificacion(A, ult.x, b)],
    charts: [{ title: 'Convergencia de las incógnitas', series, xlabel: 'Iteración' }],
    notes: [...(dominante ? [] : ['La matriz no es diagonalmente dominante: la convergencia no está garantizada.']), ...(fin ? [] : ['No alcanzó el error soportado en el máximo de iteraciones.'])]
  };
}

export function descomposicionLU(v) {
  const { A, b } = v;
  const n = b.length;
  const L = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
  const U = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let k = 0; k < n; k++) {
    for (let j = k; j < n; j++) {
      let s = A[k][j];
      for (let p = 0; p < k; p++) s -= L[k][p] * U[p][j];
      U[k][j] = s;
    }
    if (Math.abs(U[k][k]) < 1e-14) throw new Error('Pivote cero en la fila ' + (k + 1) + ': esta descomposición sin pivoteo no se puede hacer. Reordena las ecuaciones.');
    for (let i = k + 1; i < n; i++) {
      let s = A[i][k];
      for (let p = 0; p < k; p++) s -= L[i][p] * U[p][k];
      L[i][k] = s / U[k][k];
    }
  }
  const d = new Array(n).fill(0);
  for (let i = 0; i < n; i++) { let s = b[i]; for (let j = 0; j < i; j++) s -= L[i][j] * d[j]; d[i] = s; }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) { let s = d[i]; for (let j = i + 1; j < n; j++) s -= U[i][j] * x[j]; x[i] = s / U[i][i]; }
  const labels = Array.from({ length: n }, (_, j) => String(j + 1));
  return {
    summary: resultados(x),
    converged: true,
    tables: [
      matTable('L (triangular inferior, diagonal = 1)', L, labels),
      matTable('U (triangular superior)', U, labels),
      { title: 'Sustitución hacia adelante: L·D = B', cols: ['i', 'B', 'D'], rows: d.map((v2, i) => [i + 1, b[i], v2]), last: -1, compact: true },
      { title: 'Sustitución hacia atrás: U·X = D', cols: ['i', 'D', 'X'], rows: x.map((v2, i) => [i + 1, d[i], v2]), last: -1, compact: true },
      verificacion(A, x, b)
    ],
    charts: [], notes: []
  };
}

export function cholesky(v) {
  const { A, b } = v;
  const n = b.length;
  for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) if (Math.abs(A[i][j] - A[j][i]) > 1e-9 * (1 + Math.abs(A[i][j]))) throw new Error('La matriz A debe ser simétrica (falla A[' + (i + 1) + '][' + (j + 1) + '] ≠ A[' + (j + 1) + '][' + (i + 1) + ']).');
  const L = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let k = 0; k < n; k++) {
    for (let i = 0; i < k; i++) {
      let s = A[k][i];
      for (let j = 0; j < i; j++) s -= L[i][j] * L[k][j];
      L[k][i] = s / L[i][i];
    }
    let s = A[k][k];
    for (let j = 0; j < k; j++) s -= L[k][j] * L[k][j];
    if (s <= 0) throw new Error('La matriz no es definida positiva (raíz de un número ≤ 0 en la fila ' + (k + 1) + ').');
    L[k][k] = Math.sqrt(s);
  }
  const LT = L[0].map((_, j) => L.map(r => r[j]));
  const d = new Array(n).fill(0);
  for (let i = 0; i < n; i++) { let s = b[i]; for (let j = 0; j < i; j++) s -= L[i][j] * d[j]; d[i] = s / L[i][i]; }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) { let s = d[i]; for (let j = i + 1; j < n; j++) s -= LT[i][j] * x[j]; x[i] = s / LT[i][i]; }
  const labels = Array.from({ length: n }, (_, j) => String(j + 1));
  return {
    summary: resultados(x),
    converged: true,
    tables: [
      matTable('L', L, labels),
      matTable('Lᵀ', LT, labels),
      { title: 'Sustitución hacia adelante: L·D = B', cols: ['i', 'B', 'D'], rows: d.map((v2, i) => [i + 1, b[i], v2]), last: -1, compact: true },
      { title: 'Sustitución hacia atrás: Lᵀ·X = D', cols: ['i', 'D', 'X'], rows: x.map((v2, i) => [i + 1, d[i], v2]), last: -1, compact: true },
      verificacion(A, x, b)
    ],
    charts: [], notes: []
  };
}

export function thomas(v) {
  const { A, b } = v;
  const n = b.length;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (Math.abs(i - j) > 1 && A[i][j] !== 0) throw new Error('La matriz no es tridiagonal: A[' + (i + 1) + '][' + (j + 1) + '] debe ser 0.');
  const e = new Array(n).fill(0), f = new Array(n).fill(0), g = new Array(n).fill(0), r = b.slice();
  for (let i = 0; i < n; i++) { f[i] = A[i][i]; if (i > 0) e[i] = A[i][i - 1]; if (i < n - 1) g[i] = A[i][i + 1]; }
  const e0 = e.slice(), f0 = f.slice();
  for (let k = 1; k < n; k++) {
    if (f[k - 1] === 0) throw new Error('Pivote cero en la fila ' + k + '.');
    e[k] = e[k] / f[k - 1];
    f[k] = f[k] - e[k] * g[k - 1];
  }
  const d = r.slice();
  for (let k = 1; k < n; k++) d[k] = d[k] - e[k] * d[k - 1];
  const x = new Array(n).fill(0);
  x[n - 1] = d[n - 1] / f[n - 1];
  for (let k = n - 2; k >= 0; k--) x[k] = (d[k] - g[k] * x[k + 1]) / f[k];
  const L = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : j === i - 1 ? e[i] : 0)));
  const U = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? f[i] : j === i + 1 ? g[i] : 0)));
  const labels = Array.from({ length: n }, (_, j) => String(j + 1));
  return {
    summary: resultados(x),
    converged: true,
    tables: [
      { title: 'Vectores de la matriz tridiagonal', cols: ['i', 'e (subdiagonal)', 'f (diagonal)', 'g (superdiagonal)', 'B'], rows: e0.map((_, i) => [i + 1, i ? e0[i] : null, f0[i], i < n - 1 ? g[i] : null, b[i]]), last: -1, compact: true },
      matTable('L', L, labels),
      matTable('U', U, labels),
      { title: 'Sustitución hacia adelante: L·D = B', cols: ['i', 'B', 'D'], rows: d.map((v2, i) => [i + 1, b[i], v2]), last: -1, compact: true },
      { title: 'Sustitución hacia atrás: U·X = D', cols: ['i', 'D', 'X'], rows: x.map((v2, i) => [i + 1, d[i], v2]), last: -1, compact: true },
      verificacion(A, x, b)
    ],
    charts: [], notes: []
  };
}
