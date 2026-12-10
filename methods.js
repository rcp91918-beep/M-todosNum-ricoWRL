import * as R from './numerics/raices.js';
import * as S from './numerics/sistemas.js';
import * as A from './numerics/ajuste.js';
import * as I from './numerics/integracion.js';

const fx = (k, label, def, extra = {}) => ({ type: 'fx', k, label, def, ...extra });
const num = (k, label, def, extra = {}) => ({ type: 'num', k, label, def, ...extra });
const int = (k, label, def, extra = {}) => ({ type: 'int', k, label, def, ...extra });
const es = def => num('es', 'Error soportado Es (%)', def, { min: 0 });
const maxit = () => int('maxit', 'Máximo de iteraciones', 100, { min: 1, max: 1000 });

const POLI = '0.2+25x-900x^{4}+400x^{5}-200x^{2}+675x^{3}';
const integ = (extra = []) => [fx('f', 'f(x)', POLI), num('a', 'Límite inferior a', 0), num('b', 'Límite superior b', 0.8), ...extra, num('real', 'Valor real (opcional)', '', { optional: true, hint: 'Si lo dejas vacío se usa un valor de referencia calculado con alta precisión.' })];
const lnPts = [[1, 0], [4, 1.386294361119891], [6, 1.791759469228055], [5, 1.6094379124341003], [8, 2.0794415416798357]];

export const GRUPOS = [
  { id: 'raices', num: 1, nombre: 'Raíces de ecuaciones' },
  { id: 'sistemas', num: 2, nombre: 'Sistemas de ecuaciones lineales' },
  { id: 'ajuste', num: 3, nombre: 'Ajuste de curvas' },
  { id: 'integracion', num: 4, nombre: 'Integración numérica' }
];

