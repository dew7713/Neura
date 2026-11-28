/* ============================================================
 * simAfe.js — EEG 前端 (ADS1299) 行为级仿真
 * 逐行对应 emotion_bci_sim/sim_afe.py：
 *  1) 噪声预算 vs 电极阻抗
 *  2) 50Hz 共模抑制 (电极不平衡 + BIAS/DRL + 芯片本征 CMRR)
 *  3) 24bit 动态范围
 *  4) 时域 α 恢复
 * 默认参数下复现 outputs/summary.txt 的关键数值。
 * ============================================================ */
(function (global) {
  'use strict';
  const U = global.NU;

  const K = 1.380649e-23, TEMP = 300.0;
  const BW = 70.0;                 // 噪声带宽 (datasheet 口径)
  const VN_ADC = 1.0 / 6.6;        // 1µVpp -> 0.1515 µVrms
  const GAIN = 24.0, VREF = 4.5;

  const DEFAULTS = { Re: 1e4, dZ: 1e4, Vcm: 10.0, drlDb: 40, cmrrDb: 110, CinPF: 20 };

  /* 电极热噪声 µVrms: sqrt(4kTR·BW) */
  function thermal(Re) { return Math.sqrt(4 * K * TEMP * Re * BW) * 1e6; }
  function totalNoise(Re) { const e = thermal(Re); return Math.sqrt(e * e + VN_ADC * VN_ADC); }
  function snr(pk, vn) { return 20 * Math.log10((pk / Math.SQRT2) / vn); }
  function db(x) { return 20 * Math.log10(Math.max(x, 1e-15)); }

  function simulate(p) {
    p = Object.assign({}, DEFAULTS, p || {});
    const A_BIAS = Math.pow(10, p.drlDb / 20);          // DRL 环路增益 (0dB -> 1)
    const Zin = 1 / (2 * Math.PI * 50 * p.CinPF * 1e-12); // 50Hz 差分输入阻抗 Ω

    // ---- 1) 噪声预算 ----
    const ReArr = U.logspace(2, 6, 240);
    const vnE = ReArr.map(thermal);
    const vnTot = ReArr.map(totalNoise);
    const vnE10k = thermal(p.Re), vnTot10k = totalNoise(p.Re);
    const snrAlpha = snr(20.0, vnTot10k), snrBeta = snr(5.0, vnTot10k);

    // ---- 2) 50Hz 共模抑制 ----
    const dZarr = U.logspace(1, 6, 240);
    const vArt0 = dZarr.map(dz => p.Vcm * dz / Zin * 1e6);          // 无 DRL 差模伪迹 µV
    const vArt1 = vArt0.map(v => v / (1 + A_BIAS));                  // 加 DRL
    const vIntr = p.Vcm / Math.pow(10, p.cmrrDb / 20) * 1e6;         // 芯片本征残留 µV
    const vTot1 = vArt0.map((v, i) => Math.sqrt(vArt1[i] * vArt1[i] + vIntr * vIntr));

    const art0 = p.Vcm * p.dZ / Zin * 1e6;
    const artDrl = art0 / (1 + A_BIAS);
    const artWithIntr = Math.sqrt(artDrl * artDrl + vIntr * vIntr);
    const cmrr0 = db(Zin / p.dZ);
    const cmrr1 = db(Zin / p.dZ * (1 + A_BIAS));

    // ---- 4) 时域恢复 ----
    const fs = 250, dur = 2.0, N = Math.round(fs * dur);
    const tt = U.linspace(0, dur - 1 / fs, N);
    const rng = U.rng(3);
    const alpha = tt.map(t => 20 * Math.sin(U.TWO_PI * 10 * t));
    const cm50 = tt.map(t => 500 * Math.sin(U.TWO_PI * 50 * t));
    const noise = tt.map(() => rng.gaussian() * vnTot10k);
    const raw = tt.map((_, i) => alpha[i] + cm50[i] + noise[i]);
    const rec = U.fftFilter(raw, fs, { lo: 8, hi: 13, notch: 50, notchBw: 2.0 });

    // ---- 3) 动态范围 (对数横轴) ----
    const drItems = [
      { label: 'LSB(折合输入) 0.022µV', val: VREF / Math.pow(2, 23) / GAIN },
      { label: '总噪声 ' + U.fmt(vnTot10k, 3) + 'µV', val: vnTot10k },
      { label: 'α 节律 20µVpk', val: 20 },
      { label: '差模直流偏置 30mV', val: 3e4 },
      { label: '等效满量程 187.5mV', val: VREF / GAIN * 1e6 }
    ];

    return {
      p, Zin, vnE10k, vnTot10k, vnAdc: VN_ADC, snrAlpha, snrBeta,
      ReArr, vnE, vnTot, dZarr, vArt0, vArt1, vTot1, vIntr,
      art0, artDrl, artWithIntr, cmrr0, cmrr1,
      tt, alpha, raw, rec, drItems,
      lsbUv: VREF / Math.pow(2, 23) * 1e6,
      fullScaleUv: VREF / GAIN * 1e6
    };
  }

  global.SimAFE = { simulate, DEFAULTS };
})(window);
