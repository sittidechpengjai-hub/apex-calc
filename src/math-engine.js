/* ============================================================
   APEX Calc — Core Math, Complex, Symbolic CAS, Calculus,
   Matrix/Vector, Solvers & Statistics Engine (Pure JS, UMD)
   ============================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ApexMath = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const EPS = 1e-12;
  const BIG_EPS = 1e-9;

  // ---------- Complex Number Helpers ----------
  class Complex {
    constructor(re, im = 0) {
      this.re = Math.abs(re) < 1e-15 ? 0 : re;
      this.im = Math.abs(im) < 1e-15 ? 0 : im;
    }
    static from(v) {
      if (v instanceof Complex) return v;
      if (typeof v === 'number') return new Complex(v, 0);
      return new Complex(NaN, NaN);
    }
    static polar(r, theta) {
      return new Complex(r * Math.cos(theta), r * Math.sin(theta));
    }
    isReal(tol = 1e-10) { return Math.abs(this.im) <= tol * Math.max(1, Math.abs(this.re)); }
    isFinite() { return Number.isFinite(this.re) && Number.isFinite(this.im); }
    abs() { return Math.hypot(this.re, this.im); }
    abs2() { return this.re * this.re + this.im * this.im; }
    arg() { return Math.atan2(this.im, this.re); }
    conj() { return new Complex(this.re, -this.im); }
    neg() { return new Complex(-this.re, -this.im); }
    add(b) { b = Complex.from(b); return new Complex(this.re + b.re, this.im + b.im); }
    sub(b) { b = Complex.from(b); return new Complex(this.re - b.re, this.im - b.im); }
    mul(b) {
      b = Complex.from(b);
      return new Complex(this.re * b.re - this.im * b.im, this.re * b.im + this.im * b.re);
    }
    div(b) {
      b = Complex.from(b);
      const d = b.re * b.re + b.im * b.im;
      if (d === 0) return new Complex(NaN, NaN);
      return new Complex((this.re * b.re + this.im * b.im) / d, (this.im * b.re - this.re * b.im) / d);
    }
    exp() {
      const e = Math.exp(this.re);
      return new Complex(e * Math.cos(this.im), e * Math.sin(this.im));
    }
    ln() {
      return new Complex(Math.log(this.abs()), this.arg());
    }
    sqrt() {
      const r = this.abs();
      if (r === 0) return new Complex(0, 0);
      const re = Math.sqrt((r + this.re) / 2);
      const im = Math.sign(this.im || 1) * Math.sqrt(Math.max(0, (r - this.re) / 2));
      if (this.im === 0 && this.re < 0) return new Complex(0, Math.sqrt(-this.re));
      return new Complex(re, im);
    }
    pow(b) {
      b = Complex.from(b);
      if (this.re === 0 && this.im === 0) {
        if (b.re === 0 && b.im === 0) return new Complex(1, 0);
        if (b.re > 0) return new Complex(0, 0);
        return new Complex(NaN, NaN);
      }
      if (this.isReal(0) && b.isReal(0)) {
        const x = this.re, y = b.re;
        if (x >= 0 || Number.isInteger(y)) {
          return new Complex(Math.pow(x, y), 0);
        }
        // Negative base with fractional exponent
        const denom = approxFraction(y, 100);
        if (denom && denom.q % 2 === 1 && denom.err < 1e-10) {
          const mag = Math.pow(Math.abs(x), y);
          return new Complex((denom.p % 2 === 0 ? 1 : -1) * mag, 0);
        }
      }
      return b.mul(this.ln()).exp();
    }
    sin() {
      return new Complex(Math.sin(this.re) * Math.cosh(this.im), Math.cos(this.re) * Math.sinh(this.im));
    }
    cos() {
      return new Complex(Math.cos(this.re) * Math.cosh(this.im), -Math.sin(this.re) * Math.sinh(this.im));
    }
    tan() { return this.sin().div(this.cos()); }
    sinh() {
      return new Complex(Math.sinh(this.re) * Math.cos(this.im), Math.cosh(this.re) * Math.sin(this.im));
    }
    cosh() {
      return new Complex(Math.cosh(this.re) * Math.cos(this.im), Math.sinh(this.re) * Math.sin(this.im));
    }
    tanh() { return this.sinh().div(this.cosh()); }
    asin() {
      const i = new Complex(0, 1);
      const t = i.mul(this).add(new Complex(1, 0).sub(this.mul(this)).sqrt()).ln();
      return i.neg().mul(t);
    }
    acos() {
      return new Complex(Math.PI / 2, 0).sub(this.asin());
    }
    atan() {
      const i = new Complex(0, 1);
      return i.div(new Complex(2, 0)).mul(i.add(this).div(i.sub(this)).ln());
    }
  }

  // ---------- Special & Number Theory Functions ----------
  function gcd(a, b) {
    a = Math.abs(Math.round(a));
    b = Math.abs(Math.round(b));
    if (!Number.isFinite(a) || !Number.isFinite(b)) return NaN;
    while (b !== 0) { const t = b; b = a % b; a = t; }
    return a;
  }

  function lcm(a, b) {
    a = Math.abs(Math.round(a));
    b = Math.abs(Math.round(b));
    if (a === 0 || b === 0) return 0;
    return (a / gcd(a, b)) * b;
  }

  // Lanczos approximation for Gamma(z)
  const LANCZOS_G = 7;
  const LANCZOS_P = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7
  ];

  function gammaReal(z) {
    if (z < 0.5) {
      return Math.PI / (Math.sin(Math.PI * z) * gammaReal(1 - z));
    }
    z -= 1;
    let x = LANCZOS_P[0];
    for (let i = 1; i < LANCZOS_P.length; i++) {
      x += LANCZOS_P[i] / (z + i);
    }
    const t = z + LANCZOS_G + 0.5;
    return Math.sqrt(2 * Math.PI) * Math.pow(t, z + 0.5) * Math.exp(-t) * x;
  }

  function logGamma(z) {
    if (z <= 0) return NaN;
    if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
    z -= 1;
    let x = LANCZOS_P[0];
    for (let i = 1; i < LANCZOS_P.length; i++) x += LANCZOS_P[i] / (z + i);
    const t = z + LANCZOS_G + 0.5;
    return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
  }

  function factorial(n) {
    if (n < 0 && Number.isInteger(n)) return NaN;
    if (Number.isInteger(n) && n >= 0 && n <= 170) {
      let r = 1;
      for (let i = 2; i <= n; i++) r *= i;
      return r;
    }
    return gammaReal(n + 1);
  }

  function nCr(n, r) {
    n = Math.round(n); r = Math.round(r);
    if (n < 0 || r < 0 || r > n) return 0;
    if (r > n - r) r = n - r;
    if (n <= 170) {
      let res = 1;
      for (let i = 1; i <= r; i++) res = (res * (n - r + i)) / i;
      return Math.round(res);
    }
    return Math.exp(logGamma(n + 1) - logGamma(r + 1) - logGamma(n - r + 1));
  }

  function nPr(n, r) {
    n = Math.round(n); r = Math.round(r);
    if (n < 0 || r < 0 || r > n) return 0;
    let res = 1;
    for (let i = 0; i < r; i++) res *= (n - i);
    return res;
  }

  function erf(x) {
    const sign = x < 0 ? -1 : 1;
    x = Math.abs(x);
    const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741;
    const a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
    const t = 1 / (1 + p * x);
    const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
    return sign * y;
  }

  function erfc(x) { return 1 - erf(x); }

  function isPrime(n) {
    n = Math.round(n);
    if (n < 2) return false;
    if (n < 4) return true;
    if (n % 2 === 0 || n % 3 === 0) return false;
    for (let i = 5; i * i <= n; i += 6) {
      if (n % i === 0 || n % (i + 2) === 0) return false;
    }
    return true;
  }

  function primeFactors(n) {
    n = Math.floor(Math.abs(n));
    if (n < 2 || n > 1e14) return [];
    const factors = [];
    for (let p of [2, 3]) {
      let c = 0;
      while (n % p === 0) { n /= p; c++; }
      if (c > 0) factors.push({ p, e: c });
    }
    for (let i = 5; i * i <= n; i += 6) {
      for (let p of [i, i + 2]) {
        let c = 0;
        while (n % p === 0) { n /= p; c++; }
        if (c > 0) factors.push({ p, e: c });
      }
    }
    if (n > 1) factors.push({ p: n, e: 1 });
    return factors;
  }

  // ---------- Exact Fraction & Symbolic Display Recognition ----------
  function approxFraction(x, maxDen = 10000) {
    if (!Number.isFinite(x)) return null;
    const sign = x < 0 ? -1 : 1;
    x = Math.abs(x);
    if (x > 1e10) return null;
    let h1 = 1, h2 = 0, k1 = 0, k2 = 1;
    let b = x;
    for (let i = 0; i < 32; i++) {
      const a = Math.floor(b);
      const h = a * h1 + h2;
      const k = a * k1 + k2;
      if (k > maxDen) break;
      h2 = h1; h1 = h;
      k2 = k1; k1 = k;
      const err = Math.abs(x - h1 / k1);
      if (err < 1e-11) return { p: sign * h1, q: k1, err };
      if (Math.abs(b - a) < 1e-14) break;
      b = 1 / (b - a);
    }
    return { p: sign * h1, q: k1, err: Math.abs(x - h1 / k1) };
  }

  function simplifySqrtInt(n) {
    if (n <= 0 || !Number.isInteger(n)) return null;
    let out = 1, rem = n;
    for (let d = 2; d * d <= rem; d++) {
      while (rem % (d * d) === 0) {
        out *= d;
        rem /= d * d;
      }
    }
    return { out, rem };
  }

  function detectExactReal(x) {
    if (!Number.isFinite(x)) return null;
    if (Math.abs(x) < 1e-13) return { text: '0', html: '0' };
    if (Math.abs(x - Math.round(x)) < 1e-11 && Math.abs(x) < 1e12) {
      const s = String(Math.round(x));
      return { text: s, html: s };
    }
    // 1. Clean fraction
    const f = approxFraction(x, 1000);
    if (f && f.err < 1e-10 && f.q > 1) {
      return {
        text: `${f.p}/${f.q}`,
        html: `<span class="frac"><span class="num">${f.p}</span><span class="den">${f.q}</span></span>`
      };
    }
    // 2. Multiples of π
    const piF = approxFraction(x / Math.PI, 120);
    if (piF && piF.err < 1e-10 && piF.p !== 0) {
      const pAbs = Math.abs(piF.p);
      const sgn = piF.p < 0 ? '−' : '';
      const numTxt = pAbs === 1 ? 'π' : `${pAbs}π`;
      if (piF.q === 1) return { text: `${sgn}${numTxt}`, html: `${sgn}${numTxt}` };
      return {
        text: `${sgn}${numTxt}/${piF.q}`,
        html: `${sgn}<span class="frac"><span class="num">${numTxt}</span><span class="den">${piF.q}</span></span>`
      };
    }
    // 3. Multiples of e
    const eF = approxFraction(x / Math.E, 48);
    if (eF && eF.err < 1e-10 && eF.p !== 0 && Math.abs(eF.p) <= 24) {
      const pAbs = Math.abs(eF.p);
      const sgn = eF.p < 0 ? '−' : '';
      const numTxt = pAbs === 1 ? 'e' : `${pAbs}e`;
      if (eF.q === 1) return { text: `${sgn}${numTxt}`, html: `${sgn}${numTxt}` };
      return {
        text: `${sgn}${numTxt}/${eF.q}`,
        html: `${sgn}<span class="frac"><span class="num">${numTxt}</span><span class="den">${eF.q}</span></span>`
      };
    }
    // 4. Square root multiples: (p * sqrt(r)) / q
    const sign = x < 0 ? '−' : '';
    const ax = Math.abs(x);
    for (const r of [2, 3, 5, 6, 7, 10, 11, 13, 14, 15]) {
      const ratio = ax / Math.sqrt(r);
      const rf = approxFraction(ratio, 36);
      if (rf && rf.err < 1e-10 && rf.p > 0 && rf.p <= 36) {
        const numTxt = rf.p === 1 ? `√${r}` : `${rf.p}√${r}`;
        const numHtml = rf.p === 1 ? `<span class="rad">√<span class="rad-body">${r}</span></span>` : `${rf.p}<span class="rad">√<span class="rad-body">${r}</span></span>`;
        if (rf.q === 1) return { text: `${sign}${numTxt}`, html: `${sign}${numHtml}` };
        return {
          text: `${sign}${numTxt}/${rf.q}`,
          html: `${sign}<span class="frac"><span class="num">${numHtml}</span><span class="den">${rf.q}</span></span>`
        };
      }
    }
    // 5. Simple square root of integer/fraction
    const sqF = approxFraction(x * x, 144);
    if (sqF && sqF.err < 1e-10 && sqF.q <= 24 && Math.abs(sqF.p) <= 400) {
      const numS = simplifySqrtInt(Math.abs(sqF.p));
      const denS = simplifySqrtInt(sqF.q);
      if (numS && denS && numS.rem === denS.rem) {
        // already handled as fraction
      } else if (numS && denS && sqF.q === 1) {
        const nTxt = numS.out === 1 ? `√${numS.rem}` : `${numS.out}√${numS.rem}`;
        const nHtml = numS.out === 1 ? `<span class="rad">√<span class="rad-body">${numS.rem}</span></span>` : `${numS.out}<span class="rad">√<span class="rad-body">${numS.rem}</span></span>`;
        return { text: `${sign}${nTxt}`, html: `${sign}${nHtml}` };
      }
    }
    return null;
  }

  function cleanNumber(x) {
    if (!Number.isFinite(x)) return x;
    if (Math.abs(x) < 1e-14) return 0;
    const rounded = Math.round(x);
    if (Math.abs(x) < 1e14 && Math.abs(x - rounded) < 1e-12 * Math.max(1, Math.abs(x))) return rounded;
    return parseFloat(x.toPrecision(14));
  }

  function formatReal(x, opts = {}) {
    const mode = opts.format || 'NORM'; // NORM, SCI, ENG, FIX
    const fixDigits = opts.fixDigits ?? 4;
    if (Number.isNaN(x)) return 'NaN';
    if (!Number.isFinite(x)) return x > 0 ? '∞' : '−∞';
    x = cleanNumber(x);
    if (x === 0) return mode === 'FIX' ? (0).toFixed(fixDigits) : '0';
    const neg = x < 0;
    const ax = Math.abs(x);
    const sgn = neg ? '−' : '';

    if (mode === 'FIX') {
      return sgn + ax.toFixed(Math.max(0, Math.min(12, fixDigits)));
    }
    if (mode === 'SCI') {
      const exp = Math.floor(Math.log10(ax));
      const mant = cleanNumber(ax / Math.pow(10, exp));
      return `${sgn}${parseFloat(mant.toPrecision(10))}×10^${exp}`;
    }
    if (mode === 'ENG') {
      let exp = Math.floor(Math.log10(ax));
      exp = Math.floor(exp / 3) * 3;
      const mant = cleanNumber(ax / Math.pow(10, exp));
      if (exp === 0) return `${sgn}${parseFloat(mant.toPrecision(10))}`;
      return `${sgn}${parseFloat(mant.toPrecision(10))}×10^${exp}`;
    }
    // NORM
    if (ax >= 1e12 || ax < 1e-9) {
      const exp = Math.floor(Math.log10(ax));
      const mant = ax / Math.pow(10, exp);
      return `${sgn}${parseFloat(mant.toPrecision(10))}×10^${exp}`;
    }
    return sgn + String(parseFloat(ax.toPrecision(12)));
  }

  function formatValue(val, opts = {}) {
    const c = Complex.from(val);
    if (!c.isFinite()) return { text: 'Undefined', html: 'Undefined', exact: null, isReal: false };
    const angleUnit = opts.angleUnit || 'DEG';
    const complexMode = opts.complexMode || 'RECT'; // RECT | POLAR
    const exactMode = opts.exact !== false;

    if (c.isReal(1e-11)) {
      const r = cleanNumber(c.re);
      const decTxt = formatReal(r, opts);
      const decHtml = formatNumberHtml(decTxt);
      const exact = detectExactReal(r);
      const useExact = exactMode && opts.format !== 'FIX' && opts.format !== 'SCI' && opts.format !== 'ENG' && exact && exact.text !== decTxt;
      return {
        text: useExact ? exact.text : decTxt,
        html: useExact ? exact.html : decHtml,
        decimalText: decTxt,
        decimalHtml: decHtml,
        exactText: exact ? exact.text : null,
        exactHtml: exact ? exact.html : null,
        isReal: true,
        numeric: r
      };
    }

    if (complexMode === 'POLAR') {
      const r = c.abs();
      const rad = c.arg();
      const ang = angleFromRad(rad, angleUnit);
      const unitSym = angleUnit === 'DEG' ? '°' : angleUnit === 'GRAD' ? 'ᵍ' : ' rad';
      const rTxt = formatReal(r, opts);
      const aTxt = formatReal(ang, opts);
      const t = `${rTxt}∠${aTxt}${unitSym}`;
      return { text: t, html: `${formatNumberHtml(rTxt)}∠${formatNumberHtml(aTxt)}${unitSym}`, decimalText: t, decimalHtml: t, isReal: false, complex: c };
    }

    const reTxt = formatReal(c.re, opts);
    const imAbs = Math.abs(cleanNumber(c.im));
    const imSign = c.im < 0 ? '−' : '+';
    const imTxt = Math.abs(imAbs - 1) < 1e-12 ? 'i' : `${formatReal(imAbs, opts)}i`;
    if (Math.abs(c.re) < 1e-12) {
      const t = (c.im < 0 ? '−' : '') + imTxt;
      return { text: t, html: formatNumberHtml(t), decimalText: t, decimalHtml: formatNumberHtml(t), isReal: false, complex: c };
    }
    const t = `${reTxt} ${imSign} ${imTxt}`;
    return { text: t, html: formatNumberHtml(t), decimalText: t, decimalHtml: formatNumberHtml(t), isReal: false, complex: c };
  }

  function formatNumberHtml(txt) {
    return String(txt).replace(/×10\^([−\-]?\d+)/g, (_, exp) => `×10<sup>${exp.replace('-', '−')}</sup>`);
  }

  function angleToRad(val, unit) {
    if (unit === 'DEG') return (val * Math.PI) / 180;
    if (unit === 'GRAD') return (val * Math.PI) / 200;
    return val;
  }

  function angleFromRad(val, unit) {
    if (unit === 'DEG') return (val * 180) / Math.PI;
    if (unit === 'GRAD') return (val * 200) / Math.PI;
    return val;
  }

  // ---------- Tokenizer & Recursive-Descent Parser ----------
  const BUILTIN_FUNCS = new Set([
    'sin', 'cos', 'tan', 'cot', 'sec', 'csc',
    'asin', 'acos', 'atan', 'acot', 'asec', 'acsc', 'arcsin', 'arccos', 'arctan',
    'sinh', 'cosh', 'tanh', 'coth', 'sech', 'csch',
    'asinh', 'acosh', 'atanh', 'arsinh', 'arcosh', 'artanh',
    'sqrt', 'cbrt', 'abs', 'ln', 'log', 'log10', 'log2', 'exp',
    'floor', 'ceil', 'round', 'trunc', 'sign', 'sgn',
    're', 'im', 'real', 'imag', 'conj', 'arg', 'phase',
    'fact', 'gamma', 'lgamma', 'erf', 'erfc',
    'gcd', 'lcm', 'mod', 'ncr', 'npr', 'nCr', 'nPr', 'min', 'max', 'mean', 'std', 'sum_list',
    'par', 'dB', 'db', 'dBm', 'dbm', 'hypot', 'atan2',
    'deg', 'rad', 'isprime', 'isPrime', 'factors',
    // Calculus & CAS special forms
    'deriv', 'diff', 'd', 'integ', 'int', 'integrate', 'sum', 'prod', 'limit', 'lim',
    'solve', 'nsolve', 'simplify', 'expand', 'roots'
  ]);

  const CONSTANTS = {
    pi: Math.PI,
    'π': Math.PI,
    tau: 2 * Math.PI,
    'τ': 2 * Math.PI,
    e: Math.E,
    phi: (1 + Math.sqrt(5)) / 2,
    'φ': (1 + Math.sqrt(5)) / 2,
    i: new Complex(0, 1),
    inf: Infinity,
    '∞': Infinity,
    // Common quick physics constants (capitalized to avoid clashing with single-letter vars)
    c_0: 299792458,
    g_0: 9.80665,
    h_P: 6.62607015e-34,
    k_B: 1.380649e-23,
    N_A: 6.02214076e23,
    R_gas: 8.314462618,
    q_e: 1.602176634e-19,
    G_N: 6.67430e-11,
    eps_0: 8.8541878128e-12,
    mu_0: 1.25663706212e-6,
    m_e: 9.1093837015e-31,
    m_p: 1.67262192369e-27
  };

  function normalizeInput(raw) {
    return String(raw || '')
      .replace(/\u2212/g, '-')   // minus sign
      .replace(/\u00D7/g, '*')   // multiplication sign
      .replace(/\u00B7/g, '*')   // middle dot
      .replace(/\u00F7/g, '/')   // division sign
      .replace(/\u00B2/g, '^2')  // superscript 2
      .replace(/\u00B3/g, '^3')  // superscript 3
      .replace(/\u2074/g, '^4')
      .replace(/\u207B/g, '^-')
      .replace(/\u00B0/g, '°')
      .replace(/\u221A\(/g, 'sqrt(')
      .replace(/\u221A([a-zA-Z0-9_.]+)/g, 'sqrt($1)')
      .replace(/\u221B\(/g, 'cbrt(')
      .replace(/\u221B([a-zA-Z0-9_.]+)/g, 'cbrt($1)')
      .replace(/\u222B/g, 'integ')
      .replace(/\u2211/g, 'sum')
      .replace(/\u220F/g, 'prod')
      .replace(/\u2225/g, '||')
      .replace(/\u2264/g, '<=')
      .replace(/\u2265/g, '>=')
      .replace(/\[/g, '(')
      .replace(/\]/g, ')')
      .replace(/\{/g, '(')
      .replace(/\}/g, ')')
      .trim();
  }

  function tokenize(input, userFuncs = null) {
    const s = normalizeInput(input);
    const tokens = [];
    let i = 0;

    while (i < s.length) {
      const ch = s[i];
      if (/\s/.test(ch)) { i++; continue; }

      // Numbers (including scientific notation like 1.5e-3)
      if (/\d/.test(ch) || (ch === '.' && i + 1 < s.length && /\d/.test(s[i + 1]))) {
        let j = i;
        while (j < s.length && /[\d.]/.test(s[j])) j++;
        if (j < s.length && (s[j] === 'E' || s[j] === 'e') && s[j + 1] !== 'x') {
          const next = s[j + 1];
          const next2 = s[j + 2];
          if (/\d/.test(next) || ((next === '+' || next === '-') && /\d/.test(next2))) {
            j++;
            if (s[j] === '+' || s[j] === '-') j++;
            while (j < s.length && /\d/.test(s[j])) j++;
          }
        }
        const val = parseFloat(s.slice(i, j));
        tokens.push({ type: 'num', value: val, raw: s.slice(i, j) });
        i = j;
        continue;
      }

      // Identifiers (letters, Greek, underscore, digits after first char)
      if (/[a-zA-Z_πτφθωαβγδλμρσΔΩ∞]/.test(ch)) {
        let j = i + 1;
        while (j < s.length && /[a-zA-Z0-9_πτφθωαβγδλμρσΔΩ∞']/.test(s[j])) j++;
        const word = s.slice(i, j);
        // Handle implicit multiplication on glued tokens like "2pi", "xy", "2sin(x)", "xsin(x)"
        if (BUILTIN_FUNCS.has(word) || BUILTIN_FUNCS.has(word.toLowerCase()) ||
            Object.prototype.hasOwnProperty.call(CONSTANTS, word) ||
            (userFuncs && userFuncs[word]) ||
            word === 'Ans' || word === 'ans' || word.length === 1) {
          tokens.push({ type: 'id', value: word });
        } else {
          // Try matching known prefix function or constant, else split into single letters
          const split = splitGluedId(word, userFuncs);
          for (const t of split) tokens.push(t);
        }
        i = j;
        continue;
      }

      // Multi-char operators
      if (s.slice(i, i + 2) === '<=' || s.slice(i, i + 2) === '>=' || s.slice(i, i + 2) === '==' || s.slice(i, i + 2) === '!=' || s.slice(i, i + 2) === '||') {
        tokens.push({ type: 'op', value: s.slice(i, i + 2) });
        i += 2;
        continue;
      }

      if ('+-*/^%!∠=<>'.includes(ch)) {
        tokens.push({ type: 'op', value: ch });
        i++;
        continue;
      }
      if (ch === '°') {
        tokens.push({ type: 'op', value: '°' });
        i++;
        continue;
      }
      if (ch === '(' || ch === ')') {
        tokens.push({ type: 'paren', value: ch });
        i++;
        continue;
      }
      if (ch === '|') {
        tokens.push({ type: 'bar', value: '|' });
        i++;
        continue;
      }
      if (ch === ',') {
        tokens.push({ type: 'comma', value: ',' });
        i++;
        continue;
      }
      throw new Error(`สัญลักษณ์ไม่ถูกต้อง: "${ch}"`);
    }

    // Insert implicit multiplication tokens
    const out = [];
    for (let k = 0; k < tokens.length; k++) {
      const cur = tokens[k];
      out.push(cur);
      if (k + 1 >= tokens.length) break;
      const next = tokens[k + 1];
      const curEndsValue =
        cur.type === 'num' ||
        cur.type === 'id' ||
        (cur.type === 'paren' && cur.value === ')') ||
        (cur.type === 'op' && (cur.value === '!' || cur.value === '%' || cur.value === '°'));
      const nextStartsValue =
        next.type === 'num' ||
        next.type === 'id' ||
        (next.type === 'paren' && next.value === '(');

      if (curEndsValue && nextStartsValue) {
        // Do NOT insert * between a function name and its '('
        const isFuncCall = cur.type === 'id' && next.type === 'paren' && next.value === '(' &&
          (BUILTIN_FUNCS.has(cur.value) || BUILTIN_FUNCS.has(cur.value.toLowerCase()) ||
           (userFuncs && userFuncs[cur.value]));
        if (!isFuncCall) {
          out.push({ type: 'op', value: '*' });
        }
      }
    }
    return out;
  }

  function splitGluedId(word, userFuncs) {
    // Check if ends with a known function name like xsin -> x * sin
    const res = [];
    let pos = 0;
    const known = Array.from(BUILTIN_FUNCS).concat(['pi', 'tau', 'phi', 'Ans', 'ans']);
    if (userFuncs) known.push(...Object.keys(userFuncs));
    known.sort((a, b) => b.length - a.length);

    while (pos < word.length) {
      let matched = null;
      for (const k of known) {
        if (k.length > 1 && word.startsWith(k, pos)) {
          matched = k;
          break;
        }
      }
      if (matched) {
        res.push({ type: 'id', value: matched });
        pos += matched.length;
      } else {
        res.push({ type: 'id', value: word[pos] });
        pos++;
      }
    }
    return res;
  }

  // AST Node Constructors
  const N = {
    num: (v) => ({ type: 'num', value: v }),
    id: (name) => ({ type: 'id', name }),
    unary: (op, arg) => ({ type: 'unary', op, arg }),
    postfix: (op, arg) => ({ type: 'postfix', op, arg }),
    bin: (op, left, right) => ({ type: 'bin', op, left, right }),
    call: (name, args) => ({ type: 'call', name, args })
  };

  function parse(input, userFuncs = null) {
    const tokens = tokenize(input, userFuncs);
    if (tokens.length === 0) throw new Error('กรุณาป้อนนิพจน์');
    let pos = 0;
    const peek = () => tokens[pos] || null;
    const consume = () => tokens[pos++];

    function parseComparison() {
      let left = parseAddSub();
      while (peek() && peek().type === 'op' && ['=', '==', '!=', '<', '>', '<=', '>='].includes(peek().value)) {
        const op = consume().value;
        const right = parseAddSub();
        left = N.bin(op, left, right);
      }
      return left;
    }

    function parseAddSub() {
      let left = parseMulDiv();
      while (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-' || peek().value === '||')) {
        const op = consume().value;
        const right = parseMulDiv();
        if (op === '||') {
          left = N.call('par', [left, right]);
        } else {
          left = N.bin(op, left, right);
        }
      }
      return left;
    }

    function parseMulDiv() {
      let left = parseUnary();
      while (peek() && peek().type === 'op' && (peek().value === '*' || peek().value === '/' || peek().value === '∠')) {
        const op = consume().value;
        const right = parseUnary();
        left = N.bin(op, left, right);
      }
      return left;
    }

    function parseUnary() {
      if (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
        const op = consume().value;
        const arg = parseUnary();
        return op === '+' ? arg : N.unary('-', arg);
      }
      return parsePower();
    }

    function parsePower() {
      let base = parsePostfix();
      if (peek() && peek().type === 'op' && peek().value === '^') {
        consume();
        const exp = parseUnary(); // Right associative: 2^-3, 2^3^2
        return N.bin('^', base, exp);
      }
      return base;
    }

    function parsePostfix() {
      let node = parsePrimary();
      while (peek() && peek().type === 'op' && (peek().value === '!' || peek().value === '%' || peek().value === '°')) {
        const op = consume().value;
        node = N.postfix(op, node);
      }
      return node;
    }

    function parsePrimary() {
      const tok = peek();
      if (!tok) throw new Error('นิพจน์ไม่สมบูรณ์');

      if (tok.type === 'num') {
        consume();
        return N.num(tok.value);
      }

      if (tok.type === 'paren' && tok.value === '(') {
        consume();
        const inner = parseComparison();
        if (!peek() || peek().type !== 'paren' || peek().value !== ')') {
          throw new Error('ขาดวงเล็บปิด ")"');
        }
        consume();
        return inner;
      }

      if (tok.type === 'bar') {
        consume();
        const inner = parseComparison();
        if (!peek() || peek().type !== 'bar') {
          throw new Error('ขาดเครื่องหมาย | ปิด');
        }
        consume();
        return N.call('abs', [inner]);
      }

      if (tok.type === 'id') {
        consume();
        if (peek() && peek().type === 'paren' && peek().value === '(') {
          consume();
          const args = [];
          if (!(peek() && peek().type === 'paren' && peek().value === ')')) {
            args.push(parseComparison());
            while (peek() && peek().type === 'comma') {
              consume();
              args.push(parseComparison());
            }
          }
          if (!peek() || peek().type !== 'paren' || peek().value !== ')') {
            throw new Error(`ขาดวงเล็บปิดในฟังก์ชัน ${tok.value}(...)`);
          }
          consume();
          return N.call(tok.value, args);
        }
        // Implicit call like "sin x" or "ln x" only if followed by a single primary (handled gracefully elsewhere)
        return N.id(tok.value);
      }

      throw new Error(`พบ "${tok.value}" ในตำแหน่งที่ไม่คาดคิด`);
    }

    const ast = parseComparison();
    if (pos < tokens.length) {
      throw new Error(`ไม่สามารถแปลส่วนเกิน "${tokens[pos].value}"`);
    }
    return ast;
  }

  // ---------- Free Variable Extraction ----------
  function getFreeVars(ast, userFuncs = null) {
    const vars = new Set();
    function walk(node, bound) {
      if (!node) return;
      if (node.type === 'id') {
        const n = node.name;
        if (!bound.has(n) && !Object.prototype.hasOwnProperty.call(CONSTANTS, n) &&
            n !== 'Ans' && n !== 'ans' && !BUILTIN_FUNCS.has(n)) {
          vars.add(n);
        }
      } else if (node.type === 'unary' || node.type === 'postfix') {
        walk(node.arg, bound);
      } else if (node.type === 'bin') {
        walk(node.left, bound);
        walk(node.right, bound);
      } else if (node.type === 'call') {
        const fn = node.name.toLowerCase();
        if (['deriv', 'diff', 'd', 'integ', 'int', 'integrate', 'sum', 'prod', 'limit', 'lim', 'solve', 'nsolve'].includes(fn) && node.args.length >= 2 && node.args[1].type === 'id') {
          const innerBound = new Set(bound);
          innerBound.add(node.args[1].name);
          walk(node.args[0], innerBound);
          for (let i = 2; i < node.args.length; i++) walk(node.args[i], bound);
        } else {
          for (const a of node.args) walk(a, bound);
        }
      }
    }
    walk(ast, new Set());
    return Array.from(vars);
  }

  // ---------- AST Evaluator (Complex-capable!) ----------
  function evalAST(ast, ctx = {}) {
    const angleUnit = ctx.angleUnit || 'DEG';
    const vars = ctx.vars || {};
    const funcs = ctx.funcs || {};
    const ans = ctx.ans !== undefined ? Complex.from(ctx.ans) : new Complex(0, 0);
    const depth = (ctx._depth || 0) + 1;
    if (depth > 80) throw new Error('การเรียกฟังก์ชันซ้อนลึกเกินไป');
    const subCtx = { ...ctx, _depth: depth };

    function evalReal(node, overrideVars) {
      const c = evalAST(node, overrideVars ? { ...subCtx, vars: { ...vars, ...overrideVars } } : subCtx);
      if (!c.isReal(1e-7)) return NaN;
      return c.re;
    }

    if (ast.type === 'num') return new Complex(ast.value, 0);

    if (ast.type === 'id') {
      const n = ast.name;
      if (Object.prototype.hasOwnProperty.call(vars, n)) return Complex.from(vars[n]);
      if (n === 'Ans' || n === 'ans') return ans;
      if (Object.prototype.hasOwnProperty.call(CONSTANTS, n)) return Complex.from(CONSTANTS[n]);
      throw new Error(`ไม่รู้จักตัวแปร "${n}"`);
    }

    if (ast.type === 'unary') {
      const a = evalAST(ast.arg, subCtx);
      return ast.op === '-' ? a.neg() : a;
    }

    if (ast.type === 'postfix') {
      const a = evalAST(ast.arg, subCtx);
      if (ast.op === '!') return new Complex(factorial(a.re), 0);
      if (ast.op === '%') return a.div(100);
      if (ast.op === '°') return a.mul(Math.PI / 180);
    }

    if (ast.type === 'bin') {
      const L = evalAST(ast.left, subCtx);
      const R = evalAST(ast.right, subCtx);
      switch (ast.op) {
        case '+': return L.add(R);
        case '-': return L.sub(R);
        case '*': return L.mul(R);
        case '/': return L.div(R);
        case '^': return L.pow(R);
        case '∠': return Complex.polar(L.re, angleToRad(R.re, angleUnit));
        case '=':
        case '==': return new Complex(Math.abs(L.re - R.re) < 1e-10 && Math.abs(L.im - R.im) < 1e-10 ? 1 : 0, 0);
        case '!=': return new Complex(Math.abs(L.re - R.re) >= 1e-10 || Math.abs(L.im - R.im) >= 1e-10 ? 1 : 0, 0);
        case '<': return new Complex(L.re < R.re ? 1 : 0, 0);
        case '>': return new Complex(L.re > R.re ? 1 : 0, 0);
        case '<=': return new Complex(L.re <= R.re ? 1 : 0, 0);
        case '>=': return new Complex(L.re >= R.re ? 1 : 0, 0);
      }
    }

    if (ast.type === 'call') {
      const rawName = ast.name;
      const name = rawName.toLowerCase();

      // Special calculus / numeric forms (take raw ASTs)
      if (name === 'deriv' || name === 'diff' || name === 'd') {
        if (ast.args.length === 3 && ast.args[1].type === 'id') {
          const v = ast.args[1].name;
          const x0 = evalReal(ast.args[2]);
          return new Complex(numericDerivative(x => evalReal(ast.args[0], { [v]: x }), x0), 0);
        }
        if (ast.args.length === 2 && ast.args[1].type === 'id') {
          // Return numeric derivative evaluated at current var value if present
          const v = ast.args[1].name;
          if (Object.prototype.hasOwnProperty.call(vars, v)) {
            const x0 = Complex.from(vars[v]).re;
            return new Complex(numericDerivative(x => evalReal(ast.args[0], { [v]: x }), x0), 0);
          }
          throw new Error('ใช้ deriv(f(x), x, a) หรือสลับใช้โหมด CAS Diff');
        }
        if (ast.args.length === 2) {
          const x0 = evalReal(ast.args[1]);
          return new Complex(numericDerivative(x => evalReal(ast.args[0], { x }), x0), 0);
        }
      }

      if (name === 'integ' || name === 'int' || name === 'integrate') {
        if (ast.args.length === 4 && ast.args[1].type === 'id') {
          const v = ast.args[1].name;
          const a = evalReal(ast.args[2]);
          const b = evalReal(ast.args[3]);
          return new Complex(numericIntegral(x => evalReal(ast.args[0], { [v]: x }), a, b), 0);
        }
        if (ast.args.length === 3) {
          const a = evalReal(ast.args[1]);
          const b = evalReal(ast.args[2]);
          return new Complex(numericIntegral(x => evalReal(ast.args[0], { x }), a, b), 0);
        }
        throw new Error('ใช้ integ(f(x), x, a, b)');
      }

      if (name === 'sum' || name === 'prod') {
        if (ast.args.length === 4 && ast.args[1].type === 'id') {
          const v = ast.args[1].name;
          const a = Math.round(evalReal(ast.args[2]));
          const b = Math.round(evalReal(ast.args[3]));
          if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(b - a) > 100000) {
            throw new Error('ขอบเขตต้องไม่เกิน 100,000 พจน์');
          }
          let acc = name === 'sum' ? new Complex(0, 0) : new Complex(1, 0);
          const step = a <= b ? 1 : -1;
          for (let k = a; step > 0 ? k <= b : k >= b; k += step) {
            const val = evalAST(ast.args[0], { ...subCtx, vars: { ...vars, [v]: k } });
            acc = name === 'sum' ? acc.add(val) : acc.mul(val);
          }
          return acc;
        }
        throw new Error(`ใช้ ${name}(expr, k, start, end)`);
      }

      if (name === 'limit' || name === 'lim') {
        if (ast.args.length === 3 && ast.args[1].type === 'id') {
          const v = ast.args[1].name;
          const a = evalReal(ast.args[2]);
          return new Complex(numericLimit(x => evalReal(ast.args[0], { [v]: x }), a), 0);
        }
        throw new Error('ใช้ limit(f(x), x, a)');
      }

      if (name === 'solve' || name === 'nsolve') {
        const exprAst = ast.args[0];
        const v = (ast.args[1] && ast.args[1].type === 'id') ? ast.args[1].name : 'x';
        const guess = ast.args[2] ? evalReal(ast.args[2]) : 1;
        const fn = (exprAst.type === 'bin' && exprAst.op === '=')
          ? (x => evalReal(exprAst.left, { [v]: x }) - evalReal(exprAst.right, { [v]: x }))
          : (x => evalReal(exprAst, { [v]: x }));
        const r = solveNewton(fn, guess);
        return new Complex(r, 0);
      }

      // User-defined functions
      if (Object.prototype.hasOwnProperty.call(funcs, rawName)) {
        const fnDef = funcs[rawName];
        if (ast.args.length !== fnDef.params.length) {
          throw new Error(`ฟังก์ชัน ${rawName} ต้องการ ${fnDef.params.length} ตัวแปร`);
        }
        const nextVars = { ...vars };
        for (let idx = 0; idx < fnDef.params.length; idx++) {
          nextVars[fnDef.params[idx]] = evalAST(ast.args[idx], subCtx);
        }
        return evalAST(fnDef.ast, { ...subCtx, vars: nextVars });
      }

      // Evaluate arguments eagerly for standard functions
      const vals = ast.args.map(a => evalAST(a, subCtx));
      const v0 = vals[0];
      const v1 = vals[1];
      const toRad = (c) => c.isReal(1e-12) ? new Complex(angleToRad(c.re, angleUnit), 0) : c;
      const fromRad = (c) => c.isReal(1e-12) ? new Complex(angleFromRad(c.re, angleUnit), 0) : c;

      switch (name) {
        case 'sin': return toRad(v0).sin();
        case 'cos': return toRad(v0).cos();
        case 'tan': return toRad(v0).tan();
        case 'cot': return new Complex(1, 0).div(toRad(v0).tan());
        case 'sec': return new Complex(1, 0).div(toRad(v0).cos());
        case 'csc': return new Complex(1, 0).div(toRad(v0).sin());
        case 'asin': case 'arcsin': return fromRad(v0.asin());
        case 'acos': case 'arccos': return fromRad(v0.acos());
        case 'atan': case 'arctan': return fromRad(v0.atan());
        case 'acot': return fromRad(new Complex(1, 0).div(v0).atan());
        case 'asec': return fromRad(new Complex(1, 0).div(v0).acos());
        case 'acsc': return fromRad(new Complex(1, 0).div(v0).asin());
        case 'atan2': return new Complex(angleFromRad(Math.atan2(v0.re, v1.re), angleUnit), 0);
        case 'sinh': return v0.sinh();
        case 'cosh': return v0.cosh();
        case 'tanh': return v0.tanh();
        case 'coth': return new Complex(1, 0).div(v0.tanh());
        case 'sech': return new Complex(1, 0).div(v0.cosh());
        case 'csch': return new Complex(1, 0).div(v0.sinh());
        case 'asinh': case 'arsinh': return new Complex(Math.asinh(v0.re), 0);
        case 'acosh': case 'arcosh': return new Complex(Math.acosh(v0.re), 0);
        case 'atanh': case 'artanh': return new Complex(Math.atanh(v0.re), 0);
        case 'sqrt': return v0.sqrt();
        case 'cbrt': return new Complex(Math.cbrt(v0.re), 0);
        case 'abs': return new Complex(v0.abs(), 0);
        case 'ln': return v0.ln();
        case 'log':
          if (vals.length === 2) return v0.ln().div(v1.ln());
          return v0.ln().div(Math.LN10);
        case 'log10': return v0.ln().div(Math.LN10);
        case 'log2': return v0.ln().div(Math.LN2);
        case 'exp': return v0.exp();
        case 'floor': return new Complex(Math.floor(v0.re), 0);
        case 'ceil': return new Complex(Math.ceil(v0.re), 0);
        case 'round':
          if (vals.length === 2) {
            const m = Math.pow(10, Math.round(v1.re));
            return new Complex(Math.round(v0.re * m) / m, 0);
          }
          return new Complex(Math.round(v0.re), 0);
        case 'trunc': return new Complex(Math.trunc(v0.re), 0);
        case 'sign': case 'sgn': return new Complex(Math.sign(v0.re), 0);
        case 're': case 'real': return new Complex(v0.re, 0);
        case 'im': case 'imag': return new Complex(v0.im, 0);
        case 'conj': return v0.conj();
        case 'arg': case 'phase': return new Complex(angleFromRad(v0.arg(), angleUnit), 0);
        case 'fact': return new Complex(factorial(v0.re), 0);
        case 'gamma': return new Complex(gammaReal(v0.re), 0);
        case 'lgamma': return new Complex(logGamma(v0.re), 0);
        case 'erf': return new Complex(erf(v0.re), 0);
        case 'erfc': return new Complex(erfc(v0.re), 0);
        case 'gcd': return new Complex(vals.reduce((a, b) => gcd(a, b.re), v0.re), 0);
        case 'lcm': return new Complex(vals.reduce((a, b) => lcm(a, b.re), v0.re), 0);
        case 'mod': return new Complex(((v0.re % v1.re) + v1.re) % v1.re, 0);
        case 'ncr': return new Complex(nCr(v0.re, v1.re), 0);
        case 'npr': return new Complex(nPr(v0.re, v1.re), 0);
        case 'min': return new Complex(Math.min(...vals.map(c => c.re)), 0);
        case 'max': return new Complex(Math.max(...vals.map(c => c.re)), 0);
        case 'mean': return new Complex(vals.reduce((a, b) => a + b.re, 0) / vals.length, 0);
        case 'hypot': return new Complex(Math.hypot(...vals.map(c => c.re)), 0);
        case 'par': {
          // Parallel impedance/resistance: (sum 1/Zi)^-1
          let acc = new Complex(0, 0);
          for (const v of vals) acc = acc.add(new Complex(1, 0).div(v));
          return new Complex(1, 0).div(acc);
        }
        case 'db': return new Complex(vals.length === 2 ? 20 * Math.log10(v0.abs() / v1.abs()) : 20 * Math.log10(v0.abs()), 0);
        case 'dbm': return new Complex(10 * Math.log10(v0.re), 0);
        case 'deg': return new Complex((v0.re * 180) / Math.PI, 0);
        case 'rad': return new Complex((v0.re * Math.PI) / 180, 0);
        case 'isprime': return new Complex(isPrime(v0.re) ? 1 : 0, 0);
        default:
          throw new Error(`ไม่รู้จักฟังก์ชัน "${rawName}"`);
      }
    }
    throw new Error('ไม่สามารถประเมินนิพจน์ได้');
  }

  // ---------- High-level Expression Compilation ----------
  function compileRealFn(exprStr, varName = 'x', ctx = {}) {
    const ast = parse(exprStr, ctx.funcs);
    const angleUnit = ctx.angleUnit || 'RAD';
    const baseVars = ctx.vars || {};
    const funcs = ctx.funcs || {};
    return function (xVal) {
      try {
        const res = evalAST(ast, {
          angleUnit,
          vars: { ...baseVars, [varName]: xVal },
          funcs,
          ans: ctx.ans
        });
        if (!res.isReal(1e-6) || !Number.isFinite(res.re)) return NaN;
        return res.re;
      } catch {
        return NaN;
      }
    };
  }

  function compileRealFn2D(exprStr, varX = 'x', varY = 'y', ctx = {}) {
    const ast = parse(exprStr, ctx.funcs);
    const angleUnit = ctx.angleUnit || 'RAD';
    const baseVars = ctx.vars || {};
    const funcs = ctx.funcs || {};
    return function (xVal, yVal) {
      try {
        const res = evalAST(ast, {
          angleUnit,
          vars: { ...baseVars, [varX]: xVal, [varY]: yVal },
          funcs,
          ans: ctx.ans
        });
        if (!res.isReal(1e-6) || !Number.isFinite(res.re)) return NaN;
        return res.re;
      } catch {
        return NaN;
      }
    };
  }

  // ---------- Numerical Calculus & Solvers ----------
  function numericDerivative(fn, x0, h = 1e-5) {
    // 5-point stencil for high accuracy
    const s = Math.max(h, Math.abs(x0) * 1e-5);
    const f1 = fn(x0 - 2 * s);
    const f2 = fn(x0 - s);
    const f3 = fn(x0 + s);
    const f4 = fn(x0 + 2 * s);
    if (!Number.isFinite(f1) || !Number.isFinite(f2) || !Number.isFinite(f3) || !Number.isFinite(f4)) {
      return (fn(x0 + s) - fn(x0 - s)) / (2 * s);
    }
    return (f1 - 8 * f2 + 8 * f3 - f4) / (12 * s);
  }

  // Adaptive 15-point Gauss-Kronrod Quadrature (G7-K15)
  const GK_X = [
    0.9914553711208126, 0.9491079123427585, 0.8648644233597691,
    0.7415311855993944, 0.5860872354376911, 0.4058451513773972,
    0.2077849550078985, 0.0
  ];
  const GK_WK = [
    0.0229353220105292, 0.0630920926299786, 0.1047900103222502,
    0.1406532597155259, 0.1690047266392679, 0.1903505780647854,
    0.2044329400752989, 0.2094821410847278
  ];
  const GK_WG = [
    0.1294849661688697, 0.2797053914892767, 0.3818300505051189,
    0.4179591836734694
  ];

  function gk15Panel(fn, a, b) {
    const mid = 0.5 * (a + b);
    const half = 0.5 * (b - a);
    const f0 = fn(mid);
    let resK = GK_WK[7] * f0;
    let resG = GK_WG[3] * f0;
    for (let i = 0; i < 7; i++) {
      const dx = half * GK_X[i];
      const fSum = fn(mid - dx) + fn(mid + dx);
      resK += GK_WK[i] * fSum;
      if (i % 2 === 1) resG += GK_WG[(i - 1) / 2] * fSum;
    }
    const K = resK * half;
    const G = resG * half;
    return { val: K, err: Math.abs(K - G) };
  }

  function numericIntegral(fn, a, b, tol = 1e-9, maxDepth = 12) {
    if (a === b) return 0;
    const sign = a > b ? -1 : 1;
    if (a > b) [a, b] = [b, a];

    function recurse(lo, hi, depth) {
      const { val, err } = gk15Panel(fn, lo, hi);
      if (!Number.isFinite(val)) return NaN;
      if (err <= tol * Math.max(1, Math.abs(val)) || depth >= maxDepth || Math.abs(hi - lo) < 1e-13) {
        return val;
      }
      const mid = 0.5 * (lo + hi);
      return recurse(lo, mid, depth + 1) + recurse(mid, hi, depth + 1);
    }
    return sign * recurse(a, b, 0);
  }

  function numericLimit(fn, a) {
    const hs = [1e-2, 1e-3, 1e-4, 1e-5, 1e-6, 1e-7];
    const left = [], right = [];
    for (const h of hs) {
      const l = fn(a - h);
      const r = fn(a + h);
      if (Number.isFinite(l)) left.push(l);
      if (Number.isFinite(r)) right.push(r);
    }
    if (left.length === 0 && right.length === 0) return NaN;
    const lv = left[left.length - 1];
    const rv = right[right.length - 1];
    if (Number.isFinite(lv) && Number.isFinite(rv)) {
      if (Math.abs(lv - rv) < 1e-3 * Math.max(1, Math.abs(lv))) {
        return cleanNumber(0.5 * (lv + rv));
      }
      return NaN; // One-sided limits disagree
    }
    return cleanNumber(Number.isFinite(lv) ? lv : rv);
  }

  function solveNewton(fn, guess = 1, maxIter = 80, tol = 1e-11) {
    let x = guess;
    for (let i = 0; i < maxIter; i++) {
      const fx = fn(x);
      if (!Number.isFinite(fx)) return NaN;
      if (Math.abs(fx) < tol) return cleanNumber(x);
      const dfx = numericDerivative(fn, x);
      if (!Number.isFinite(dfx) || Math.abs(dfx) < 1e-14) {
        x += 0.137;
        continue;
      }
      let next = x - fx / dfx;
      if (!Number.isFinite(next)) return NaN;
      if (Math.abs(next - x) > 1e6) next = x - Math.sign(fx / dfx) * 10;
      if (Math.abs(next - x) < tol * Math.max(1, Math.abs(x)) && Math.abs(fn(next)) < 1e-7) {
        return cleanNumber(next);
      }
      x = next;
    }
    return Math.abs(fn(x)) < 1e-5 ? cleanNumber(x) : NaN;
  }

  function solveBisection(fn, a, b, tol = 1e-12, maxIter = 100) {
    let fa = fn(a), fb = fn(b);
    if (!Number.isFinite(fa) || !Number.isFinite(fb)) return NaN;
    if (Math.abs(fa) < tol) return a;
    if (Math.abs(fb) < tol) return b;
    if (fa * fb > 0) return NaN;
    for (let i = 0; i < maxIter; i++) {
      const mid = 0.5 * (a + b);
      const fm = fn(mid);
      if (Math.abs(fm) < tol || 0.5 * (b - a) < tol * Math.max(1, Math.abs(mid))) return cleanNumber(mid);
      if (fa * fm < 0) { b = mid; fb = fm; } else { a = mid; fa = fm; }
    }
    return cleanNumber(0.5 * (a + b));
  }

  function findAllRoots(fn, xMin, xMax, samples = 400) {
    const roots = [];
    const dx = (xMax - xMin) / samples;
    let px = xMin, py = fn(px);
    for (let i = 1; i <= samples; i++) {
      const cx = xMin + i * dx;
      const cy = fn(cx);
      if (Number.isFinite(py) && Number.isFinite(cy)) {
        if (Math.abs(cy) < 1e-11) {
          pushUnique(roots, cleanNumber(cx));
        } else if (py * cy < 0) {
          const r = solveBisection(fn, px, cx);
          if (Number.isFinite(r) && Math.abs(fn(r)) < 1e-4) pushUnique(roots, r);
        }
      }
      px = cx; py = cy;
    }
    return roots.sort((a, b) => a - b);
  }

  function pushUnique(arr, val, tol = 1e-5) {
    for (const v of arr) if (Math.abs(v - val) < tol) return;
    arr.push(val);
  }

  // Polynomial complex roots using Durand-Kerner method
  // coeffs: [a_n, a_{n-1}, ..., a_1, a_0]
  function solvePolynomial(coeffs) {
    // Strip leading zeros
    while (coeffs.length > 1 && Math.abs(coeffs[0]) < 1e-15) coeffs = coeffs.slice(1);
    const deg = coeffs.length - 1;
    if (deg <= 0) return [];
    const lead = coeffs[0];
    const p = coeffs.map(c => c / lead);

    if (deg === 1) {
      return [new Complex(-p[1], 0)];
    }
    if (deg === 2) {
      const b = p[1], c = p[2];
      const disc = new Complex(b * b - 4 * c, 0).sqrt();
      return [
        new Complex(-b, 0).add(disc).div(2),
        new Complex(-b, 0).sub(disc).div(2)
      ];
    }

    // Initial guesses on a circle
    const maxC = Math.max(...p.slice(1).map(Math.abs), 1);
    const R = 1 + maxC;
    const roots = [];
    for (let k = 0; k < deg; k++) {
      const angle = (2 * Math.PI * k) / deg + 0.12345;
      roots.push(Complex.polar(R * 0.5, angle));
    }

    const evalPoly = (z) => {
      let acc = new Complex(p[0], 0);
      for (let i = 1; i <= deg; i++) acc = acc.mul(z).add(p[i]);
      return acc;
    };

    for (let iter = 0; iter < 500; iter++) {
      let maxDelta = 0;
      for (let i = 0; i < deg; i++) {
        let denom = new Complex(1, 0);
        for (let j = 0; j < deg; j++) {
          if (i !== j) denom = denom.mul(roots[i].sub(roots[j]));
        }
        const delta = evalPoly(roots[i]).div(denom);
        roots[i] = roots[i].sub(delta);
        maxDelta = Math.max(maxDelta, delta.abs());
      }
      if (maxDelta < 1e-13) break;
    }

    return roots.map(r => new Complex(cleanNumber(r.re), Math.abs(r.im) < 1e-9 ? 0 : cleanNumber(r.im)));
  }

  // ---------- Symbolic CAS Engine (Diff, Simplify, Pretty-Printer) ----------
  function astToString(node, parentPrec = 0) {
    if (!node) return '';
    switch (node.type) {
      case 'num':
        return Number.isInteger(node.value) ? String(node.value) : String(parseFloat(node.value.toPrecision(10)));
      case 'id':
        return node.name;
      case 'unary': {
        const inner = astToString(node.arg, 3);
        return node.op === '-' ? `-${inner}` : inner;
      }
      case 'postfix':
        return `${astToString(node.arg, 5)}${node.op}`;
      case 'bin': {
        const prec = { '+': 1, '-': 1, '*': 2, '/': 2, '^': 4, '∠': 2, '=': 0 }[node.op] ?? 1;
        let l = astToString(node.left, prec);
        let r = astToString(node.right, node.op === '^' ? prec : prec + (node.op === '-' || node.op === '/' ? 1 : 0));
        if (node.op === '*') {
          if (node.left.type === 'num' && (node.right.type === 'id' || node.right.type === 'call')) {
            return `${l}·${r}`;
          }
          return `${l} * ${r}`;
        }
        if (node.op === '^') {
          const base = (node.left.type === 'bin' || node.left.type === 'unary') ? `(${l})` : l;
          return `${base}^${node.right.type === 'bin' ? '(' + r + ')' : r}`;
        }
        const s = `${l} ${node.op} ${r}`;
        return prec < parentPrec ? `(${s})` : s;
      }
      case 'call':
        return `${node.name}(${node.args.map(a => astToString(a, 0)).join(', ')})`;
    }
    return '';
  }

  function astToPrettyHtml(node, parentPrec = 0) {
    if (!node) return '';
    switch (node.type) {
      case 'num':
        return Number.isInteger(node.value) ? String(node.value) : String(parseFloat(node.value.toPrecision(10)));
      case 'id': {
        const map = { pi: 'π', tau: 'τ', phi: 'φ', inf: '∞', theta: 'θ', alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', lambda: 'λ', omega: 'ω', mu: 'μ', sigma: 'σ' };
        return `<i class="math-var">${map[node.name] || node.name}</i>`;
      }
      case 'unary':
        return `−${astToPrettyHtml(node.arg, 3)}`;
      case 'postfix':
        return `${astToPrettyHtml(node.arg, 5)}${node.op}`;
      case 'bin': {
        if (node.op === '/') {
          return `<span class="frac"><span class="num">${astToPrettyHtml(node.left, 0)}</span><span class="den">${astToPrettyHtml(node.right, 0)}</span></span>`;
        }
        if (node.op === '^') {
          const base = (node.left.type === 'bin' || node.left.type === 'unary')
            ? `(${astToPrettyHtml(node.left, 0)})`
            : astToPrettyHtml(node.left, 5);
          return `<span class="pow">${base}<sup>${astToPrettyHtml(node.right, 0)}</sup></span>`;
        }
        const prec = { '+': 1, '-': 1, '*': 2, '∠': 2, '=': 0 }[node.op] ?? 1;
        const l = astToPrettyHtml(node.left, prec);
        const r = astToPrettyHtml(node.right, prec + (node.op === '-' ? 1 : 0));
        let sym = ` ${node.op === '-' ? '−' : node.op} `;
        if (node.op === '*') {
          if (node.left.type === 'num' && (node.right.type === 'id' || node.right.type === 'call' || (node.right.type === 'bin' && node.right.op === '^'))) {
            sym = '';
          } else {
            sym = ' · ';
          }
        }
        const s = `${l}${sym}${r}`;
        return prec < parentPrec ? `(${s})` : s;
      }
      case 'call': {
        const fn = node.name.toLowerCase();
        if (fn === 'sqrt' && node.args.length === 1) {
          return `<span class="rad">√<span class="rad-body">${astToPrettyHtml(node.args[0], 0)}</span></span>`;
        }
        if (fn === 'cbrt' && node.args.length === 1) {
          return `<span class="rad">∛<span class="rad-body">${astToPrettyHtml(node.args[0], 0)}</span></span>`;
        }
        if (fn === 'abs' && node.args.length === 1) {
          return `|${astToPrettyHtml(node.args[0], 0)}|`;
        }
        if (fn === 'exp' && node.args.length === 1) {
          return `<span class="pow"><i class="math-var">e</i><sup>${astToPrettyHtml(node.args[0], 0)}</sup></span>`;
        }
        if ((fn === 'integ' || fn === 'int') && node.args.length === 4) {
          return `<span class="big-op"><span class="big-sym">∫</span><span class="lims"><span class="hi">${astToPrettyHtml(node.args[3], 0)}</span><span class="lo">${astToPrettyHtml(node.args[2], 0)}</span></span></span> ${astToPrettyHtml(node.args[0], 0)} d<i class="math-var">${node.args[1].name || 'x'}</i>`;
        }
        if ((fn === 'sum' || fn === 'prod') && node.args.length === 4) {
          const sym = fn === 'sum' ? '∑' : '∏';
          return `<span class="big-op"><span class="big-sym">${sym}</span><span class="lims"><span class="hi">${astToPrettyHtml(node.args[3], 0)}</span><span class="lo">${node.args[1].name || 'k'}=${astToPrettyHtml(node.args[2], 0)}</span></span></span> ${astToPrettyHtml(node.args[0], 0)}`;
        }
        if ((fn === 'deriv' || fn === 'diff') && node.args.length >= 2) {
          const v = node.args[1].name || 'x';
          const base = `<span class="frac"><span class="num">d</span><span class="den">d<i class="math-var">${v}</i></span></span>(${astToPrettyHtml(node.args[0], 0)})`;
          return node.args.length === 3 ? `${base}|<sub><i class="math-var">${v}</i>=${astToPrettyHtml(node.args[2], 0)}</sub>` : base;
        }
        return `<span class="math-fn">${node.name}</span>(${node.args.map(a => astToPrettyHtml(a, 0)).join(', ')})`;
      }
    }
    return '';
  }

  function astEqual(a, b) {
    if (!a || !b || a.type !== b.type) return false;
    if (a.type === 'num') return Math.abs(a.value - b.value) < 1e-12;
    if (a.type === 'id') return a.name === b.name;
    if (a.type === 'unary' || a.type === 'postfix') return a.op === b.op && astEqual(a.arg, b.arg);
    if (a.type === 'bin') return a.op === b.op && astEqual(a.left, b.left) && astEqual(a.right, b.right);
    if (a.type === 'call') return a.name === b.name && a.args.length === b.args.length && a.args.every((x, i) => astEqual(x, b.args[i]));
    return false;
  }

  function isNum(n, v) { return n.type === 'num' && Math.abs(n.value - v) < 1e-12; }

  function hasVar(node, v) {
    if (!node) return false;
    if (node.type === 'id') return node.name === v;
    if (node.type === 'unary' || node.type === 'postfix') return hasVar(node.arg, v);
    if (node.type === 'bin') return hasVar(node.left, v) || hasVar(node.right, v);
    if (node.type === 'call') return node.args.some(a => hasVar(a, v));
    return false;
  }

  function simplify(node) {
    if (!node) return node;
    if (node.type === 'num' || node.type === 'id') return node;
    if (node.type === 'unary') {
      const a = simplify(node.arg);
      if (node.op === '+') return a;
      if (a.type === 'num') return N.num(cleanNumber(-a.value));
      if (a.type === 'unary' && a.op === '-') return a.arg;
      return N.unary('-', a);
    }
    if (node.type === 'postfix') {
      const a = simplify(node.arg);
      if (node.op === '!' && a.type === 'num' && Number.isInteger(a.value) && a.value >= 0 && a.value <= 20) {
        return N.num(factorial(a.value));
      }
      return N.postfix(node.op, a);
    }
    if (node.type === 'call') {
      return N.call(node.name, node.args.map(simplify));
    }
    if (node.type === 'bin') {
      const L = simplify(node.left);
      const R = simplify(node.right);
      const op = node.op;

      // Constant folding
      if (L.type === 'num' && R.type === 'num') {
        if (op === '+') return N.num(cleanNumber(L.value + R.value));
        if (op === '-') return N.num(cleanNumber(L.value - R.value));
        if (op === '*') return N.num(cleanNumber(L.value * R.value));
        if (op === '/' && R.value !== 0) {
          const q = L.value / R.value;
          if (Math.abs(q - Math.round(q)) < 1e-12) return N.num(Math.round(q));
        }
        if (op === '^') {
          const p = Math.pow(L.value, R.value);
          if (Number.isFinite(p) && Math.abs(p - Math.round(p)) < 1e-12) return N.num(Math.round(p));
        }
      }

      if (op === '+') {
        if (isNum(L, 0)) return R;
        if (isNum(R, 0)) return L;
        if (astEqual(L, R)) return simplify(N.bin('*', N.num(2), L));
        if (R.type === 'unary' && R.op === '-') return simplify(N.bin('-', L, R.arg));
        // Combine c1*x + c2*x
        const tL = splitCoeff(L), tR = splitCoeff(R);
        if (astEqual(tL.term, tR.term)) return simplify(N.bin('*', N.num(cleanNumber(tL.c + tR.c)), tL.term));
        return N.bin('+', L, R);
      }
      if (op === '-') {
        if (isNum(R, 0)) return L;
        if (isNum(L, 0)) return simplify(N.unary('-', R));
        if (astEqual(L, R)) return N.num(0);
        if (R.type === 'unary' && R.op === '-') return simplify(N.bin('+', L, R.arg));
        const tL = splitCoeff(L), tR = splitCoeff(R);
        if (astEqual(tL.term, tR.term)) return simplify(N.bin('*', N.num(cleanNumber(tL.c - tR.c)), tL.term));
        return N.bin('-', L, R);
      }
      if (op === '*') {
        if (isNum(L, 0) || isNum(R, 0)) return N.num(0);
        if (isNum(L, 1)) return R;
        if (isNum(R, 1)) return L;
        if (isNum(L, -1)) return simplify(N.unary('-', R));
        if (isNum(R, -1)) return simplify(N.unary('-', L));
        if (R.type === 'num' && L.type !== 'num') return simplify(N.bin('*', R, L));
        if (L.type === 'num' && R.type === 'bin' && R.op === '*' && R.left.type === 'num') {
          return simplify(N.bin('*', N.num(cleanNumber(L.value * R.left.value)), R.right));
        }
        if (L.type === 'unary' && L.op === '-' && R.type === 'unary' && R.op === '-') {
          return simplify(N.bin('*', L.arg, R.arg));
        }
        if (L.type === 'unary' && L.op === '-') return simplify(N.unary('-', N.bin('*', L.arg, R)));
        if (R.type === 'unary' && R.op === '-') return simplify(N.unary('-', N.bin('*', L, R.arg)));
        // x * x -> x^2
        if (astEqual(L, R)) return N.bin('^', L, N.num(2));
        // x^a * x^b -> x^(a+b)
        const pL = splitPow(L), pR = splitPow(R);
        if (astEqual(pL.base, pR.base)) return simplify(N.bin('^', pL.base, N.bin('+', pL.exp, pR.exp)));
        return N.bin('*', L, R);
      }
      if (op === '/') {
        if (isNum(L, 0)) return N.num(0);
        if (isNum(R, 1)) return L;
        if (isNum(R, -1)) return simplify(N.unary('-', L));
        if (astEqual(L, R)) return N.num(1);
        return N.bin('/', L, R);
      }
      if (op === '^') {
        if (isNum(R, 0)) return N.num(1);
        if (isNum(R, 1)) return L;
        if (isNum(L, 0)) return N.num(0);
        if (isNum(L, 1)) return N.num(1);
        if (L.type === 'bin' && L.op === '^') {
          return simplify(N.bin('^', L.left, N.bin('*', L.right, R)));
        }
        return N.bin('^', L, R);
      }
      return N.bin(op, L, R);
    }
    return node;
  }

  function splitCoeff(n) {
    if (n.type === 'bin' && n.op === '*' && n.left.type === 'num') return { c: n.left.value, term: n.right };
    if (n.type === 'unary' && n.op === '-') {
      const inner = splitCoeff(n.arg);
      return { c: -inner.c, term: inner.term };
    }
    return { c: 1, term: n };
  }

  function splitPow(n) {
    if (n.type === 'bin' && n.op === '^') return { base: n.left, exp: n.right };
    return { base: n, exp: N.num(1) };
  }

  function symbolicDiff(node, v = 'x') {
    function d(n) {
      if (!n) return N.num(0);
      if (n.type === 'num') return N.num(0);
      if (n.type === 'id') return N.num(n.name === v ? 1 : 0);
      if (n.type === 'unary') return n.op === '-' ? N.unary('-', d(n.arg)) : d(n.arg);
      if (n.type === 'bin') {
        const u = n.left, w = n.right;
        const du = d(u), dw = d(w);
        switch (n.op) {
          case '+': return N.bin('+', du, dw);
          case '-': return N.bin('-', du, dw);
          case '*': return N.bin('+', N.bin('*', du, w), N.bin('*', u, dw));
          case '/': return N.bin('/', N.bin('-', N.bin('*', du, w), N.bin('*', u, dw)), N.bin('^', w, N.num(2)));
          case '^':
            if (!hasVar(w, v)) {
              // Power rule: w * u^(w-1) * du
              return N.bin('*', N.bin('*', w, N.bin('^', u, N.bin('-', w, N.num(1)))), du);
            }
            if (!hasVar(u, v)) {
              // Exponential rule: u^w * ln(u) * dw
              return N.bin('*', N.bin('*', n, N.call('ln', [u])), dw);
            }
            // General: u^w * (dw*ln(u) + w*du/u)
            return N.bin('*', n, N.bin('+', N.bin('*', dw, N.call('ln', [u])), N.bin('/', N.bin('*', w, du), u)));
        }
      }
      if (n.type === 'call' && n.args.length === 1) {
        const u = n.args[0];
        const du = d(u);
        const fn = n.name.toLowerCase();
        let outer;
        switch (fn) {
          case 'sin': outer = N.call('cos', [u]); break;
          case 'cos': outer = N.unary('-', N.call('sin', [u])); break;
          case 'tan': outer = N.bin('^', N.call('sec', [u]), N.num(2)); break;
          case 'cot': outer = N.unary('-', N.bin('^', N.call('csc', [u]), N.num(2))); break;
          case 'sec': outer = N.bin('*', N.call('sec', [u]), N.call('tan', [u])); break;
          case 'csc': outer = N.unary('-', N.bin('*', N.call('csc', [u]), N.call('cot', [u]))); break;
          case 'exp': outer = N.call('exp', [u]); break;
          case 'ln': outer = N.bin('/', N.num(1), u); break;
          case 'log': case 'log10': outer = N.bin('/', N.num(1), N.bin('*', u, N.call('ln', [N.num(10)]))); break;
          case 'sqrt': outer = N.bin('/', N.num(1), N.bin('*', N.num(2), N.call('sqrt', [u]))); break;
          case 'asin': case 'arcsin': outer = N.bin('/', N.num(1), N.call('sqrt', [N.bin('-', N.num(1), N.bin('^', u, N.num(2)))])); break;
          case 'acos': case 'arccos': outer = N.unary('-', N.bin('/', N.num(1), N.call('sqrt', [N.bin('-', N.num(1), N.bin('^', u, N.num(2)))]))); break;
          case 'atan': case 'arctan': outer = N.bin('/', N.num(1), N.bin('+', N.num(1), N.bin('^', u, N.num(2)))); break;
          case 'sinh': outer = N.call('cosh', [u]); break;
          case 'cosh': outer = N.call('sinh', [u]); break;
          case 'tanh': outer = N.bin('^', N.call('sech', [u]), N.num(2)); break;
          default: throw new Error(`ยังไม่รองรับอนุพันธ์เชิงสัญลักษณ์ของ ${n.name}`);
        }
        return N.bin('*', outer, du);
      }
      throw new Error('ยังไม่รองรับอนุพันธ์เชิงสัญลักษณ์ของนิพจน์นี้');
    }
    let res = simplify(d(node));
    // Second pass catches further simplifications
    res = simplify(res);
    return res;
  }

  // ---------- Matrix & Vector Engine ----------
  const Matrix = {
    clone: (A) => A.map(r => r.slice()),
    dims: (A) => [A.length, A[0] ? A[0].length : 0],
    identity: (n) => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))),
    add: (A, B) => A.map((r, i) => r.map((v, j) => cleanNumber(v + B[i][j]))),
    sub: (A, B) => A.map((r, i) => r.map((v, j) => cleanNumber(v - B[i][j]))),
    scale: (A, k) => A.map(r => r.map(v => cleanNumber(v * k))),
    transpose: (A) => A[0].map((_, j) => A.map(r => r[j])),
    trace: (A) => A.reduce((s, r, i) => s + (r[i] || 0), 0),
    mul: (A, B) => {
      const m = A.length, k = A[0].length, n = B[0].length;
      if (k !== B.length) throw new Error(`ขนาดไม่ตรงกัน: (${m}×${k}) × (${B.length}×${n})`);
      return Array.from({ length: m }, (_, i) =>
        Array.from({ length: n }, (_, j) => {
          let s = 0;
          for (let p = 0; p < k; p++) s += A[i][p] * B[p][j];
          return cleanNumber(s);
        })
      );
    },
    pow: (A, n) => {
      if (A.length !== A[0].length) throw new Error('ต้องเป็นเมทริกซ์จัตุรัส');
      if (n < 0) { A = Matrix.inv(A); n = -n; }
      let res = Matrix.identity(A.length);
      let base = Matrix.clone(A);
      while (n > 0) {
        if (n & 1) res = Matrix.mul(res, base);
        base = Matrix.mul(base, base);
        n >>= 1;
      }
      return res;
    },
    rref: (A) => {
      const M = Matrix.clone(A);
      const m = M.length, n = M[0].length;
      let lead = 0, rank = 0;
      for (let r = 0; r < m; r++) {
        if (lead >= n) break;
        let i = r;
        let maxVal = Math.abs(M[i][lead]);
        for (let k = r + 1; k < m; k++) {
          if (Math.abs(M[k][lead]) > maxVal) { maxVal = Math.abs(M[k][lead]); i = k; }
        }
        if (maxVal < 1e-12) { lead++; r--; continue; }
        [M[i], M[r]] = [M[r], M[i]];
        const piv = M[r][lead];
        for (let j = 0; j < n; j++) M[r][j] /= piv;
        for (let i2 = 0; i2 < m; i2++) {
          if (i2 !== r) {
            const f = M[i2][lead];
            for (let j = 0; j < n; j++) M[i2][j] -= f * M[r][j];
          }
        }
        lead++; rank++;
      }
      return { matrix: M.map(r => r.map(cleanNumber)), rank };
    },
    det: (A) => {
      const n = A.length;
      if (n !== A[0].length) throw new Error('ต้องเป็นเมทริกซ์จัตุรัส');
      const M = Matrix.clone(A);
      let sign = 1, d = 1;
      for (let i = 0; i < n; i++) {
        let pivRow = i;
        for (let r = i + 1; r < n; r++) {
          if (Math.abs(M[r][i]) > Math.abs(M[pivRow][i])) pivRow = r;
        }
        if (Math.abs(M[pivRow][i]) < 1e-14) return 0;
        if (pivRow !== i) { [M[i], M[pivRow]] = [M[pivRow], M[i]]; sign = -sign; }
        d *= M[i][i];
        for (let r = i + 1; r < n; r++) {
          const f = M[r][i] / M[i][i];
          for (let c = i; c < n; c++) M[r][c] -= f * M[i][c];
        }
      }
      return cleanNumber(sign * d);
    },
    inv: (A) => {
      const n = A.length;
      if (n !== A[0].length) throw new Error('ต้องเป็นเมทริกซ์จัตุรัส');
      const aug = A.map((r, i) => r.concat(Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))));
      const { matrix, rank } = Matrix.rref(aug);
      if (rank < n) throw new Error('เมทริกซ์เอกฐาน (det = 0) ไม่มีอินเวอร์ส');
      // Check left half is identity
      for (let i = 0; i < n; i++) {
        if (Math.abs(matrix[i][i] - 1) > 1e-8) throw new Error('เมทริกซ์เอกฐาน (det = 0) ไม่มีอินเวอร์ส');
      }
      return matrix.map(r => r.slice(n).map(cleanNumber));
    },
    solveLinear: (A, b) => {
      const m = A.length, n = A[0].length;
      const aug = A.map((r, i) => r.concat([b[i]]));
      const { matrix, rank } = Matrix.rref(aug);
      // Check inconsistency
      for (let i = 0; i < m; i++) {
        const allZero = matrix[i].slice(0, n).every(v => Math.abs(v) < 1e-10);
        if (allZero && Math.abs(matrix[i][n]) > 1e-9) {
          return { status: 'none', rref: matrix, rank };
        }
      }
      if (rank < n) {
        return { status: 'infinite', rref: matrix, rank };
      }
      return {
        status: 'unique',
        solution: Array.from({ length: n }, (_, i) => cleanNumber(matrix[i][n])),
        rref: matrix,
        rank
      };
    },
    // QR Algorithm (simple unshifted / Rayleigh for symmetric & real matrices, exact for 2x2)
    eigenvalues: (A) => {
      const n = A.length;
      if (n !== A[0].length) throw new Error('ต้องเป็นเมทริกซ์จัตุรัส');
      if (n === 1) return [new Complex(A[0][0], 0)];
      if (n === 2) {
        const tr = A[0][0] + A[1][1];
        const dt = A[0][0] * A[1][1] - A[0][1] * A[1][0];
        return solvePolynomial([1, -tr, dt]);
      }
      if (n === 3) {
        // Exact characteristic polynomial: λ^3 - tr·λ^2 + c2·λ - det = 0
        const tr = A[0][0] + A[1][1] + A[2][2];
        const c2 = (A[0][0]*A[1][1] - A[0][1]*A[1][0]) + (A[0][0]*A[2][2] - A[0][2]*A[2][0]) + (A[1][1]*A[2][2] - A[1][2]*A[2][1]);
        const dt = Matrix.det(A);
        return solvePolynomial([1, -tr, c2, -dt]);
      }
      // General n >= 4 via Gram-Schmidt QR iteration (real eigenvalues)
      let H = Matrix.clone(A);
      for (let iter = 0; iter < 150; iter++) {
        // Modified Gram-Schmidt
        const Q = Array.from({ length: n }, () => Array(n).fill(0));
        const R = Array.from({ length: n }, () => Array(n).fill(0));
        const cols = Array.from({ length: n }, (_, j) => H.map(r => r[j]));
        for (let j = 0; j < n; j++) {
          let v = cols[j].slice();
          for (let i = 0; i < j; i++) {
            const qi = Q.map(r => r[i]);
            const dot = qi.reduce((s, x, k) => s + x * v[k], 0);
            R[i][j] = dot;
            for (let k = 0; k < n; k++) v[k] -= dot * qi[k];
          }
          const norm = Math.hypot(...v);
          R[j][j] = norm;
          if (norm > 1e-14) {
            for (let k = 0; k < n; k++) Q[k][j] = v[k] / norm;
          }
        }
        H = Matrix.mul(R, Q);
      }
      const evals = [];
      let i = 0;
      while (i < n) {
        if (i + 1 < n && Math.abs(H[i + 1][i]) > 1e-5) {
          const tr = H[i][i] + H[i + 1][i + 1];
          const dt = H[i][i] * H[i + 1][i + 1] - H[i][i + 1] * H[i + 1][i];
          evals.push(...solvePolynomial([1, -tr, dt]));
          i += 2;
        } else {
          evals.push(new Complex(cleanNumber(H[i][i]), 0));
          i++;
        }
      }
      return evals;
    }
  };

  const Vector = {
    add: (u, v) => u.map((x, i) => cleanNumber(x + v[i])),
    sub: (u, v) => u.map((x, i) => cleanNumber(x - v[i])),
    dot: (u, v) => cleanNumber(u.reduce((s, x, i) => s + x * v[i], 0)),
    norm: (u) => cleanNumber(Math.hypot(...u)),
    unit: (u) => {
      const m = Math.hypot(...u);
      return m === 0 ? u.map(() => 0) : u.map(x => cleanNumber(x / m));
    },
    cross: (u, v) => [
      cleanNumber(u[1] * v[2] - u[2] * v[1]),
      cleanNumber(u[2] * v[0] - u[0] * v[2]),
      cleanNumber(u[0] * v[1] - u[1] * v[0])
    ],
    angle: (u, v, unit = 'DEG') => {
      const mu = Math.hypot(...u), mv = Math.hypot(...v);
      if (mu === 0 || mv === 0) return NaN;
      const cos = Math.max(-1, Math.min(1, Vector.dot(u, v) / (mu * mv)));
      return cleanNumber(angleFromRad(Math.acos(cos), unit));
    },
    proj: (u, v) => {
      const vv = Vector.dot(v, v);
      if (vv === 0) return v.map(() => 0);
      const s = Vector.dot(u, v) / vv;
      return v.map(x => cleanNumber(x * s));
    }
  };

  // ---------- Statistics & Probability Distributions ----------
  const Stats = {
    oneVar: (arr) => {
      const data = arr.filter(Number.isFinite).slice().sort((a, b) => a - b);
      const n = data.length;
      if (n === 0) return null;
      const sum = data.reduce((a, b) => a + b, 0);
      const sum2 = data.reduce((a, b) => a + b * b, 0);
      const mean = sum / n;
      const ss = data.reduce((a, b) => a + (b - mean) ** 2, 0);
      const popVar = ss / n;
      const sampVar = n > 1 ? ss / (n - 1) : NaN;
      const medianOf = (s) => {
        const m = s.length;
        return m % 2 === 1 ? s[(m - 1) / 2] : 0.5 * (s[m / 2 - 1] + s[m / 2]);
      };
      const median = medianOf(data);
      const lo = data.slice(0, Math.floor(n / 2));
      const hi = data.slice(Math.ceil(n / 2));
      const q1 = lo.length ? medianOf(lo) : data[0];
      const q3 = hi.length ? medianOf(hi) : data[n - 1];
      // Mode
      const freq = new Map();
      let maxF = 0;
      for (const x of data) {
        const c = (freq.get(x) || 0) + 1;
        freq.set(x, c);
        if (c > maxF) maxF = c;
      }
      const modes = maxF > 1 ? Array.from(freq.entries()).filter(([, c]) => c === maxF).map(([x]) => x) : [];
      const skew = n > 2 && sampVar > 0
        ? (n / ((n - 1) * (n - 2))) * data.reduce((a, b) => a + ((b - mean) / Math.sqrt(sampVar)) ** 3, 0)
        : NaN;
      return {
        n, sum: cleanNumber(sum), sum2: cleanNumber(sum2), mean: cleanNumber(mean),
        min: data[0], q1: cleanNumber(q1), median: cleanNumber(median), q3: cleanNumber(q3),
        max: data[n - 1], range: cleanNumber(data[n - 1] - data[0]), iqr: cleanNumber(q3 - q1),
        popVar: cleanNumber(popVar), popStd: cleanNumber(Math.sqrt(popVar)),
        sampVar: cleanNumber(sampVar), sampStd: cleanNumber(Math.sqrt(sampVar)),
        modes, skew: cleanNumber(skew), sorted: data
      };
    },
    linearReg: (xs, ys) => {
      const n = Math.min(xs.length, ys.length);
      if (n < 2) return null;
      let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
      for (let i = 0; i < n; i++) {
        sx += xs[i]; sy += ys[i];
        sxx += xs[i] * xs[i]; syy += ys[i] * ys[i]; sxy += xs[i] * ys[i];
      }
      const denom = n * sxx - sx * sx;
      if (Math.abs(denom) < 1e-14) return null;
      const a = (n * sxy - sx * sy) / denom;
      const b = (sy - a * sx) / n;
      const rDen = Math.sqrt(Math.max(0, (n * sxx - sx * sx) * (n * syy - sy * sy)));
      const r = rDen > 0 ? (n * sxy - sx * sy) / rDen : 1;
      return { type: 'linear', a: cleanNumber(a), b: cleanNumber(b), r: cleanNumber(r), r2: cleanNumber(r * r), predict: (x) => a * x + b, eq: `y = ${cleanNumber(a)}x ${b >= 0 ? '+' : '−'} ${Math.abs(cleanNumber(b))}` };
    },
    quadReg: (xs, ys) => {
      const n = Math.min(xs.length, ys.length);
      if (n < 3) return null;
      let s = [0, 0, 0, 0, 0];
      let sy = 0, sxy = 0, sx2y = 0;
      for (let i = 0; i < n; i++) {
        const x = xs[i], y = ys[i];
        for (let k = 0; k <= 4; k++) s[k] += Math.pow(x, k);
        sy += y; sxy += x * y; sx2y += x * x * y;
      }
      const res = Matrix.solveLinear(
        [[s[4], s[3], s[2]], [s[3], s[2], s[1]], [s[2], s[1], s[0]]],
        [sx2y, sxy, sy]
      );
      if (res.status !== 'unique') return null;
      const [a, b, c] = res.solution;
      const my = sy / n;
      let ssTot = 0, ssRes = 0;
      for (let i = 0; i < n; i++) {
        const yh = a * xs[i] ** 2 + b * xs[i] + c;
        ssTot += (ys[i] - my) ** 2; ssRes += (ys[i] - yh) ** 2;
      }
      const r2 = ssTot > 0 ? 1 - ssRes / ssTot : 1;
      return { type: 'quad', a, b, c, r2: cleanNumber(r2), predict: (x) => a * x * x + b * x + c, eq: `y = ${a}x² ${b >= 0 ? '+' : '−'} ${Math.abs(b)}x ${c >= 0 ? '+' : '−'} ${Math.abs(c)}` };
    },
    expReg: (xs, ys) => {
      const pairs = xs.map((x, i) => [x, ys[i]]).filter(([, y]) => y > 0);
      if (pairs.length < 2) return null;
      const lin = Stats.linearReg(pairs.map(p => p[0]), pairs.map(p => Math.log(p[1])));
      if (!lin) return null;
      const a = cleanNumber(Math.exp(lin.b)), b = cleanNumber(lin.a);
      return { type: 'exp', a, b, r: lin.r, r2: lin.r2, predict: (x) => a * Math.exp(b * x), eq: `y = ${a}·e^(${b}x)` };
    },
    powReg: (xs, ys) => {
      const pairs = xs.map((x, i) => [x, ys[i]]).filter(([x, y]) => x > 0 && y > 0);
      if (pairs.length < 2) return null;
      const lin = Stats.linearReg(pairs.map(p => Math.log(p[0])), pairs.map(p => Math.log(p[1])));
      if (!lin) return null;
      const a = cleanNumber(Math.exp(lin.b)), b = cleanNumber(lin.a);
      return { type: 'pow', a, b, r: lin.r, r2: lin.r2, predict: (x) => a * Math.pow(x, b), eq: `y = ${a}·x^(${b})` };
    },
    logReg: (xs, ys) => {
      const pairs = xs.map((x, i) => [x, ys[i]]).filter(([x]) => x > 0);
      if (pairs.length < 2) return null;
      const lin = Stats.linearReg(pairs.map(p => Math.log(p[0])), pairs.map(p => p[1]));
      if (!lin) return null;
      return { type: 'log', a: lin.a, b: lin.b, r: lin.r, r2: lin.r2, predict: (x) => lin.a * Math.log(x) + lin.b, eq: `y = ${lin.a}·ln(x) ${lin.b >= 0 ? '+' : '−'} ${Math.abs(lin.b)}` };
    },
    normalPdf: (x, mu = 0, sigma = 1) => Math.exp(-0.5 * ((x - mu) / sigma) ** 2) / (sigma * Math.sqrt(2 * Math.PI)),
    normalCdf: (x, mu = 0, sigma = 1) => 0.5 * (1 + erf((x - mu) / (sigma * Math.SQRT2))),
    normalInv: (p, mu = 0, sigma = 1) => {
      if (p <= 0 || p >= 1) return NaN;
      // Peter Acklam approximation
      const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.383577518672690e2, -3.066479806614716e1, 2.506628277459239];
      const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
      const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
      const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
      const pLow = 0.02425, pHigh = 1 - pLow;
      let q, r, z;
      if (p < pLow) {
        q = Math.sqrt(-2 * Math.log(p));
        z = (((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) / ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1);
      } else if (p <= pHigh) {
        q = p - 0.5; r = q * q;
        z = (((((a[0]*r+a[1])*r+a[2])*r+a[3])*r+a[4])*r+a[5])*q / (((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1);
      } else {
        q = Math.sqrt(-2 * Math.log(1 - p));
        z = -(((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) / ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1);
      }
      return cleanNumber(mu + sigma * z);
    },
    binomPmf: (k, n, p) => {
      k = Math.round(k); n = Math.round(n);
      if (k < 0 || k > n || p < 0 || p > 1) return 0;
      if (p === 0) return k === 0 ? 1 : 0;
      if (p === 1) return k === n ? 1 : 0;
      return Math.exp(logGamma(n + 1) - logGamma(k + 1) - logGamma(n - k + 1) + k * Math.log(p) + (n - k) * Math.log(1 - p));
    },
    binomCdf: (k, n, p) => {
      let s = 0;
      for (let i = 0; i <= Math.floor(k); i++) s += Stats.binomPmf(i, n, p);
      return Math.min(1, s);
    },
    poissonPmf: (k, lam) => {
      k = Math.round(k);
      if (k < 0 || lam < 0) return 0;
      if (lam === 0) return k === 0 ? 1 : 0;
      return Math.exp(k * Math.log(lam) - lam - logGamma(k + 1));
    },
    poissonCdf: (k, lam) => {
      let s = 0;
      for (let i = 0; i <= Math.floor(k); i++) s += Stats.poissonPmf(i, lam);
      return Math.min(1, s);
    },
    tPdf: (t, df) => {
      return Math.exp(logGamma((df + 1) / 2) - logGamma(df / 2)) / Math.sqrt(df * Math.PI) * Math.pow(1 + (t * t) / df, -(df + 1) / 2);
    },
    tCdf: (t, df) => {
      if (t === 0) return 0.5;
      const area = numericIntegral(x => Stats.tPdf(x, df), 0, Math.abs(t), 1e-8, 10);
      return t > 0 ? Math.min(1, 0.5 + area) : Math.max(0, 0.5 - area);
    },
    chi2Pdf: (x, df) => {
      if (x <= 0) return 0;
      return Math.exp((df / 2 - 1) * Math.log(x) - x / 2 - (df / 2) * Math.LN2 - logGamma(df / 2));
    },
    chi2Cdf: (x, df) => {
      if (x <= 0) return 0;
      return Math.min(1, numericIntegral(u => Stats.chi2Pdf(u, df), 1e-9, x, 1e-7, 10));
    }
  };

  return {
    Complex,
    parse,
    evalAST,
    tokenize,
    normalizeInput,
    getFreeVars,
    compileRealFn,
    compileRealFn2D,
    formatValue,
    formatReal,
    formatNumberHtml,
    detectExactReal,
    cleanNumber,
    angleToRad,
    angleFromRad,
    numericDerivative,
    numericIntegral,
    numericLimit,
    solveNewton,
    solveBisection,
    findAllRoots,
    solvePolynomial,
    symbolicDiff,
    simplify,
    astToString,
    astToPrettyHtml,
    factorial,
    gammaReal,
    nCr,
    nPr,
    gcd,
    lcm,
    erf,
    erfc,
    isPrime,
    primeFactors,
    Matrix,
    Vector,
    Stats,
    CONSTANTS,
    BUILTIN_FUNCS
  };
}));
