/* ============================================================
 * utils.js — 数学与信号工具
 * 与后端 emotion_bci_sim/common.py 的算法口径保持一致：
 *   fft_filter / rmssd / find_peaks / refine_peak
 * 额外提供可复现随机数，保证每次刷新数值稳定。
 * ============================================================ */
(function (global) {
  'use strict';

  const U = {};

  /* ---------- 基础数学 ---------- */
  U.clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  U.log10 = Math.log10;
  U.TWO_PI = 2 * Math.PI;
  U.sqrt = Math.sqrt;
  U.round = (x, n) => { const p = Math.pow(10, n); return Math.round(x * p) / p; };

  U.linspace = (a, b, n) => {
    const out = new Array(n);
    for (let i = 0; i < n; i++) out[i] = n === 1 ? a : a + (b - a) * i / (n - 1);
    return out;
  };
  U.logspace = (a, b, n) => {
    const out = new Array(n);
    for (let i = 0; i < n; i++) out[i] = n === 1 ? Math.pow(10, a) : Math.pow(10, a + (b - a) * i / (n - 1));
    return out;
  };

  /* ---------- 可复现随机数 (mulberry32) ---------- */
  U.rng = function (seed) {
    let s = seed >>> 0;
    const next = function () {
      s |= 0; s = (s + 0x6D2B79F5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    next.gaussian = function () {                 // Box–Muller
      let u = 0, v = 0;
      while (u === 0) u = next();
      while (v === 0) v = next();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(U.TWO_PI * v);
    };
    return next;
  };

  /* ---------- FFT (迭代 radix-2, 复数原地) ---------- */
  function fftInPlace(re, im, inverse) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) {
        let t = re[i]; re[i] = re[j]; re[j] = t;
        t = im[i]; im[i] = im[j]; im[j] = t;
      }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = (inverse ? 2 : -2) * Math.PI / len;
      const wr = Math.cos(ang), wi = Math.sin(ang);
      const half = len >> 1;
      for (let i = 0; i < n; i += len) {
        let cr = 1, ci = 0;
        for (let k = 0; k < half; k++) {
          const ur = re[i + k],        ui = im[i + k];
          const vr = re[i + k + half] * cr - im[i + k + half] * ci;
          const vi = re[i + k + half] * ci + im[i + k + half] * cr;
          re[i + k] = ur + vr;        im[i + k] = ui + vi;
          re[i + k + half] = ur - vr; im[i + k + half] = ui - vi;
          const ncr = cr * wr - ci * wi;
          ci = cr * wi + ci * wr; cr = ncr;
        }
      }
    }
    if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
  }

  function nextPow2(x) { let n = 1; while (n < x) n <<= 1; return n; }

  /* ---------- 零相位频域滤波 (对齐 common.fft_filter) ----------
   * opts: {lo, hi, notch, notchBw=2, order=6}
   * H(f) = 1/(1+(lo/f)^order) * 1/(1+(f/hi)^order) * [1 - exp(-0.5*((f-notch)/bw)^2)]
   */
  U.fftFilter = function (x, fs, opts) {
    opts = opts || {};
    const N = x.length;
    const n = nextPow2(N);
    const re = new Float64Array(n), im = new Float64Array(n);
    for (let i = 0; i < N; i++) re[i] = x[i];
    fftInPlace(re, im, false);
    const lo = opts.lo, hi = opts.hi, notch = opts.notch;
    const bw = opts.notchBw || 2.0, order = opts.order || 6;
    for (let k = 0; k < n; k++) {
      const f = k <= n / 2 ? k * fs / n : (k - n) * fs / n;
      const af = Math.abs(f);
      let H = 1;
      if (lo && lo > 0) H *= 1 / (1 + Math.pow(lo / (af + 1e-9), order));
      if (hi && hi > 0) H *= 1 / (1 + Math.pow(af / (hi + 1e-9), order));
      if (notch != null) H *= 1 - Math.exp(-0.5 * Math.pow((af - notch) / bw, 2));
      re[k] *= H; im[k] *= H;
    }
    fftInPlace(re, im, true);
    const out = new Float64Array(N);
    for (let i = 0; i < N; i++) out[i] = re[i];
    return out;
  };

  /* ---------- RMSSD (对齐 common.rmssd) ---------- */
  U.rmssd = function (rr) {
    if (!rr || rr.length < 2) return NaN;
    let s = 0;
    for (let i = 1; i < rr.length; i++) { const d = rr[i] - rr[i - 1]; s += d * d; }
    return Math.sqrt(s / (rr.length - 1));
  };

  /* ---------- 峰值检测 + 抛物线插值 (对齐 common.find_peaks / refine_peak) ---------- */
  U.findPeaks = function (y, minDist) {
    const n = y.length, cand = [];
    for (let i = 1; i < n - 1; i++) if (y[i] > y[i - 1] && y[i] >= y[i + 1]) cand.push(i);
    const picked = [];
    for (const i of cand) {
      if (!picked.length || i - picked[picked.length - 1] >= minDist) picked.push(i);
      else if (y[i] > y[picked[picked.length - 1]]) picked[picked.length - 1] = i;
    }
    return picked;
  };
  U.refinePeak = function (y, i) {
    if (i <= 0 || i >= y.length - 1) return i;
    const a = y[i - 1], b = y[i], c = y[i + 1];
    const den = a - 2 * b + c;
    if (Math.abs(den) < 1e-12) return i;
    return i + 0.5 * (a - c) / den;
  };

  /* ---------- log-sigmoid ---------- */
  U.sig = x => 1 / (1 + Math.exp(-x));

  /* ---------- 格式化 ---------- */
  U.fmt = (x, d) => (x == null || !isFinite(x)) ? '—' : Number(x).toFixed(d == null ? 1 : d);

  global.NU = U;
})(window);
