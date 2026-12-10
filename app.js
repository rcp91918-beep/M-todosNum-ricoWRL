import { el, buildForm, renderResult, destroyCharts, state } from './ui.js';
import { GRUPOS, METODOS } from './methods.js';

export const VERSION = '1.0';

const $ = s => document.querySelector(s);
const main = $('#main'), nav = $('#nav');

/* ---------- MathLive ---------- */
try {
  const ML = window.MathLive || {};
  if (ML.MathfieldElement) {
    ML.MathfieldElement.soundsDirectory = null;
    ML.MathfieldElement.plonkSound = null;
    ML.MathfieldElement.keypressSound = null;
  }
} catch (e) { /* sin ajustes */ }

/* ---------- menú ---------- */
function buildNav() {
  nav.innerHTML = '';
  nav.append(el('a', { href: '#/', class: 'navhome' }, '🏠 Inicio'));
  GRUPOS.forEach(g => {
    nav.append(el('div', { class: 'navgroup' }, `${g.num}. ${g.nombre}`));
    METODOS.filter(m => m.grupo === g.id).forEach(m => nav.append(el('a', { href: '#/' + m.id, 'data-id': m.id }, m.nombre)));
  });
}

function home() {
  destroyCharts();
  main.innerHTML = '';
  main.append(el('h1', {}, 'Métodos Numéricos'), el('p', { class: 'lead' }, 'Elige un método. Cada uno replica los cálculos de su hoja de Excel y muestra la tabla de iteraciones y la gráfica.'));
  GRUPOS.forEach(g => {
    main.append(el('h2', { class: 'grp' }, el('span', { class: 'num' }, g.num), g.nombre));
    const grid = el('div', { class: 'cards' });
    METODOS.filter(m => m.grupo === g.id).forEach(m => grid.append(el('a', { class: 'mcard', href: '#/' + m.id }, el('b', {}, m.nombre), el('span', {}, m.desc))));
    main.append(grid);
  });
}

function metodo(m) {
  destroyCharts();
  main.innerHTML = '';
  const { form, read } = buildForm(m);
  const out = el('div', { class: 'out', 'aria-live': 'polite' });
  const err = el('div', { class: 'banner err', hidden: true });
  const run = el('button', { type: 'submit', class: 'primary' }, 'Calcular');
  const reset = el('button', { type: 'button', class: 'ghost', onclick: () => metodo(m) }, 'Restablecer ejemplo');
  form.append(el('div', { class: 'actions' }, run, reset));
  form.addEventListener('submit', ev => {
    ev.preventDefault();
    err.hidden = true;
    try {
      const v = read();
      const res = m.run(v);
      renderResult(res, out);
      out.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (e) {
      out.innerHTML = '';
      destroyCharts();
      err.textContent = e.message || String(e);
      err.hidden = false;
      err.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  });
  const g = GRUPOS.find(x => x.id === m.grupo);
  main.append(el('div', { class: 'crumb' }, el('a', { href: '#/' }, 'Inicio'), ' › ', g.nombre), el('h1', {}, m.nombre), form, err, out);
}

function route() {
  const id = (location.hash || '#/').slice(2);
  const m = METODOS.find(x => x.id === id);
  nav.querySelectorAll('a').forEach(a => a.classList.toggle('on', a.dataset.id === id));
  document.body.classList.remove('menu-open');
  if (m) { document.title = m.nombre + ' · Métodos Numéricos'; metodo(m); } else { document.title = 'Métodos Numéricos'; home(); }
  window.scrollTo(0, 0);
}

/* ---------- ajustes ---------- */
const dec = $('#dec');
try { const s = localStorage.getItem('mn-dec'); if (s) { dec.value = s; state.dec = +s; } } catch (e) { /* sin almacenamiento */ }
dec.addEventListener('change', () => {
  state.dec = +dec.value;
  try { localStorage.setItem('mn-dec', dec.value); } catch (e) { /* nada */ }
  const f = document.querySelector('form.form');
  if (f && document.querySelector('.out .summary')) f.requestSubmit();
});
$('#burger').addEventListener('click', () => document.body.classList.toggle('menu-open'));
$('#scrim').addEventListener('click', () => document.body.classList.remove('menu-open'));
$('#ver').textContent = 'Versión ' + VERSION;

buildNav();
window.addEventListener('hashchange', route);
route();

/* ---------- instalación y sin conexión ---------- */
let deferred = null;
const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const bar = $('#install');

function showSteps() {
  const dlg = $('#steps');
  dlg.showModal();
}
function setupInstall() {
  let hidden = false;
  try { hidden = localStorage.getItem('mn-install-hidden') === VERSION; } catch (e) { /* nada */ }
  if (standalone() || hidden) return;
  bar.hidden = false;
  $('#install-yes').textContent = deferred ? 'Instalar' : 'Ver pasos';
}
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; setupInstall(); });
window.addEventListener('appinstalled', () => { bar.hidden = true; });
$('#install-yes').addEventListener('click', async () => {
  if (deferred) { deferred.prompt(); await deferred.userChoice; deferred = null; bar.hidden = true; } else showSteps();
});
$('#install-no').addEventListener('click', () => { bar.hidden = true; try { localStorage.setItem('mn-install-hidden', VERSION); } catch (e) { /* nada */ } });
$('#steps-close').addEventListener('click', () => $('#steps').close());
if (isIOS) $('#steps').classList.add('ios');
setupInstall();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').then(reg => {
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) $('#update').hidden = false; });
    });
  }).catch(() => { /* sin sw */ });
  navigator.serviceWorker.ready.then(() => { $('#offline').textContent = 'Lista para usar sin internet'; });
}
$('#update').addEventListener('click', () => location.reload());
