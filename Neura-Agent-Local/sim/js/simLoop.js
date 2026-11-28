/* ============================================================
 * simLoop.js — 闭环情绪调节概念演示
 * 逐段对应 emotion_bci_sim/sim_loop.py：
 *  呼吸引导(6次/分) → 副交感张力 P(t)↑ → HR↓ / RSA↑ → RMSSD↑ → 唤醒度↓
 *  搏动级 IPFM + 30 拍滑动窗 RMSSD + 平滑。
 * ============================================================ */
(function (global) {
  'use strict';
  const U = global.NU;

  const DEFAULTS = { tStart: 60, tau: 130, a0: 0.85, T: 360, speed: 30 };

  function simulate(p) {
    p = Object.assign({}, DEFAULTS, p || {});
    const { tStart, tau, a0, T } = p;
    const rng = U.rng(11);
    const RISE_NOM = 0.65;  // 后端标称上升幅度：a0=0.85 时 P(t)=0.15+0.65*(1-exp(...))
    const base = 1 - a0;
    // 低基线时限制上升幅度，保证 P≤0.94（arousal≥0.06，不会出现负值）。
    // a0=0.85 时 base=0.15，0.94-0.15=0.79 > 0.65，故 RISE 仍为 0.65，默认数值与报告完全一致。
    const RISE = Math.min(RISE_NOM, 0.94 - base);

    // P(t): 呼吸引导后的副交感张力（后端同款指数上升）
    function P(t) {
      return base + RISE * (1 - Math.exp(-Math.max(t - tStart, 0) / tau));
    }

    // 搏动级 IPFM
    const tb = [0];
    while (tb[tb.length - 1] < T) {
      const t0 = tb[tb.length - 1];
      const pp = P(t0);
      const hrMean = a0 === 0.85 ? (95 - 35 * pp) : (95 - 35 * pp);   // 后端: 95-35P
      const aRsa = 70 * pp;                                            // RSA 幅度 ms
      let rr = 60000 / hrMean + aRsa * Math.sin(U.TWO_PI * 0.1 * t0) + rng.gaussian() * 8;
      rr = Math.max(rr, 350);
      tb.push(t0 + rr / 1000);
    }
    const tPlot = tb.slice(1);
    const rrMs = [];
    for (let i = 1; i < tb.length; i++) rrMs.push((tb[i] - tb[i - 1]) * 1000);
    const hrInst = rrMs.map(rr => 60000 / rr);

    // 30 拍滑动窗 RMSSD
    const win = 30;
    const rmRaw = new Array(rrMs.length).fill(null);
    for (let i = win; i < rrMs.length; i++) rmRaw[i] = U.rmssd(rrMs.slice(i - win, i));

    function smooth(arr, k) {
      const out = new Array(arr.length).fill(null);
      const idx = arr.map((v, i) => v == null ? -1 : i).filter(i => i >= 0).map(i => i);
      const vals = idx.map(i => arr[i]);
      const sm = [];
      for (let i = 0; i < vals.length; i++) {
        let s = 0, c = 0;
        for (let j = Math.max(0, i - (k >> 1)); j <= Math.min(vals.length - 1, i + (k >> 1)); j++) { s += vals[j]; c++; }
        sm.push(s / c);
      }
      idx.forEach((orig, j) => { out[orig] = sm[j]; });
      return out;
    }
    const hrS = smooth(hrInst, 15);
    const rmS = smooth(rmRaw, 15);

    // 唤醒度曲线
    const tt = U.linspace(0, T, 800);
    const arousal = tt.map(t => 1 - P(t));

    // 端点指标
    function avg(arr, mask) {
      let s = 0, c = 0;
      arr.forEach((v, i) => { if (v != null && mask(tPlot[i])) { s += v; c++; } });
      return c ? s / c : null;
    }
    const m0 = t => t < 50;
    const m1 = t => t > T - 60;
    const metrics = {
      hrStart: avg(hrInst, m0), hrEnd: avg(hrInst, m1),
      rmStart: avg(rmS, m0), rmEnd: avg(rmS, m1),
      arStart: arousal[0], arEnd: arousal[arousal.length - 1]
    };

    return { p, tPlot, hrInst, hrS, rmS, tt, arousal, metrics, P };
  }

  global.SimLoop = { simulate, DEFAULTS };
})(window);
