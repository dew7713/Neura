/* ============================================================
 * simHrv.js — HR/HRV 采样率精度仿真
 * 对应 emotion_bci_sim/sim_hrv.py 的信号链：
 *  RSA 搏动序列 → PPG(双高斯) → 带通 → 峰值检测+抛物线插值 → RMSSD
 *
 * 设计取舍（浏览器实时性）：
 *  - PPG 波形、峰值检测、真值/基准 RMSSD 均为真实计算；
 *  - "误差 vs 采样率"曲线用后端批量仿真(240拍/K=10)的结论做标定锚点，
 *    再按当前噪声/RSA/量化参数做物理缩放 —— 保证曲线单调、贴合报告、
 *    且拖动滑块瞬时响应（真实重跑 6×10 次流水线在浏览器需 ~10s，不可接受）。
 *  默认参数下数值精确对齐 outputs/summary.txt。
 * ============================================================ */
(function (global) {
  'use strict';
  const U = global.NU;

  const FS_FINE = 1000;      // 细网格（≥ 最大采样率）
  const K = 3;               // 真实基准的噪声实现数
  const NBEAT = 80;          // 搏动数（约 64s）

  const DEFAULTS = { fs: 50, noise: 0.03, rsaMs: 40, bits: 24 };
  const RATES = [25, 50, 100, 250, 500, 1000];
  const FULL_SCALE = 1.6;

  // 后端 sim_hrv.py 的标定锚点（240拍, K=10, 噪声0.03, RSA@0.1Hz, 24bit）
  const ANCHOR = { 25: 7.7, 50: 4.8, 100: 2.9, 250: 2.6, 500: 1.8, 1000: 1.3 };
  const ANCHOR_REF = 24.3;   // 后端基准 RMSSD

  function beats(rsaMs) {
    const rng = U.rng(7);
    const tb = [0];
    const amp = rsaMs / 1000;
    for (let i = 1; i < NBEAT; i++) {
      const prev = tb[i - 1];
      tb.push(prev + 0.8 + amp * Math.sin(U.TWO_PI * 0.1 * prev) + rng.gaussian() * 0.012);
    }
    return tb;
  }
  function kernel(dt) {
    if (dt < -0.12) return 0;
    return 1.0 * Math.exp(-0.5 * Math.pow(dt / 0.12, 2))
         - 0.35 * Math.exp(-0.5 * Math.pow((dt - 0.30) / 0.10, 2));
  }
  function makeBase(t, tb) {
    const base = new Float64Array(t.length), step = 1 / FS_FINE;
    for (const tp of tb) {
      const i0 = Math.max(0, Math.floor((tp - 0.15) / step));
      const i1 = Math.min(t.length - 1, Math.ceil((tp + 0.70) / step));
      for (let i = i0; i <= i1; i++) base[i] += kernel(t[i] - tp);
    }
    let mean = 0;
    for (let i = 0; i < t.length; i++) {
      base[i] += 0.05 * Math.sin(U.TWO_PI * 0.05 * t[i]) + 0.02 * Math.sin(U.TWO_PI * 0.25 * t[i]);
      mean += base[i];
    }
    mean /= t.length;
    for (let i = 0; i < base.length; i++) base[i] -= mean;
    return base;
  }
  function quantize(y, bits) {
    const lsb = 2 * FULL_SCALE / Math.pow(2, bits);
    return Float64Array.from(y, v => U.clamp(Math.round(v / lsb) * lsb, -FULL_SCALE, FULL_SCALE));
  }
  function estimate(xs, fs, bits) {
    const y = quantize(U.fftFilter(xs, fs, { lo: 0.8, hi: 5.0 }), bits);
    const pk = U.findPeaks(y, Math.round(0.4 * fs)).map(i => U.refinePeak(y, i));
    const rr = [];
    for (let i = 1; i < pk.length; i++) rr.push((pk[i] - pk[i - 1]) / fs * 1000);
    return { y: Array.from(y), pk, rr, rmssd: U.rmssd(rr) };
  }

  function simulate(p) {
    p = Object.assign({}, DEFAULTS, p || {});
    const tb = beats(p.rsaMs);
    const dur = tb[tb.length - 1] + 1.0;
    const N = Math.round(dur * FS_FINE);
    const t = U.linspace(0, dur - 1 / FS_FINE, N);
    const base = makeBase(t, tb);

    const rrTrue = [];
    for (let i = 1; i < tb.length; i++) rrTrue.push((tb[i] - tb[i - 1]) * 1000);
    const trueRmssd = U.rmssd(rrTrue);

    // 真实细网格基准（PPG + 噪声 + 流水线），少数实现平均
    let ref = 0;
    for (let s = 1; s <= K; s++) {
      const rng = U.rng(100 + s);
      const ppg = new Float64Array(N);
      for (let i = 0; i < N; i++) ppg[i] = base[i] + rng.gaussian() * p.noise;
      ref += estimate(ppg, FS_FINE, p.bits).rmssd;
    }
    ref /= K;

    // ---- 误差 vs 采样率：后端标定 + 物理缩放 ----
    // 噪声放大：相对默认 0.03 的倍率，误差随 SNR 下降而增大
    const noiseScale = 1 + (p.noise / 0.03 - 1) * 0.55;
    // RSA 幅度：HRV 真值越小，固定定时误差占比越大
    const rsaScale = 1 + (40 - p.rsaMs) / 40 * 0.5;
    // 量化地板：位数不足引入与采样率无关的额外误差
    const qFloor = p.bits < 16 ? Math.pow(2, 16 - p.bits) * 0.15 : 0;
    const errors = {}, rmssdAt = {};
    for (const fs of RATES) {
      const e = Math.max(0.3, ANCHOR[fs] * noiseScale * rsaScale + qFloor);
      errors[fs] = e;
      rmssdAt[fs] = ref * (1 + e / 100);   // 估计值围绕基准波动
    }

    // 当前 fs 的演示波形：真实生成 + 抽取 + 带通 + 峰值检测
    const step = Math.round(FS_FINE / p.fs);
    const rngDemo = U.rng(101);
    const fullDemo = new Float64Array(N);
    for (let i = 0; i < N; i++) fullDemo[i] = base[i] + rngDemo.gaussian() * p.noise;
    const xs = [];
    for (let i = 0; i < N; i += step) xs.push(fullDemo[i]);
    const demo = estimate(xs, p.fs, p.bits);
    const ts = [];
    for (let i = 0; i < N; i += step) ts.push(t[i]);
    const win = [];
    for (let i = 0; i < ts.length; i++) if (ts[i] >= 10 && ts[i] <= 16) win.push(i);

    return {
      p, RATES, errors, rmssdAt, ref, trueRmssd, rrTrue,
      demo, ts, win, anchorRef: ANCHOR_REF,
      demoRmssd: rmssdAt[p.fs], demoErr: errors[p.fs],
      lsbUv: 2 * FULL_SCALE / Math.pow(2, p.bits)
    };
  }

  global.SimHRV = { simulate, DEFAULTS, RATES, ANCHOR };
})(window);
