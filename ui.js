import { compileFx } from './expr.js';

export const state = { dec: 6 };
const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v === true ? '' : v);
  }
  kids.flat().forEach(c => c != null && e.append(c.nodeType ? c : document.createTextNode(c)));
  return e;
};
export { el };

/* ---------- formato ---------- */
export function fmt(v) {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'object' && 'pct' in v) return fmt(v.pct) + ' %';
  if (typeof v === 'string') return v;
  if (typeof v === 'boolean') return v ? 'Sí' : 'No';
  if (!Number.isFinite(v)) return String(v);
  if (Number.isInteger(v) && Math.abs(v) < 1e12) return String(v);
  const a = Math.abs(v);
  if (a !== 0 && (a >= 1e9 || a < Math.pow(10, -state.dec))) return v.toExponential(Math.max(state.dec - 2, 3));
  return v.toFixed(state.dec);
}

const parseNum = s => {
  const t = String(s).trim().replace(',', '.');
  if (t === '') return NaN;
  const n = Number(t);
  return n;
};

/* ---------- campos de entrada ---------- */
function labelOf(inp, ctrl) {
  return el('div', { class: 'field' + (inp.type === 'fx' ? ' wide' : '') }, el('label', {}, inp.label), ctrl, inp.hint ? el('small', {}, inp.hint) : null);
}

function mathField(inp) {
  const mf = document.createElement('math-field');
  mf.className = 'mf';
  mf.setAttribute('math-virtual-keyboard-policy', 'auto');
  mf.setAttribute('aria-label', inp.label);
  const set = () => { try { mf.value = inp.def || ''; } catch (e) { /* aún no listo */ } };
  set();
  customElements.whenDefined('math-field').then(set);
  return {
    node: labelOf(inp, mf),
    read() {
      const t = (mf.value || '').trim();
      if (!t) { if (inp.optional) return ''; throw new Error('Falta escribir ' + inp.label + '.'); }
      try { compileFx(t); } catch (e) { throw new Error(inp.label + ': ' + e.message); }
      return t;
    }
  };
}

function numField(inp) {
  const i = el('input', { type: 'text', inputmode: 'decimal', value: inp.def ?? '', autocomplete: 'off' });
  return {
    node: labelOf(inp, i),
    read() {
      const s = i.value.trim();
      if (s === '' && inp.optional) return null;
      const n = parseNum(s);
      if (!Number.isFinite(n)) throw new Error('Escribe un número válido en «' + inp.label + '».');
      if (inp.int && !Number.isInteger(n)) throw new Error('«' + inp.label + '» debe ser un entero.');
      if (inp.min != null && n < inp.min) throw new Error('«' + inp.label + '» debe ser ≥ ' + inp.min + '.');
      if (inp.max != null && n > inp.max) throw new Error('«' + inp.label + '» debe ser ≤ ' + inp.max + '.');
      return n;
    }
  };
}

function cell(val = '', extra = {}) {
  return el('input', { type: 'text', inputmode: 'decimal', value: val, autocomplete: 'off', class: 'cell', ...extra });
}

function pasteGrid(grid, tbody, getCells, onNeedRows) {
  tbody.addEventListener('paste', ev => {
    const t = (ev.clipboardData || window.clipboardData).getData('text');
    if (!t) return;
    const target = ev.target.closest('input');
    if (!target) return;
    const rows = t.replace(/\r/g, '').split('\n').filter(r => r.length).map(r => r.split(/\t|;/));
    if (rows.length === 1 && rows[0].length === 1) return;
    ev.preventDefault();
    const all = getCells();
    const pos = all.findIndex(r => r.includes(target));
    const col = all[pos].indexOf(target);
    if (onNeedRows) onNeedRows(pos + rows.length);
    const now = getCells();
    rows.forEach((r, i) => r.forEach((v, j) => { const c = now[pos + i] && now[pos + i][col + j]; if (c) c.value = v.trim(); }));
  });
}