export const METODOS = [
  /* ---- raíces ---- */
  { id: 'biseccion', grupo: 'raices', nombre: 'Bisección', desc: 'intervalo [XL, XU]',
    inputs: [fx('f', 'f(x)', '\\sqrt{\\frac{9.81\\cdot 80}{x}}\\cdot\\tanh\\left(\\sqrt{\\frac{9.81\\cdot x}{80}}\\cdot 4\\right)-36'), num('xl', 'XL', 0.1), num('xu', 'XU', 0.2), es(1.12), maxit()], run: R.biseccion },
  { id: 'falsa', grupo: 'raices', nombre: 'Falsa posición', desc: 'intervalo [XL, XU]',
    inputs: [fx('f', 'f(x)', 'x^{3}-1.9x-2.4'), num('xl', 'XL', 1), num('xu', 'XU', 2), es(0.001), maxit()], run: R.falsaPosicion },
  { id: 'puntofijo', grupo: 'raices', nombre: 'Punto fijo', desc: 'g(x) y x₀',
    inputs: [fx('g', 'g(x)  (despeje x = g(x))', 'e^{-x}'), fx('f', 'f(x)  (opcional, solo para la gráfica)', 'e^{-x}-x', { optional: true }), num('x0', 'x₀ inicial', 0), es(0.1), maxit()], run: R.puntoFijo },
  { id: 'newton', grupo: 'raices', nombre: 'Newton-Raphson', desc: 'f(x), f′(x), x₀',
    inputs: [fx('f', 'f(x)', 'e^{-x}-x'), fx('df', "f′(x)  (opcional: vacío = se deriva sola)", '-e^{-x}-1', { optional: true }), num('x0', 'x₀ inicial', 0), es(0.1), maxit()], run: R.newtonRaphson },
  { id: 'secante', grupo: 'raices', nombre: 'Secante', desc: 'x₋₁ y x₀',
    inputs: [fx('f', 'f(x)', 'e^{-x}-x'), num('x0', 'Xi-1 (primer valor)', 0), num('x1', 'Xi (segundo valor)', 1), es(0.1), maxit()], run: R.secante },
  { id: 'muller', grupo: 'raices', nombre: 'Müller', desc: '3 valores iniciales',
    inputs: [fx('f', 'f(x)', 'x^{3}-13x-12'), num('x0', 'X0', 4.5), num('x1', 'X1', 5.5), num('x2', 'X2', 5), es(0.1), maxit()], run: R.muller },
  { id: 'bairstow', grupo: 'raices', nombre: 'Bairstow', desc: 'coeficientes del polinomio',
    inputs: [{ type: 'coefs', k: 'coef', label: 'Coeficientes del polinomio (de mayor a menor grado)', def: [1, -3.5, 2.75, 2.125, -3.875, 1.25] }, num('r0', 'r₀ inicial', -1), num('s0', 's₀ inicial', -1), es(0.1), maxit()], run: R.bairstow },

  /* ---- sistemas ---- */
  { id: 'lu3', grupo: 'sistemas', nombre: 'Descomposición LU 3×3', desc: 'matriz A, vector B',
    inputs: [{ type: 'sistema', k: 'sis', label: 'Sistema A·X = B', nMin: 3, nMax: 3, def: { A: [[5, 1, 0], [2, 6, 1], [0, 1, 7]], b: [6, 8, 12] } }],
    run: v => S.descomposicionLU(v.sis) },
  { id: 'lu10', grupo: 'sistemas', nombre: 'Descomposición LU 10×10', desc: 'hasta 10 ecuaciones',
    inputs: [{ type: 'sistema', k: 'sis', label: 'Sistema A·X = B', nMin: 2, nMax: 10, def: {
      A: [[25, -3, 5, -2, 1, -4, 2, -1, 3, -2], [-4, 30, 2, -5, 3, 1, -2, 4, -1, 2], [3, -2, 28, 4, -3, 2, -1, 5, -4, 1], [-1, 4, -3, 32, 2, -5, 3, -2, 1, -4], [2, -1, 4, -3, 27, 5, -2, 1, -4, 3], [-5, 2, -1, 4, -2, 29, 3, -4, 2, 1], [1, -4, 3, -2, 5, -1, 31, 2, -3, 4], [-2, 3, -5, 1, -4, 2, -1, 26, 4, -3], [4, -1, 2, -4, 3, -2, 5, -1, 30, 2], [-3, 5, -2, 3, -1, 4, -4, 2, -5, 28]],
      b: [15, -22, 38, -10, 27, -31, 44, -18, 33, 12] } }],
    run: v => S.descomposicionLU(v.sis) },
  { id: 'cholesky', grupo: 'sistemas', nombre: 'Cholesky', desc: 'matriz simétrica',
    inputs: [{ type: 'sistema', k: 'sis', label: 'Sistema A·X = B (A simétrica y definida positiva)', nMin: 2, nMax: 10, def: { A: [[6, 15, 55], [15, 55, 225], [55, 225, 979]], b: [1, 1, 1] } }],
    run: v => S.cholesky(v.sis) },
  { id: 'thomas', grupo: 'sistemas', nombre: 'Thomas (tridiagonal)', desc: 'matriz tridiagonal',
    inputs: [{ type: 'sistema', k: 'sis', label: 'Sistema A·X = B (A tridiagonal)', nMin: 2, nMax: 10, def: { A: [[2.04, -1, 0, 0], [-1, 2.04, -1, 0], [0, -1, 2.04, -1], [0, 0, -1, 2.04]], b: [40.8, 0.8, 0.8, 200.8] } }],
    run: v => S.thomas(v.sis) },
  { id: 'gseidel', grupo: 'sistemas', nombre: 'Gauss-Seidel', desc: 'método iterativo',
    inputs: [{ type: 'sistema', k: 'sis', label: 'Sistema A·X = B (con valores iniciales X₀)', nMin: 2, nMax: 10, x0: true, def: { A: [[3, -0.1, -0.2], [0.1, 7, -0.3], [0.3, -0.2, 10]], b: [7.85, -19.3, 71.4] } }, es(0.1), maxit()],
    run: v => S.gaussSeidel({ A: v.sis.A, b: v.sis.b, x0: v.sis.x0, es: v.es, maxit: v.maxit }) },

  /* ---- ajuste de curvas ---- */
  { id: 'reglineal', grupo: 'ajuste', nombre: 'Regresión lineal', desc: 'puntos (x, y)',
    inputs: [{ type: 'datos', k: 'datos', label: 'Datos', cols: ['Xi', 'Yi'], nMin: 2, nMax: 40, def: [[1, 0.5], [2, 2.5], [3, 2], [4, 4], [5, 3.5], [6, 6], [7, 5.5]] }],
    run: v => A.regresionLineal({ x: v.datos.map(r => r[0]), y: v.datos.map(r => r[1]) }) },
  { id: 'regmultiple', grupo: 'ajuste', nombre: 'Regresión lineal múltiple', desc: 'Y(x₁, x₂, …)',
    inputs: [{ type: 'datosMulti', k: 'datos', label: 'Datos', kMin: 2, kMax: 5, kDef: 2, def: [[5, 0, 0], [10, 2, 1], [9, 2.5, 2], [0, 1, 3], [3, 4, 6], [27, 7, 2]] }],
    run: v => A.regresionMultiple(v.datos) },
  { id: 'regpoli', grupo: 'ajuste', nombre: 'Regresión polinomial', desc: 'grado m',
    inputs: [{ type: 'datos', k: 'datos', label: 'Datos', cols: ['Xi', 'Yi'], nMin: 3, nMax: 40, def: [[0, 2.1], [1, 7.7], [2, 13.6], [3, 27.2], [4, 40.9], [5, 61.1]] }, int('m', 'Grado del polinomio m', 2, { min: 1, max: 8 })],
    run: v => A.regresionPolinomial({ x: v.datos.map(r => r[0]), y: v.datos.map(r => r[1]), m: v.m }) },
  { id: 'newton3', grupo: 'ajuste', nombre: 'Interpolación de Newton (3.er grado)', desc: '4 puntos',
    inputs: [{ type: 'datos', k: 'datos', label: 'Puntos', cols: ['Xi', 'F(xi)'], fixedRows: true, def: lnPts.slice(0, 4), gen: 'fgen' }, fx('fgen', 'f(x) real (opcional): llena F(xi) y da el valor real', '\\ln\\left(x\\right)', { optional: true }), num('xp', 'Valor de x a interpolar', 2)],
    run: v => A.newtonInterpolacion({ x: v.datos.map(r => r[0]), y: v.datos.map(r => r[1]), xp: v.xp, real: v.real }) },
  { id: 'newton4', grupo: 'ajuste', nombre: 'Interpolación de Newton (4.º grado)', desc: '5 puntos',
    inputs: [{ type: 'datos', k: 'datos', label: 'Puntos', cols: ['Xi', 'F(xi)'], fixedRows: true, def: lnPts, gen: 'fgen' }, fx('fgen', 'f(x) real (opcional): llena F(xi) y da el valor real', '\\ln\\left(x\\right)', { optional: true }), num('xp', 'Valor de x a interpolar', 2)],
    run: v => A.newtonInterpolacion({ x: v.datos.map(r => r[0]), y: v.datos.map(r => r[1]), xp: v.xp, real: v.real }) },
  { id: 'lagrange', grupo: 'ajuste', nombre: 'Interpolación de Lagrange', desc: 'puntos (x, y)',
    inputs: [{ type: 'datos', k: 'datos', label: 'Puntos', cols: ['Xi', 'F(xi)'], nMin: 2, nMax: 12, def: lnPts.slice(0, 4), gen: 'fgen' }, fx('fgen', 'f(x) real (opcional): llena F(xi) y da el valor real', '\\ln\\left(x\\right)', { optional: true }), num('xp', 'Valor de x a interpolar', 2)],
    run: v => A.lagrangeInterpolacion({ x: v.datos.map(r => r[0]), y: v.datos.map(r => r[1]), xp: v.xp, real: v.real }) },

  /* ---- integración ---- */
  { id: 'trapecio', grupo: 'integracion', nombre: 'Trapecio múltiple', desc: 'f(x), a, b, n',
    inputs: integ([int('n', 'Número de segmentos n', 10, { min: 1, max: 5000 })]), run: I.trapecioMultiple },
  { id: 'simpson13s', grupo: 'integracion', nombre: 'Simpson 1/3 simple', desc: 'f(x), a, b',
    inputs: integ(), run: I.simpson13Simple },
  { id: 'simpson13m', grupo: 'integracion', nombre: 'Simpson 1/3 múltiple', desc: 'f(x), a, b, n par',
    inputs: integ([int('n', 'Número de segmentos n (par)', 4, { min: 2, max: 5000 })]), run: I.simpson13Multiple },
  { id: 'simpson38', grupo: 'integracion', nombre: 'Simpson 3/8', desc: 'f(x), a, b',
    inputs: integ(), run: I.simpson38 },
  { id: 'romberg', grupo: 'integracion', nombre: 'Romberg', desc: 'tabla de extrapolación',
    inputs: integ([int('niveles', 'Niveles k', 4, { min: 2, max: 8 })]), run: I.romberg },
  { id: 'gauss', grupo: 'integracion', nombre: 'Gauss-Legendre', desc: '2 a 5 puntos',
    inputs: integ(), run: I.gaussLegendre },
  { id: 'abiertas', grupo: 'integracion', nombre: 'Newton-Cotes abiertas', desc: '2 a 6 segmentos',
    inputs: integ(), run: I.newtonCotesAbiertas }
];
