/* ============================================================
 * bridge.js — 把 Neura 前端与硬件仿真实验台连起来（胶水层，不侵入原 app.js）
 *
 * 三件事：
 *  1) 侧边栏加"硬件仿真"入口 → 打开 iframe 加载 sim/index.html；
 *  2) Neura → 实验台：把当前唤醒指标（first/second.score）作为闭环基线唤醒度推过去；
 *  3) 实验台 → Neura：接收仿真出的 HR/RMSSD，钩住 sample() 让模拟模式也带生理数据。
 *
 *  注意：原 app.js 用 let 声明 first/second（不在 window 上），
 *  所以这里钩住 calculate() 捕获结果分数，避免改动原文件。
 * ============================================================ */
(function () {
  'use strict';

  /* ---------- 状态 ---------- */
  var lastScore = null;      // 最近一次测试的唤醒指标（0-100）
  var simFeed = null;        // 实验台回传的生理数据 {hr, rmssd, arousal, ...}
  var frameReady = false;
  var modal = null, frame = null;

  /* ---------- 1. 侧边栏注入入口 ---------- */
  function injectNav() {
    var nav = document.querySelector('aside nav');
    if (!nav || document.getElementById('nav-sim')) return;
    var btn = document.createElement('button');
    btn.id = 'nav-sim';
    btn.innerHTML = '⚙ <span>硬件仿真</span>';
    btn.title = '打开硬件仿真实验台';
    btn.setAttribute('data-page', '__sim__');
    nav.appendChild(btn);
    btn.addEventListener('click', openSim);
  }

  /* ---------- 2. Modal + iframe ---------- */
  function ensureModal() {
    if (modal) return;
    modal = document.createElement('div');
    modal.id = 'sim-modal';
    modal.className = 'sim-modal';
    modal.innerHTML =
      '<div class="sim-modal-box">' +
        '<div class="sim-modal-head">' +
          '<b>⚙ 硬件仿真实验台</b>' +
          '<span class="sim-modal-tip">EEG 前端 · HR/HRV · 闭环调节　|　参数可调 · 可回传 Neura</span>' +
          '<button id="sim-close" title="关闭">✕</button>' +
        '</div>' +
        '<iframe id="sim-frame" src="sim/index.html" title="硬件仿真实验台"></iframe>' +
      '</div>';
    document.body.appendChild(modal);

    document.getElementById('sim-close').addEventListener('click', closeSim);
    modal.addEventListener('click', function (e) { if (e.target === modal) closeSim(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSim(); });

    frame = document.getElementById('sim-frame');
    frame.addEventListener('load', function () {
      frameReady = true;
      pushStateToSim();
    });
  }

  function openSim() {
    ensureModal();
    modal.classList.add('open');
    document.body.classList.add('sim-open');
    if (frameReady) pushStateToSim();
    // iframe 在隐藏状态下加载，画布尺寸可能算不准：显示后主动触发一次 resize 重绘
    setTimeout(function () {
      try { frame.contentWindow.dispatchEvent(new Event('resize')); } catch (err) {}
    }, 180);
  }
  function closeSim() {
    if (modal) modal.classList.remove('open');
    document.body.classList.remove('sim-open');
  }

  /* ---------- 3. Neura → 实验台：推当前唤醒度作为基线 ---------- */
  function pushStateToSim() {
    if (!frame || !frame.contentWindow) return;
    var arousal = lastScore == null ? 0.85 : Math.max(0.4, Math.min(0.95, lastScore / 100));
    frame.contentWindow.postMessage({
      type: 'neura-state',
      arousal: arousal,
      score: lastScore,
      source: 'neura'
    }, '*');
  }

  /* ---------- 4. 实验台 → Neura：接收仿真结果 ---------- */
  window.addEventListener('message', function (e) {
    var d = e.data;
    if (!d || d.type !== 'sim-result' || d.source !== 'sim') return;
    simFeed = d;
    showToast('已接入仿真数据：HR ' + Math.round(d.hr) + ' bpm · RMSSD ' + Math.round(d.rmssd) + ' ms');
    // 若当前在测试页，立即把已采集样本补上生理字段并重绘
    try { if (typeof window.drawHRV === 'function') window.drawHRV(); } catch (err) {}
  });

  function showToast(msg) {
    var t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.style.display = 'block';
    clearTimeout(showToast._t);
    showToast._t = setTimeout(function () { t.style.display = 'none'; }, 4200);
  }

  /* ---------- 5. 钩住原 app.js 的 calculate()，捕获测试分数 ---------- */
  function hookCalculate() {
    var orig = window.calculate;
    if (typeof orig !== 'function' || orig.__bridgeHooked) return;
    var hooked = function () {
      var r = orig.apply(this, arguments);
      if (r && typeof r.score === 'number') {
        lastScore = r.score;
        pushStateToSim();
      }
      return r;
    };
    hooked.__bridgeHooked = true;
    window.calculate = hooked;
  }

  /* ---------- 6. 钩住原 app.js 的 sample()，注入生理数据 ---------- */
  function hookSample() {
    var orig = window.sample;
    if (typeof orig !== 'function' || orig.__bridgeHooked) return;
    var hooked = function () {
      var s = orig.apply(this, arguments);   // 先跑原逻辑（alpha/beta/theta/quality）
      if (simFeed && typeof simFeed.hr === 'number' && typeof simFeed.rmssd === 'number') {
        // 叠加轻微随机扰动，模拟逐拍起伏（不改动原频带字段）
        s.hr = Math.round(simFeed.hr + (Math.random() - 0.5) * 5);
        s.rmssd = Math.round(simFeed.rmssd + (Math.random() - 0.5) * 4);
        s.__sim = true;
      }
      return s;
    };
    hooked.__bridgeHooked = true;
    window.sample = hooked;
  }

  /* ---------- 初始化 ---------- */
  function init() {
    injectNav();
    hookCalculate();
    hookSample();
    // 暴露一个手动推数据的接口，便于调试/演示
    window.NeuraBridge = {
      getScore: function () { return lastScore; },
      getFeed: function () { return simFeed; },
      push: pushStateToSim,
      open: openSim
    };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
