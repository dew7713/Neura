/* ============================================================
 * charts.js — 轻量 Canvas 2D 绘图库
 * 支持 线性/对数 轴、网格、多曲线、竖线标记、散点、图例。
 * 自动适配高分屏 (devicePixelRatio) 与容器尺寸。
 * ============================================================ */
(function (global) {
  'use strict';
  const U = global.NU;

  const FONT = '"Segoe UI","Microsoft YaHei",sans-serif';
  const COLORS = {
    grid: '#efeaf6', gridStrong: '#e2dbef', axis: '#9a93aa',
    text: '#8f89a3', textStrong: '#5c5570',
    purple: '#7b52c9', teal: '#12886f', coral: '#c9523b',
    amber: '#a97015', blue: '#2f6db5', gray: '#b4aec4', cyan: '#0e8a9c'
  };

  function setup(canvas) {
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(10, rect.width), h = Math.max(10, rect.height);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }

  function niceTicks(lo, hi, count) {
    if (!(hi > lo)) return [lo];
    const raw = (hi - lo) / (count || 5);
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const norm = raw / mag;
    const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * mag;
    const ticks = [];
    for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-6; v += step) ticks.push(v);
    return ticks;
  }

  function logTicks(lo, hi) {
    const out = [];
    for (let e = Math.floor(Math.log10(lo)); e <= Math.ceil(Math.log10(hi)); e++) {
      const v = Math.pow(10, e);
      if (v >= lo * 0.5 && v <= hi * 1.5) out.push(v);
    }
    return out;
  }

  function fmtTick(v, log) {
    if (log) {
      if (v >= 1e6) return '10⁶'; if (v >= 1e3) return '10³';
      if (v >= 1) return '10⁰'; if (v >= 1e-3) return '10⁻³';
      if (v >= 1e-6) return '10⁻⁶';
      return v.toExponential(0).replace('e', 'e');
    }
    const a = Math.abs(v);
    if (a >= 100) return v.toFixed(0);
    if (a >= 10) return v.toFixed(0);
    if (a >= 1) return v.toFixed(1);
    return v.toFixed(2);
  }

  /* cfg:
   * { xLabel, yLabel, xLog, yLog, yMin, yMax, legend:true,
   *   series:[{x:[],y:[],color,width,dash,label,marker,markerSize,fill}],
   *   vlines:[{x,label,color,dash}], hlines:[{y,label,color,dash}],
   *   texts:[{x,y,text,color,align}], yTicks, xTicks, pad }
   */
  function draw(canvas, cfg) {
    const { ctx, w, h } = setup(canvas);
    const pad = cfg.pad || { l: 62, r: 16, t: 18, b: 42 };
    const L = pad.l, R = w - pad.r, T = pad.t, B = h - pad.b;
    const PW = R - L, PH = B - T;
    const xLog = !!cfg.xLog, yLog = !!cfg.yLog;

    // gather data extents
    let xmin = Infinity, xmax = -Infinity, ymin = Infinity, ymax = -Infinity;
    (cfg.series || []).forEach(s => {
      (s.x || []).forEach(v => { if (v != null && isFinite(v)) { if (v < xmin) xmin = v; if (v > xmax) xmax = v; } });
      (s.y || []).forEach(v => { if (v != null && isFinite(v)) { if (v < ymin) ymin = v; if (v > ymax) ymax = v; } });
    });
    if (cfg.xMin != null) xmin = cfg.xMin; if (cfg.xMax != null) xmax = cfg.xMax;
    if (cfg.yMin != null) ymin = cfg.yMin; if (cfg.yMax != null) ymax = cfg.yMax;
    if (!isFinite(xmin)) { xmin = 0; xmax = 1; }
    if (!isFinite(ymin)) { ymin = 0; ymax = 1; }
    if (xLog) { xmin = Math.max(xmin, 1e-12); xmax = Math.max(xmax, xmin * 10); }
    if (yLog) { ymin = Math.max(ymin, 1e-12); ymax = Math.max(ymax, ymin * 1.5); }
    if (xmin === xmax) { xmax = xmin + 1; }
    if (ymin === ymax) { ymax = ymin + 1; }
    // vertical padding for linear y
    if (!yLog && cfg.yMin == null && cfg.yMax == null) {
      const m = (ymax - ymin) * 0.12 || 1; ymin -= m; ymax += m;
    }

    const X = v => xLog
      ? L + (Math.log10(v) - Math.log10(xmin)) / (Math.log10(xmax) - Math.log10(xmin)) * PW
      : L + (v - xmin) / (xmax - xmin) * PW;
    const Y = v => yLog
      ? B - (Math.log10(Math.max(v, 1e-12)) - Math.log10(ymin)) / (Math.log10(ymax) - Math.log10(ymin)) * PH
      : B - (v - ymin) / (ymax - ymin) * PH;

    ctx.font = '11px ' + FONT;
    ctx.textBaseline = 'middle';

    // grid + tick labels
    const xt = cfg.xTicks || (xLog ? logTicks(xmin, xmax) : niceTicks(xmin, xmax, 6));
    ctx.fillStyle = COLORS.text; ctx.textAlign = 'center';
    xt.forEach(v => {
      const px = X(v); if (px < L - 1 || px > R + 1) return;
      ctx.strokeStyle = COLORS.grid; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(px, T); ctx.lineTo(px, B); ctx.stroke();
      ctx.fillText(fmtTick(v, xLog), px, B + 14);
    });
    const yt = cfg.yTicks || (yLog ? logTicks(ymin, ymax) : niceTicks(ymin, ymax, 5));
    ctx.textAlign = 'right';
    yt.forEach(v => {
      const py = Y(v); if (py < T - 1 || py > B + 1) return;
      ctx.strokeStyle = COLORS.grid; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(L, py); ctx.lineTo(R, py); ctx.stroke();
      ctx.fillText(fmtTick(v, yLog), L - 8, py);
    });

    // axes
    ctx.strokeStyle = COLORS.axis; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(L, T); ctx.lineTo(L, B); ctx.lineTo(R, B); ctx.stroke();

    // axis labels
    if (cfg.xLabel) { ctx.fillStyle = COLORS.textStrong; ctx.textAlign = 'center'; ctx.fillText(cfg.xLabel, (L + R) / 2, h - 6); }
    if (cfg.yLabel) {
      ctx.save(); ctx.translate(12, (T + B) / 2); ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = COLORS.textStrong; ctx.textAlign = 'center'; ctx.fillText(cfg.yLabel, 0, 0); ctx.restore();
    }

    // vlines
    (cfg.vlines || []).forEach(vl => {
      if (vl.x < xmin || vl.x > xmax) return;
      const px = X(vl.x);
      ctx.strokeStyle = vl.color || COLORS.coral; ctx.lineWidth = 1.2;
      ctx.setLineDash(vl.dash == null ? [5, 4] : vl.dash);
      ctx.beginPath(); ctx.moveTo(px, T); ctx.lineTo(px, B); ctx.stroke(); ctx.setLineDash([]);
      if (vl.label) {
        ctx.fillStyle = vl.color || COLORS.coral; ctx.textAlign = vl.align || 'left';
        ctx.font = '10px ' + FONT;
        ctx.fillText(vl.label, px + (vl.align === 'right' ? -4 : 4), T + 8);
        ctx.font = '11px ' + FONT;
      }
    });

    // hlines
    (cfg.hlines || []).forEach(hl => {
      if (hl.y < ymin || hl.y > ymax) return;
      const py = Y(hl.y);
      ctx.strokeStyle = hl.color || COLORS.gray; ctx.lineWidth = 1;
      ctx.setLineDash(hl.dash == null ? [4, 4] : hl.dash);
      ctx.beginPath(); ctx.moveTo(L, py); ctx.lineTo(R, py); ctx.stroke(); ctx.setLineDash([]);
      if (hl.label) {
        ctx.fillStyle = hl.color || COLORS.textStrong; ctx.textAlign = 'right'; ctx.font = '10px ' + FONT;
        ctx.fillText(hl.label, R - 3, py - 7); ctx.font = '11px ' + FONT;
      }
    });

    ctx.save();
    ctx.beginPath(); ctx.rect(L, T, PW, PH); ctx.clip();

    // series
    (cfg.series || []).forEach(s => {
      const color = s.color || COLORS.purple;
      if (s.fill) {
        ctx.beginPath(); let started = false;
        for (let i = 0; i < s.x.length; i++) {
          const v = s.y[i]; if (v == null || !isFinite(v)) continue;
          const px = X(s.x[i]), py = Y(v);
          if (!started) { ctx.moveTo(px, B); ctx.lineTo(px, py); started = true; }
          else ctx.lineTo(px, py);
        }
        if (started) { ctx.lineTo(X(s.x[s.x.length - 1]), B); ctx.closePath(); ctx.fillStyle = s.fill; ctx.fill(); }
      }
      if (s.y && s.x) {
        ctx.beginPath(); let started = false;
        for (let i = 0; i < s.x.length; i++) {
          const v = s.y[i]; if (v == null || !isFinite(v)) { started = false; continue; }
          const px = X(s.x[i]), py = Y(v);
          if (!started) { ctx.moveTo(px, py); started = true; } else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = color; ctx.lineWidth = s.width || 1.8;
        ctx.setLineDash(s.dash || []); ctx.stroke(); ctx.setLineDash([]);
      }
      if (s.marker) {
        ctx.fillStyle = color;
        const ms = s.markerSize || 3.2;
        for (let i = 0; i < s.x.length; i++) {
          const v = s.y[i]; if (v == null || !isFinite(v)) continue;
          const px = X(s.x[i]), py = Y(v);
          if (s.marker === 'triangle') {
            ctx.beginPath(); ctx.moveTo(px, py - ms * 1.2); ctx.lineTo(px + ms, py + ms); ctx.lineTo(px - ms, py + ms); ctx.closePath(); ctx.fill();
          } else if (s.marker === 'circle') {
            ctx.beginPath(); ctx.arc(px, py, ms, 0, Math.PI * 2); ctx.fill();
          } else {
            ctx.fillRect(px - ms / 2, py - ms / 2, ms, ms);
          }
        }
      }
    });

    // texts
    (cfg.texts || []).forEach(t => {
      ctx.fillStyle = t.color || COLORS.textStrong; ctx.textAlign = t.align || 'left';
      ctx.font = (t.size || 11) + 'px ' + FONT;
      ctx.fillText(t.text, X(t.x), Y(t.y));
    });

    ctx.restore();

    // legend
    const legend = cfg.legend !== false;
    if (legend) {
      const items = (cfg.series || []).filter(s => s.label);
      if (items.length) {
        ctx.font = '11px ' + FONT; ctx.textAlign = 'left';
        let lx = L + 8, ly = T + 12;
        items.forEach(s => {
          ctx.strokeStyle = s.color; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + 16, ly); ctx.stroke();
          ctx.fillStyle = COLORS.textStrong; ctx.fillText(s.label, lx + 21, ly);
          lx += 21 + ctx.measureText(s.label).width + 16;
          if (lx > R - 80) { lx = L + 8; ly += 16; }
        });
      }
    }
  }

  global.Charts = { draw, COLORS, setup };
})(window);