function sistemaField(inp) {
  const box = el('div', { class: 'field wide' });
  let n = inp.def.b.length;
  const wrap = el('div', { class: 'gridwrap' });
  const sel = el('select', {}, ...Array.from({ length: inp.nMax - inp.nMin + 1 }, (_, k) => el('option', { value: inp.nMin + k }, `${inp.nMin + k} × ${inp.nMin + k}`)));
  sel.value = n;
  if (inp.nMin === inp.nMax) sel.disabled = true;
  let cells = [];
  const build = () => {
    const A = cells.length ? cells.map(r => r.map(c => c.value)) : null;
    wrap.innerHTML = '';
    const table = el('table', { class: 'grid' });
    const head = el('tr', {}, el('th', {}), ...Array.from({ length: n }, (_, j) => el('th', {}, 'A' + (j + 1))), el('th', { class: 'sep' }, 'B'), inp.x0 ? el('th', { class: 'sep' }, 'X₀') : null);
    table.append(el('thead', {}, head));
    const tb = el('tbody');
    cells = [];
    for (let i = 0; i < n; i++) {
      const row = [];
      const tr = el('tr', {}, el('th', {}, 'F' + (i + 1)));
      for (let j = 0; j < n; j++) {
        const c = cell(A && A[i] && A[i][j] !== undefined ? A[i][j] : (inp.def.A[i] && inp.def.A[i][j] !== undefined ? inp.def.A[i][j] : (i === j ? 1 : 0)));
        row.push(c); tr.append(el('td', {}, c));
      }
      const cb = cell(A && A[i] && A[i][n] !== undefined ? A[i][n] : (inp.def.b[i] ?? 0));
      row.push(cb); tr.append(el('td', { class: 'sep' }, cb));
      if (inp.x0) { const cx = cell(A && A[i] && A[i][n + 1] !== undefined ? A[i][n + 1] : 0); row.push(cx); tr.append(el('td', { class: 'sep' }, cx)); }
      cells.push(row); tb.append(tr);
    }
    table.append(tb);
    pasteGrid(table, tb, () => cells);
    wrap.append(table);
  };
  sel.addEventListener('change', () => { n = +sel.value; build(); });
  build();
  box.append(el('label', {}, inp.label), el('div', { class: 'row' }, el('span', { class: 'chip' }, 'Tamaño'), sel, el('small', {}, 'Puedes pegar un rango copiado de Excel.')), wrap);
  return {
    node: box,
    read() {
      const A = [], b = [], x0 = [];
      cells.forEach((row, i) => {
        const vals = row.map((c, j) => {
          const v = parseNum(c.value);
          if (!Number.isFinite(v)) throw new Error('Dato no válido en la fila ' + (i + 1) + ', columna ' + (j + 1) + '.');
          return v;
        });
        A.push(vals.slice(0, n)); b.push(vals[n]); if (inp.x0) x0.push(vals[n + 1]);
      });
      return { A, b, x0 };
    }
  };
}

function datosField(inp) {
  const box = el('div', { class: 'field wide' });
  const cols = inp.cols;
  let rowsN = inp.def.length;
  const rowsSel = el('input', { type: 'number', min: inp.nMin || 2, max: inp.nMax || 40, value: rowsN, class: 'small' });
  const wrap = el('div', { class: 'gridwrap' });
  let cells = [];
  const build = n => {
    const old = cells.map(r => r.map(c => c.value));
    wrap.innerHTML = '';
    const table = el('table', { class: 'grid' });
    table.append(el('thead', {}, el('tr', {}, el('th', {}, 'n'), ...cols.map(c => el('th', {}, c)))));
    const tb = el('tbody'); cells = [];
    for (let i = 0; i < n; i++) {
      const row = cols.map((_, j) => cell(old[i] ? old[i][j] : (inp.def[i] ? inp.def[i][j] : '')));
      cells.push(row);
      tb.append(el('tr', {}, el('th', {}, i + 1), ...row.map(c => el('td', {}, c))));
    }
    table.append(tb);
    pasteGrid(table, tb, () => cells, need => { if (!inp.fixedRows) { const nn = Math.min(Math.max(need, rowsN), inp.nMax || 40); rowsSel.value = nn; rowsN = nn; build(nn); } });
    wrap.append(table);
  };
  rowsSel.addEventListener('change', () => { rowsN = Math.max(inp.nMin || 2, Math.min(inp.nMax || 40, +rowsSel.value || 2)); rowsSel.value = rowsN; build(rowsN); });
  build(rowsN);
  box.append(el('label', {}, inp.label), inp.fixedRows ? el('small', {}, `${rowsN} puntos fijos. Puedes pegar un rango copiado de Excel.`) : el('div', { class: 'row' }, el('span', { class: 'chip' }, 'Filas'), rowsSel, el('small', {}, 'Puedes pegar columnas copiadas de Excel.')), wrap);
  return {
    node: box,
    read() {
      return cells.map((row, i) => row.map((c, j) => {
        const v = parseNum(c.value);
        if (!Number.isFinite(v)) throw new Error(`Dato no válido en la fila ${i + 1}, columna «${cols[j]}».`);
        return v;
      }));
    },
    fill(col, vals) { vals.forEach((v, i) => { if (cells[i]) cells[i][col].value = String(+v.toPrecision(12)); }); },
    count: () => cells.length
  };
}

