/* ============================================================
 * app.js — 主控：控件绑定 / 数值卡 / 图表重绘 / 播放动画
 * ============================================================ */
(function (global) {
  'use strict';
  const U = global.NU, C = global.Charts.COLORS;
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const redraw = { afe: null, hrv: null, loop: null };

  /* ---------- 标签页 ---------- */
  $$('#tabs .tab').forEach(btn => {
    btn.onclick = () => {
      $$('#tabs .tab').forEach(b => b.classList.toggle('active', b === btn));
      $$('.panel').forEach(p => p.classList.remove('active'));
      $('#panel-' + btn.dataset.tab).classList.add('active');
      setTimeout(() => { if (btn.dataset.tab === 'afe') redraw.afe && redraw.afe(); if (btn.dataset.tab === 'hrv') redraw.hrv && redraw.hrv(); if (btn.dataset.tab === 'loop') redraw.loop && redraw.loop(); }, 30);
    };
  });

  /* ---------- 工具：数值卡 ---------- */
  function metric(label, value, unit, sub, cls) {
    return `<div class="metric ${cls || ''}"><div class="m-label">${label}</div>` +
           `<div class="m-value">${value}${unit ? `<small>${unit}</small>` : ''}</div>` +
           (sub ? `<div class="m-sub">${sub}</div>` : '') + `</div>`;
  }
  function setMetrics(el, html) { el.innerHTML = html; }

  /* ============================================================
   * TAB 1 — EEG 前端
   * ============================================================ */
  const afeDefaults = { Re: 4, dZ: 4, Vcm: 10, DRL: 40, CMRR: 110, Cin: 20 };
  function afeParams() {
    return {
      Re: Math.pow(10, +$('#afe-Re').value),
      dZ: Math.pow(10, +$('#afe-dZ').value),
      Vcm: +$('#afe-Vcm').value,
      drlDb: +$('#afe-DRL').value,
      cmrrDb: +$('#afe-CMRR').value,
      CinPF: +$('#afe-Cin').value
    };
  }
  function afeLabels() {
    $('#afe-Re-val').textContent = U.fmt(Math.pow(10, +$('#afe-Re').value) / 1000, 1) + ' kΩ';
    $('#afe-dZ-val').textContent = U.fmt(Math.pow(10, +$('#afe-dZ').value) / 1000, 1) + ' kΩ';
    $('#afe-Vcm-val').textContent = (+$('#afe-Vcm').value).toFixed(1) + ' V';
    $('#afe-DRL-val').textContent = (+$('#afe-DRL').value === 0 ? '关闭' : $('#afe-DRL').value + ' dB');
    $('#afe-CMRR-val').textContent = $('#afe-CMRR').value + ' dB';
    $('#afe-Cin-val').textContent = $('#afe-Cin').value + ' pF';
  }

  function renderAfe() {
    afeLabels();
    const m = global.SimAFE.simulate(afeParams());
    const good = m.vnTot10k < 0.5;
    setMetrics($('#afe-metrics'),
      metric('电极热噪声 @10kΩ', U.fmt(m.vnE10k, 3), 'µVrms', '√(4kTR·BW)') +
      metric('总输入参考噪声', U.fmt(m.vnTot10k, 3), 'µVrms', good ? '优于 0.5µV 门槛' : '高于 0.5µV 门槛', good ? 'good' : 'warn') +
      metric('α 波 SNR', U.fmt(m.snrAlpha, 1), 'dB', 'α=20µVpk @10Hz', 'hl') +
      metric('θ/β SNR', U.fmt(m.snrBeta, 1), 'dB', '5µVpk', 'blue') +
      metric('50Hz 输入阻抗', U.fmt(m.Zin / 1e6, 0), 'MΩ', 'C_IN=' + m.p.CinPF + 'pF') +
      metric('50Hz 伪迹（无DRL）', U.fmt(m.art0, 0), 'µV', 'ΔZ=' + U.fmt(m.p.dZ / 1000, 1) + 'kΩ', 'warn') +
      metric('50Hz 伪迹（加DRL）', U.fmt(m.artWithIntr, 1), 'µV', '含本征残留 ' + U.fmt(m.vIntr, 1) + 'µV', 'good') +
      metric('CMRR', U.fmt(m.cmrr0, 0) + ' → ' + U.fmt(m.cmrr1, 0), 'dB', '加 DRL 前后', 'amber')
    );

    // ① 噪声预算
    global.Charts.draw($('#afe-chart-noise'), {
      xLog: true, yLog: true, xLabel: '电极阻抗 Re (Ω)', yLabel: '输入参考噪声 (µVrms)',
      series: [
        { x: m.ReArr, y: m.vnE, color: C.blue, label: '电极热噪声 √(4kTR·BW)', width: 1.6 },
        { x: m.ReArr, y: m.vnTot, color: C.purple, label: '总输入参考噪声', width: 2.4 },
        { x: m.ReArr, y: m.ReArr.map(() => m.vnAdc), color: C.amber, label: 'ADS1299 本底 0.152µVrms', width: 1.4, dash: [5, 4] }
      ],
      hlines: [
        { y: 20 / Math.SQRT2, color: C.cyan, dash: [6, 4], label: 'α 20µVpk' },
        { y: 5 / Math.SQRT2, color: C.coral, dash: [3, 3], label: 'θ/β 5µVpk' }
      ]
    });

    // ② CMRR
    global.Charts.draw($('#afe-chart-cmrr'), {
      xLog: true, yLog: true, xLabel: '电极不平衡 ΔZ (Ω)', yLabel: '50Hz 差模伪迹 (µV)',
      series: [
        { x: m.dZarr, y: m.vArt0, color: C.coral, label: '无 DRL', width: 2 },
        { x: m.dZarr, y: m.vTot1, color: C.teal, label: '当前 DRL ' + m.p.drlDb + 'dB', width: 2 }
      ],
      hlines: [
        { y: m.vIntr, color: C.gray, dash: [2, 3], label: '本征残留 ' + U.fmt(m.vIntr, 1) + 'µV' },
        { y: 20, color: C.cyan, dash: [6, 4], label: 'α 20µVpk（可测门槛）' }
      ]
    });

    // ③ 时域恢复（截取前 0.6s）
    // 原始含 ±500µV 工频，与 20µV 的 α 相差 25 倍：原始曲线按 1/25 缩放后叠加，
    // 使三者在同尺度可比（图例注明"已缩放"），这点正是"必须数字陷波"的直观证据。
    const cut = Math.min(m.tt.length, 150);
    global.Charts.draw($('#afe-chart-time'), {
      xLabel: '时间 (s)', yLabel: '幅值 (µV)', yMin: -35, yMax: 35,
      series: [
        { x: m.tt.slice(0, cut), y: m.raw.slice(0, cut).map(v => v / 25), color: C.gray, label: '原始 (α+50Hz+噪声, 幅度÷25)', width: 1 },
        { x: m.tt.slice(0, cut), y: m.rec.slice(0, cut), color: C.coral, label: '带通+陷波恢复', width: 2 },
        { x: m.tt.slice(0, cut), y: m.alpha.slice(0, cut), color: C.teal, label: '理想 α (20µV)', width: 1.4, dash: [4, 3] }
      ],
      hlines: [{ y: 0, color: '#e2dbef', dash: [], label: '' }]
    });

    // ④ 动态范围（横轴对数，用水平条表示，索引当 y）
    const ys = m.drItems.map((_, i) => i);
    global.Charts.draw($('#afe-chart-dr'), {
      xLog: true, xLabel: '幅值 (µV, 对数刻度)', yLabel: '',
      yMin: -0.7, yMax: m.drItems.length - 0.3,
      yTicks: ys,
      legend: false,
      series: m.drItems.map((it, i) => ({
        x: [0.01, it.val], y: [i, i],
        color: i === 3 || i === 4 ? C.amber : (i === 1 ? C.purple : C.teal), width: 7
      })),
      texts: m.drItems.map((it, i) => ({ x: it.val * 1.15, y: i + 0.28, text: it.label, color: C.textStrong || '#5c5570' }))
    });

    // 结论
    $('#afe-callout').innerHTML =
      `结论：10kΩ 电极下总输入参考噪声 <b>${U.fmt(m.vnTot10k, 3)} µVrms</b>，` +
      `α 波 SNR ≈ <b>${U.fmt(m.snrAlpha, 1)} dB</b> — <span class="k">µV 级脑波可测</span>。` +
      `但 50Hz 工频经 ΔZ=${U.fmt(m.p.dZ / 1000, 1)}kΩ 不平衡，无 DRL 时产生 <b>${U.fmt(m.art0, 0)} µV</b> 差模伪迹；` +
      `加 ${m.p.drlDb}dB DRL 后压到 <b>${U.fmt(m.artDrl, 1)} µV</b>，叠加芯片本征残留后为 <b>${U.fmt(m.artWithIntr, 1)} µV</b>` +
      `（仍高于 α，<b>必须数字陷波</b>）。这解释了为什么前端要低噪 PGA + 24bit + BIAS 驱动三件套。`;
  }
  redraw.afe = renderAfe;

  $('#afe-controls').addEventListener('input', renderAfe);
  $('[data-reset="afe"]').onclick = () => {
    Object.keys(afeDefaults).forEach(k => { $('#afe-' + k).value = afeDefaults[k]; });
    renderAfe();
  };

  /* ============================================================
   * TAB 2 — HR/HRV 链路
   * ============================================================ */
  const hrvDefaults = { fs: 50, noise: 30, rsa: 40, bits: 24 };
  function hrvParams() {
    return { fs: +$('#hrv-fs').value, noise: +$('#hrv-noise').value / 1000, rsaMs: +$('#hrv-rsa').value, bits: +$('#hrv-bits').value };
  }
  function hrvLabels() {
    $('#hrv-fs-val').textContent = $('#hrv-fs').value + ' Hz';
    $('#hrv-noise-val').textContent = (+$('#hrv-noise').value / 1000).toFixed(3);
    $('#hrv-rsa-val').textContent = $('#hrv-rsa').value + ' ms';
    $('#hrv-bits-val').textContent = $('#hrv-bits').value + ' bit';
  }

  function renderHrv() {
    hrvLabels();
    const m = global.SimHRV.simulate(hrvParams());
    const err = m.demoErr, ok = err < 3;
    setMetrics($('#hrv-metrics'),
      metric('真值 RMSSD', U.fmt(m.trueRmssd, 1), 'ms', '搏动序列真值', 'hl') +
      metric('基准 RMSSD（细网格）', U.fmt(m.ref, 1), 'ms', '1kHz 估计') +
      metric('当前 fs 下 RMSSD', U.fmt(m.demoRmssd, 1), 'ms', $('#hrv-fs').value + ' Hz 重估') +
      metric('相对误差', U.fmt(err, 1), '%', ok ? '满足趋势判断' : '误差偏大', ok ? 'good' : 'warn') +
      metric('50Hz (MKS-142)', U.fmt(m.errors[50], 1), '%', '板载健康模块', 'amber') +
      metric('250Hz (ADS1299)', U.fmt(m.errors[250], 1), '%', '若并入 EEG 同采', 'good')
    );

    // ① PPG 波形 + 峰
    const d = m.demo;
    const sx = m.win.map(i => m.ts[i]);
    const sy = m.win.map(i => d.y[i]);
    const peaks = m.win.filter(i => d.pk.indexOf(i) >= 0).map(i => m.ts[i]);
    const peakY = m.win.filter(i => d.pk.indexOf(i) >= 0).map(i => d.y[i]);
    global.Charts.draw($('#hrv-chart-ppg'), {
      xLabel: '时间 (s)', yLabel: '幅值 (归一化)', xMin: 10, xMax: 16,
      series: [
        { x: sx, y: sy, color: C.purple, label: '带通后 PPG', width: 1.6 },
        { x: peaks, y: peakY, color: C.coral, label: '检测到的搏动峰', width: 0, marker: 'triangle', markerSize: 5 }
      ]
    });

    // ② 误差 vs 采样率
    global.Charts.draw($('#hrv-chart-error'), {
      xLog: true, xLabel: '采样率 (Hz)', yLabel: 'RMSSD 相对误差 (%)',
      series: [{ x: m.RATES, y: m.RATES.map(f => m.errors[f]), color: C.purple, label: '采样率误差', width: 2, marker: 'circle', markerSize: 3 }],
      vlines: [
        { x: 50, color: C.coral, label: 'MKS-142 50Hz' },
        { x: 250, color: C.teal, label: 'ADS1299 250SPS', align: 'right' }
      ]
    });

    // ③ RR 序列
    const rrX = m.rrTrue.map((_, i) => i);
    global.Charts.draw($('#hrv-chart-rr'), {
      xLabel: '搏动序号', yLabel: 'RR 间期 (ms)',
      series: [{ x: rrX, y: m.rrTrue, color: C.teal, label: 'RR 间期（含 RSA 0.1Hz）', width: 1.4 }]
    });

    $('#hrv-callout').innerHTML =
      `结论：同一段脉搏，<b>50Hz</b> 采样下 RMSSD 相对误差 ≈ <b>${U.fmt(m.errors[50], 1)}%</b>，` +
      `<b>250Hz</b> 降到 <b>${U.fmt(m.errors[250], 1)}%</b>，<b>1000Hz</b> 约 <b>${U.fmt(m.errors[1000], 1)}%</b>。` +
      `板载 MKS-142 只有 50Hz 且是黑盒、无法与 EEG 同步；<span class="k">干净波形下 50Hz 勉强够趋势</span>，` +
      `但运动伪迹下会急剧劣化 — 这正是"把脉搏/心电接入 ADS1299 同采"的硬件理由。当前噪声系数 ${(+$('#hrv-noise').value / 1000).toFixed(3)}。`;
  }
  redraw.hrv = renderHrv;

  $('#hrv-controls').addEventListener('input', renderHrv);
  $('#hrv-controls').addEventListener('change', renderHrv);
  $('[data-reset="hrv"]').onclick = () => {
    $('#hrv-fs').value = hrvDefaults.fs; $('#hrv-noise').value = hrvDefaults.noise;
    $('#hrv-rsa').value = hrvDefaults.rsa; $('#hrv-bits').value = hrvDefaults.bits;
    renderHrv();
  };

  /* ============================================================
   * TAB 3 — 闭环调节（含播放动画）
   * ============================================================ */
  let loopModel = null, playT = 0, playing = false, rafId = null, lastTs = 0;
  const loopDefaults = { start: 60, tau: 130, arousal: 85, speed: 30 };
  function loopParams() {
    return { tStart: +$('#loop-start').value, tau: +$('#loop-tau').value, a0: +$('#loop-arousal').value / 100, T: 360, speed: +$('#loop-speed').value };
  }
  function loopLabels() {
    $('#loop-start-val').textContent = ($('#loop-start').value / 60).toFixed(1) + ' min';
    $('#loop-tau-val').textContent = $('#loop-tau').value + ' s';
    $('#loop-arousal-val').textContent = (+$('#loop-arousal').value / 100).toFixed(2);
    $('#loop-play-val').textContent = $('#loop-speed').value + '×';
  }

  function drawLoopCharts(tNow) {
    if (!loopModel) return;
    const M = loopModel;
    const vl = [{ x: M.p.tStart, color: C.coral, label: '开始呼吸引导 (6次/分)' }];
    if (tNow > 0) vl.push({ x: tNow, color: C.gray, dash: [2, 3], label: '' });
    const common = { xLabel: '时间 (min)', xMin: 0, xMax: 360, vlines: vl };

    global.Charts.draw($('#loop-chart-hr'), Object.assign({}, common, {
      yLabel: '心率 (bpm)',
      series: [
        { x: M.tPlot, y: M.hrInst, color: C.blue, label: '逐拍心率', width: 0.7 },
        { x: M.tPlot, y: M.hrS, color: C.blue, label: '平滑心率', width: 1.8 }
      ]
    }));
    global.Charts.draw($('#loop-chart-rmssd'), Object.assign({}, common, {
      yLabel: 'RMSSD (ms)',
      series: [{ x: M.tPlot, y: M.rmS, color: C.teal, label: 'HRV (RMSSD)', width: 1.8 }]
    }));
    global.Charts.draw($('#loop-chart-arousal'), Object.assign({}, common, {
      yLabel: '唤醒度', yMin: 0, yMax: 1.05,
      series: [{ x: M.tt, y: M.arousal, color: C.coral, label: '唤醒度 (1−P)', width: 1.8 }]
    }));
  }

  function renderLoop(rebuild) {
    loopLabels();
    if (rebuild !== false) {
      loopModel = global.SimLoop.simulate(loopParams());
      const mt = loopModel.metrics;
      setMetrics($('#loop-metrics'),
        metric('心率', U.fmt(mt.hrStart, 0) + ' → ' + U.fmt(mt.hrEnd, 0), 'bpm', '引导前 → 引导后', 'blue') +
        metric('RMSSD', U.fmt(mt.rmStart, 1) + ' → ' + U.fmt(mt.rmEnd, 1), 'ms', '副交感激活', 'good') +
        metric('唤醒度', U.fmt(mt.arStart, 2) + ' → ' + U.fmt(mt.arEnd, 2), '', '越低越平静', 'hl') +
        metric('RMSSD 变化', (mt.rmEnd >= mt.rmStart ? '+' : '') + U.fmt(mt.rmEnd - mt.rmStart, 1), 'ms', 'HRV 提升量', 'good')
      );
      $('#loop-callout').innerHTML =
        `结论：以呼吸引导（<b>6 次/分</b>，接近 0.1Hz 谐振频率）为反馈，副交感张力 P(t) 以 τ=${$('#loop-tau').value}s 上升，` +
        `心率 <b>${U.fmt(mt.hrStart, 0)} → ${U.fmt(mt.hrEnd, 0)} bpm</b>、RMSSD <b>${U.fmt(mt.rmStart, 1)} → ${U.fmt(mt.rmEnd, 1)} ms</b>、` +
        `唤醒度 <b>${U.fmt(mt.arStart, 2)} → ${U.fmt(mt.arEnd, 2)}</b>。` +
        `这就是课题的"<span class="k">测量 → 反馈 → 调节</span>"闭环骨架；把这里的代理量换成真实 EEG(α不对称)+HRV 双特征即可落地。`;
    }
    drawLoopCharts(playT);
  }
  redraw.loop = () => renderLoop(false);

  function tick(ts) {
    if (!playing) return;
    if (!lastTs) lastTs = ts;
    const dt = (ts - lastTs) / 1000;
    lastTs = ts;
    playT += dt * (+$('#loop-speed').value);
    if (playT > 360) { playT = 0; stopPlay(); }
    drawLoopCharts(playT);
    rafId = requestAnimationFrame(tick);
  }
  function startPlay() {
    playing = true; lastTs = 0;
    $('#loop-play').textContent = '❚❚ 暂停';
    $('#loop-play').classList.add('playing');
    rafId = requestAnimationFrame(tick);
  }
  function stopPlay() {
    playing = false;
    $('#loop-play').textContent = '▶ 播放';
    $('#loop-play').classList.remove('playing');
    if (rafId) cancelAnimationFrame(rafId);
  }
  $('#loop-play').onclick = () => playing ? stopPlay() : startPlay();
  $('#loop-controls').addEventListener('input', () => { stopPlay(); playT = 0; renderLoop(true); });
  $('#loop-controls').addEventListener('change', () => { stopPlay(); playT = 0; renderLoop(true); });
  $('[data-reset="loop"]').onclick = () => {
    $('#loop-start').value = loopDefaults.start; $('#loop-tau').value = loopDefaults.tau;
    $('#loop-arousal').value = loopDefaults.arousal; $('#loop-speed').value = loopDefaults.speed;
    stopPlay(); playT = 0; renderLoop(true);
  };

  /* ---------- 与 Neura 前端联动（postMessage） ----------
   * 父页面通过 {type:'neura-state', arousal, source:'neura'} 推来基线唤醒度；
   * 本页通过 {type:'sim-result', hr, rmssd, arousal, source:'sim'} 回传仿真结果。
   */
  const inIframe = window.parent !== window;
  let linked = false;
  if (inIframe) {
    // 弹层里已有自己的标题栏，隐藏实验台自带的头部，避免两层标题叠在一起
    document.body.classList.add('embedded');
    $('#bridge-status').textContent = '已嵌入 Neura 前端 · 等待测试结果（完成一次测试后自动同步基线唤醒度）';
    window.addEventListener('message', (e) => {
      const d = e.data;
      if (!d || d.type !== 'neura-state' || d.source !== 'neura') return;
      linked = true;
      // 不自动跳页：打开就停在第 1 页，基线在后台同步，用户自己点第 3 页查看
      if (d.score != null) {
        if (typeof d.arousal === 'number') {
          const v = Math.round(Math.max(40, Math.min(95, d.arousal * 100)));
          $('#loop-arousal').value = v;
          stopPlay(); playT = 0; renderLoop(true);
        }
        $('#bridge-status').innerHTML = '已连接 Neura · 初测唤醒指标 <b>' + d.score + '/100</b>，已同步为<b>第 3 页「闭环调节」</b>的基线唤醒度，点上方标签可查看。';
      } else {
        $('#bridge-status').innerHTML = '已连接 Neura · 还没有测试结果。先回 Neura 做一次测试，基线会自动同步；也可以直接在第 3 页手动设定。';
      }
      $('#bridge-panel').classList.add('linked');
      $('#bridge-send').disabled = false;
    });
    $('#bridge-send').onclick = () => {
      if (!loopModel) renderLoop(true);
      const mt = loopModel.metrics;
      window.parent.postMessage({
        type: 'sim-result', source: 'sim',
        hr: mt.hrEnd, rmssd: mt.rmEnd, arousal: mt.arEnd,
        hrStart: mt.hrStart, rmStart: mt.rmStart,
        note: '闭环仿真结果，来自硬件仿真实验台'
      }, '*');
      $('#bridge-status').innerHTML = '✅ 已回传：HR <b>' + U.fmt(mt.hrEnd, 0) + ' bpm</b> · ' +
        'RMSSD <b>' + U.fmt(mt.rmEnd, 1) + ' ms</b>。回到 Neura 用模拟模式复测即可看到心率与 HRV 曲线。';
    };
  } else {
    $('#bridge-status').textContent = '独立运行模式 · 直接打开 sim/index.html 时可正常仿真，但无法回传数据';
    $('#bridge-send').style.display = 'none';
  }

  /* ---------- 初始化 ---------- */
  renderAfe();
  renderHrv();
  renderLoop(true);

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if ($('#panel-afe').classList.contains('active')) renderAfe();
      else if ($('#panel-hrv').classList.contains('active')) renderHrv();
      else renderLoop(false);
    }, 120);
  });

})(window);