function datosMultiField(inp) {
  const box = el('div', { class: 'field wide' });
  let k = inp.kDef, n = inp.def.length;
  const wrap = el('div', { class: 'gridwrap' });
  const kSel = el('select', {}, ...Array.from({ length: inp.kMax - inp.kMin + 1 }, (_, q) => el('option', { value: inp.kMin + q }, `${inp.kMin + q} variable${inp.kMin + q > 1 ? 's' : ''} independiente${inp.kMin + q > 1 ? 's' : ''}`)));
  kSel.value = k;
  const rowsSel = el('input', { type: 'number', min: 3, max: 40, value: n, class: 'small' });
  let cells = [];
  const build = () => {
    const old = cells.map(r => r.map(c => c.value));
    wrap.innerHTML = '';
    const table = el('table', { class: 'grid' });
    table.append(el('thead', {}, el('tr', {}, el('th', {}, 'n'), el('th', {}, 'Y'), ...Array.from({ length: k }, (_, j) => el('th', {}, 'X' + (j + 1))))));
    const tb = el('tbody'); cells = [];
    for (let i = 0; i < n; i++) {
      const row = Array.from({ length: k + 1 }, (_, j) => cell(old[i] && old[i][j] !== undefined ? old[i][j] : (inp.def[i] && inp.def[i][j] !== undefined ? inp.def[i][j] : '')));
      cells.push(row);
      tb.append(el('tr', {}, el('th', {}, i + 1), ...row.map(c => el('td', {}, c))));
    }
    table.append(tb);
    pasteGrid(table, tb, () => cells, need => { if (need > n) { n = Math.min(need, 40); rowsSel.value = n; build(); } });
    wrap.append(table);
  };
  kSel.addEventListener('change', () => { k = +kSel.value; build(); });
  rowsSel.addEventListener('change', () => { n = Math.max(3, Math.min(40, +rowsSel.value || 3)); rowsSel.value = n; build(); });
  build();
  box.append(el('label', {}, inp.label), el('div', { class: 'row' }, kSel, el('span', { class: 'chip' }, 'Filas'), rowsSel), el('small', {}, 'Columnas: Y primero, luego X1, X2… Puedes pegar desde Excel.'), wrap);
  return {
    node: box,
    read() {
      const y = [], X = [];
      cells.forEach((row, i) => {
        const vals = row.map((c, j) => { const v = parseNum(c.value); if (!Number.isFinite(v)) throw new Error(`Dato no válido en la fila ${i + 1}, columna ${j === 0 ? 'Y' : 'X' + j}.`); return v; });
        y.push(vals[0]); X.push(vals.slice(1));
      });
      return { y, X };
    }
  };
}

function coefsField(inp) {
  const box = el('div', { class: 'field wide' });
  let g = inp.def.length - 1;
  const gSel = el('input', { type: 'number', min: 2, max: 12, value: g, class: 'small' });
  const wrap = el('div', { class: 'coefs' });
  let cells = [];
  const sup = k => String(k).split('').map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c]).join('');
  const build = () => {
    const old = cells.map(c => c.value);
    wrap.innerHTML = ''; cells = [];
    for (let k = 0; k <= g; k++) {
      const p = g - k;
      const c = cell(old[k] !== undefined && old.length === g + 1 ? old[k] : (inp.def.length === g + 1 ? inp.def[k] : 0));
      cells.push(c);
      wrap.append(el('div', { class: 'coef' }, el('span', {}, 'x' + (p === 0 ? '⁰' : p === 1 ? '' : sup(p))), c));
    }
  };
  gSel.addEventListener('change', () => { g = Math.max(2, Math.min(12, +gSel.value || 2)); gSel.value = g; build(); });
  build();
  box.append(el('label', {}, inp.label), el('div', { class: 'row' }, el('span', { class: 'chip' }, 'Grado'), gSel), wrap);
  return { node: box, read() { return cells.map((c, k) => { const v = parseNum(c.value); if (!Number.isFinite(v)) throw new Error('Coeficiente no válido en x^' + (g - k) + '.'); return v; }); } };
}

export function buildForm(method) {
  const form = el('form', { class: 'form', novalidate: true });
  const fields = {};
  method.inputs.forEach(inp => {
    let f;
    if (inp.type === 'fx') f = mathField(inp);
    else if (inp.type === 'num' || inp.type === 'int') f = numField({ ...inp, int: inp.type === 'int' });
    else if (inp.type === 'sistema') f = sistemaField(inp);
    else if (inp.type === 'datos') f = datosField(inp);
    else if (inp.type === 'datosMulti') f = datosMultiField(inp);
    else if (inp.type === 'coefs') f = coefsField(inp);
    fields[inp.k] = f;
    form.append(f.node);
  });
  const read = () => {
    const v = {};
    for (const [k, f] of Object.entries(fields)) v[k] = f.read();
    // y desde f(x), si el método lo pide
    method.inputs.forEach(inp => {
      if (inp.gen && v[inp.gen]) {
        const g = compileFx(v[inp.gen]);
        const xs = v[inp.k].map(r => r[0]);
        const ys = xs.map(g);
        if (!ys.every(Number.isFinite)) throw new Error('f(x) no está definida en alguno de los Xi.');
        fields[inp.k].fill(1, ys);
        v[inp.k] = xs.map((x, i) => [x, ys[i]]);
        if (v.xp != null) v.real = g(v.xp);
      }
    });
    return v;
  };
  return { form, read };
}

/* ---------- resultados ---------- */
let charts = [];
export function destroyCharts() { charts.forEach(c => c.destroy()); charts = []; }

const PALETTE = ['#38bdf8', '#a78bfa', '#34d399', '#f472b6', '#fb923c'];

function drawChart(spec, host) {
  const canvas = el('canvas');
  host.append(el('div', { class: 'chartbox' }, el('h3', {}, spec.title), el('div', { class: 'chartwrap' }, canvas)));
  let ci = 0;
  const datasets = spec.series.map(s => {
    let color = s.muted ? '#94a3b8' : s.accent ? '#f59e0b' : s.label === 'Raíz' ? '#22c55e' : PALETTE[ci++ % PALETTE.length];
    return {
      label: s.label, data: s.points, showLine: !!s.line, borderColor: color, backgroundColor: color,
      borderWidth: s.thin ? 1.4 : 2, borderDash: s.dash ? [6, 5] : [],
      pointRadius: s.line ? (s.thin ? 0 : 0) : (s.big ? 6 : 4), pointHoverRadius: 6, tension: 0, spanGaps: false
    };
  });
  const c = new Chart(canvas, {
    type: 'scatter', data: { datasets },
    options: {
      responsive: true, maintainAspectRatio: false, animation: false, parsing: false, normalized: true,
      scales: {
        x: { type: 'linear', title: { display: !!spec.xlabel, text: spec.xlabel || '' }, grid: { color: '#26334a' } },
        y: { type: 'linear', title: { display: !!spec.ylabel, text: spec.ylabel || '' }, grid: { color: '#26334a' } }
      },
      plugins: { legend: { labels: { usePointStyle: true, boxWidth: 8 } } }
    }
  });
  charts.push(c);
}

function tsv(t) {
  return [t.cols.join('\t'), ...t.rows.map(r => r.map(c => (c == null ? '' : (typeof c === 'number' ? String(c) : (typeof c === 'object' && 'pct' in c ? String(c.pct) : c)))).join('\t'))].join('\n');
}

function drawTable(t) {
  const table = el('table', { class: 'res' + (t.compact ? ' compact' : '') });
  table.append(el('thead', {}, el('tr', {}, ...t.cols.map(c => el('th', {}, c)))));
  const tb = el('tbody');
  t.rows.forEach((r, i) => tb.append(el('tr', { class: i === t.last ? 'last' : '' }, ...r.map((c, j) => el('td', { class: typeof c === 'string' && c === 'fin' ? 'fin' : (j === 0 && t.compact ? 'idx' : '') }, fmt(c))))));
  if (t.total) tb.append(el('tr', { class: 'total' }, ...t.total.map(c => el('td', {}, c == null ? '' : fmt(c)))));
  table.append(tb);
  const copy = el('button', { type: 'button', class: 'ghost', onclick: async e => {
    try { await navigator.clipboard.writeText(tsv(t)); e.target.textContent = 'Copiado ✓'; } catch (_) { e.target.textContent = 'No se pudo copiar'; }
    setTimeout(() => (e.target.textContent = 'Copiar para Excel'), 1600);
  } }, 'Copiar para Excel');
  return el('section', { class: 'tablebox' }, el('div', { class: 'thead' }, el('h3', {}, t.title), copy), el('div', { class: 'scroll' }, table));
}

export function renderResult(res, host) {
  destroyCharts();
  host.innerHTML = '';
  const status = res.converged === false
    ? el('div', { class: 'banner warn' }, 'Atención: el método no terminó con el error pedido. Revisa las notas.')
    : null;
  if (status) host.append(status);
  const cards = el('div', { class: 'summary' });
  res.summary.forEach(([k, v]) => cards.append(el('div', { class: 'card' + (k === 'Raíz aproximada' ? ' key' : '') }, el('span', {}, k), el('b', {}, fmt(v)))));
  host.append(el('h2', {}, 'Resultado'), cards);
  if (res.notes && res.notes.length) host.append(el('ul', { class: 'notes' }, ...res.notes.map(n => el('li', {}, n))));
  res.tables.forEach(t => host.append(drawTable(t)));
  const chartHost = el('div', { class: 'charts' });
  host.append(chartHost);
  res.charts.forEach(c => drawChart(c, chartHost));
}
