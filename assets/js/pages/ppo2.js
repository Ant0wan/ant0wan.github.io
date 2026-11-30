(function() {
  const canvas = document.getElementById('chart');
  const ctx = canvas.getContext('2d');
  let C = themeColors();

  // ---------- CONSTANTS ----------
  const FO2_AIR = 0.21;
  const FO2_NX32 = 0.32;
  const SURFACE_PRESSURE_BAR = 1.0;
  const M_PER_ATM = 10;

  const DEPTH_MIN = 0;
  const DEPTH_MAX = 70;
  const PPO2_MIN = 0;
  const PPO2_MAX = 2.0;
  const PPO2_LIMIT_12 = 1.2;
  const PPO2_LIMIT_14 = 1.4;
  const PPO2_LIMIT_16 = 1.6;

  // ---------- VARIABLE GAS STATE ----------
  let FO2_CUSTOM = 0.40;

  // ---------- LAYOUT ----------
  let W = 0, H = 0;
  const M = { top: 20, right: 44, bottom: 50, left: 66 };
  let plotW = 0, plotH = 0;

  // ---------- SCALES ----------
  function xScale(depth) {
    return M.left + (depth - DEPTH_MIN) / (DEPTH_MAX - DEPTH_MIN) * plotW;
  }
  function yScale(ppo2) {
    return M.top + (PPO2_MAX - ppo2) / (PPO2_MAX - PPO2_MIN) * plotH;
  }

  // ---------- MODEL ----------
  function pressureAtDepth(depth) {
    return SURFACE_PRESSURE_BAR + depth / M_PER_ATM;
  }
  function ppo2Air(depth)    { return pressureAtDepth(depth) * FO2_AIR; }
  function ppo2Nx32(depth)   { return pressureAtDepth(depth) * FO2_NX32; }
  function ppo2Custom(depth) { return pressureAtDepth(depth) * FO2_CUSTOM; }

  function depthAtPpo2(ppo2, fo2) {
    if (fo2 <= 0) return Infinity;
    return (ppo2 / fo2 - SURFACE_PRESSURE_BAR) * M_PER_ATM;
  }

  // ---------- RESIZE ----------
  function resize() {
    const rect = canvas.getBoundingClientRect();
    W = rect.width;
    H = rect.height;
    if (W <= 0 || H <= 0) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    M.left = W < 600 ? 54 : 66;
    M.bottom = H < 400 ? 42 : 50;
    M.top = 20;
    M.right = 44;

    plotW = W - M.left - M.right;
    plotH = H - M.top - M.bottom;

    draw();
  }

  // ---------- DRAW CURVE HELPER ----------
  function drawCurve(fn, color, glow) {
    const steps = 400;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const d = DEPTH_MIN + (i / steps) * (DEPTH_MAX - DEPTH_MIN);
      const p = fn(d);
      const px = xScale(d);
      const py = yScale(p);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4;
    if (glow) {
      ctx.shadowColor = glow;
      ctx.shadowBlur = 12;
    }
    ctx.stroke();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
  }

  // ---------- DRAW LIMIT LINE ----------
  function drawLimitLine(ppo2Limit) {
    if (ppo2Limit > PPO2_MAX) return;
    const y = yScale(ppo2Limit);
    ctx.strokeStyle = C.red;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(M.left, y);
    ctx.lineTo(M.left + plotW, y);
    ctx.stroke();
  }

  // ---------- DRAW ----------
  function draw() {
    if (W <= 0 || H <= 0) return;

    C = themeColors();
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, W, H);

    const steps = 400;

    // ============================================================
    // CLIP everything belonging to the plot area so curves and
    // fills are cleanly cut at the top (2.0 bar) and at the borders.
    // ============================================================
    ctx.save();
    ctx.beginPath();
    ctx.rect(M.left, M.top, plotW, plotH);
    ctx.clip();

    // ---- filled area under Air curve only ----
    ctx.beginPath();
    ctx.moveTo(xScale(DEPTH_MIN), yScale(PPO2_MIN));
    for (let i = 0; i <= steps; i++) {
      const d = DEPTH_MIN + (i / steps) * (DEPTH_MAX - DEPTH_MIN);
      ctx.lineTo(xScale(d), yScale(ppo2Air(d)));
    }
    ctx.lineTo(xScale(DEPTH_MAX), yScale(PPO2_MIN));
    ctx.closePath();
    ctx.fillStyle = withAlpha(C.blue, 0.08);
    ctx.fill();

    // ---- horizontal grid lines ----
    for (let p = 0; p <= PPO2_MAX + 0.001; p += 0.2) {
      const y = yScale(p);
      const isLimit = Math.abs(p - PPO2_LIMIT_12) < 0.001
                   || Math.abs(p - PPO2_LIMIT_14) < 0.001
                   || Math.abs(p - PPO2_LIMIT_16) < 0.001;
      const isMajor = Math.abs(p - Math.round(p)) < 0.001;

      ctx.strokeStyle = isLimit
        ? withAlpha(C.red, 0.6)
        : isMajor
          ? C.gridStrong
          : C.grid;
      ctx.lineWidth = isLimit ? 1.5 : 1;
      ctx.beginPath();
      ctx.moveTo(M.left, y);
      ctx.lineTo(M.left + plotW, y);
      ctx.stroke();
    }

    // ---- limit lines ----
    drawLimitLine(PPO2_LIMIT_12);
    drawLimitLine(PPO2_LIMIT_14);
    drawLimitLine(PPO2_LIMIT_16);

    // ---- vertical grid lines ----
    for (let d = DEPTH_MIN; d <= DEPTH_MAX; d += 10) {
      const x = xScale(d);
      ctx.strokeStyle = (d === 0) ? C.gridStrong : C.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, M.top);
      ctx.lineTo(x, M.top + plotH);
      ctx.stroke();
    }

    // ---- curves (naturally clipped at plot border) ----
    drawCurve(ppo2Custom, C.green);
    drawCurve(ppo2Air,    C.blue, 'rgba(56, 189, 248, 0.4)');
    drawCurve(ppo2Nx32,   C.amber, 'rgba(251, 191, 36, 0.4)');

    // ---- crossing dots (clipped) ----
    const gases = [
      { fo2: FO2_AIR,    color: C.blue },
      { fo2: FO2_NX32,   color: C.amber },
      { fo2: FO2_CUSTOM, color: C.green },
    ];
    const limits = [PPO2_LIMIT_16, PPO2_LIMIT_14, PPO2_LIMIT_12];

    limits.forEach((limit) => {
      gases.forEach(c => {
        const dLimit = depthAtPpo2(limit, c.fo2);
        if (!isFinite(dLimit) || dLimit < DEPTH_MIN || dLimit > DEPTH_MAX) return;
        const px = xScale(dLimit);
        const py = yScale(limit);

        ctx.beginPath();
        ctx.arc(px, py, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = C.red;
        ctx.fill();
        ctx.strokeStyle = C.bg;
        ctx.lineWidth = 2;
        ctx.stroke();
      });
    });

    ctx.restore(); // end plot-area clipping

    // ============================================================
    // Axis labels and annotations (drawn OUTSIDE the clip)
    // ============================================================

    // Y tick labels
    for (let p = 0; p <= PPO2_MAX + 0.001; p += 0.2) {
      const isLimit = Math.abs(p - PPO2_LIMIT_12) < 0.001
                   || Math.abs(p - PPO2_LIMIT_14) < 0.001
                   || Math.abs(p - PPO2_LIMIT_16) < 0.001;
      const isMajor = Math.abs(p - Math.round(p)) < 0.001;
      const isHalf  = Math.abs(p - (Math.floor(p) + 0.5)) < 0.001;
      if (!(isMajor || isHalf || isLimit)) continue;

      const y = yScale(p);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isLimit ? C.red : C.ink;
      ctx.font = (isLimit ? '600 ' : '') + '13px "Latin Modern Roman", "Computer Modern", "Times New Roman", serif';
      ctx.fillText(p.toFixed(1), M.left - 10, y);
    }

    // X tick labels
    for (let d = DEPTH_MIN; d <= DEPTH_MAX; d += 10) {
      const x = xScale(d);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = C.ink;
      ctx.font = '13px "Latin Modern Roman", "Computer Modern", "Times New Roman", serif';
      ctx.fillText(d + ' m', x, M.top + plotH + 12);
    }

    // Limit annotations inside plot
    [PPO2_LIMIT_12, PPO2_LIMIT_14, PPO2_LIMIT_16].forEach(limit => {
      const y = yScale(limit);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.font = '12px "Latin Modern Roman", "Computer Modern", "Times New Roman", serif';
      ctx.fillStyle = C.red;
      ctx.fillText(`PpO₂ limit = ${limit.toFixed(1)} bar`, M.left + 8, y - 4);
    });

    // Axis titles
    ctx.save();
    ctx.translate(16, M.top + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = C.ink;
    ctx.font = '600 14px "Latin Modern Roman", "Computer Modern", "Times New Roman", serif';
    ctx.fillText('Oxygen Partial Pressure  PpO₂ (bar)', 0, 0);
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = C.ink;
    ctx.font = '600 14px "Latin Modern Roman", "Computer Modern", "Times New Roman", serif';
    ctx.fillText('Depth  z (m)', M.left + plotW / 2, M.top + plotH + 28);

    // End-of-curve labels
    const endX = xScale(DEPTH_MAX) - 6;
    function endLabel(text, p, color) {
      if (p > PPO2_MAX) return;
      ctx.font = '600 13px "Latin Modern Roman", "Computer Modern", "Times New Roman", serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = color;
      ctx.fillText(text, endX, yScale(p) - 6);
    }
    endLabel('Air',    ppo2Air(DEPTH_MAX),    C.blue);
    endLabel('Nitrox 32', ppo2Nx32(DEPTH_MAX), C.amber);
    endLabel(`FO₂ = ${(FO2_CUSTOM*100).toFixed(0)}%`, ppo2Custom(DEPTH_MAX), C.green);

    // Crossing labels (MOD annotations)
    limits.forEach((limit) => {
      if (limit > PPO2_MAX) return;
      gases.forEach(c => {
        const dLimit = depthAtPpo2(limit, c.fo2);
        if (!isFinite(dLimit) || dLimit < DEPTH_MIN || dLimit > DEPTH_MAX) return;

        const px = xScale(dLimit);
        const py = yScale(limit);
        const label = `MOD = ${dLimit.toFixed(1)} m`;
        ctx.font = '600 12px "Latin Modern Roman", "Computer Modern", "Times New Roman", serif';
        ctx.textBaseline = 'bottom';
        const textWidth = ctx.measureText(label).width;

        let tx = px - textWidth / 2;
        let ty = py - 10;
        if (tx < M.left + 2) tx = M.left + 2;
        if (tx + textWidth > M.left + plotW - 2) tx = M.left + plotW - textWidth - 2;
        if (ty < M.top + 2) ty = M.top + 13;

        ctx.textAlign = 'left';
        ctx.fillStyle = withAlpha(C.bg, 0.9);
        ctx.fillRect(tx - 3, ty - 11, textWidth + 6, 15);
        ctx.fillStyle = c.color;
        ctx.fillText(label, tx, ty + 1);
      });
    });

    // Top-left annotation
    ctx.font = '12px "Latin Modern Roman", "Computer Modern", "Times New Roman", serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = C.muted;
    ctx.fillText(`PpO₂(z) = (z / 10 + 1) × FO₂`, M.left + 8, M.top + 14);
  }

  // ---------- NUMBER INPUT CONTROL ----------
  const input = document.getElementById('fo2');
  function applyCustomFo2() {
    let v = parseFloat(input.value);
    if (isNaN(v)) v = 0;
    v = Math.max(0, Math.min(100, v));
    FO2_CUSTOM = v / 100;
    if (String(v) !== input.value && document.activeElement !== input) {
      input.value = v;
    }
    draw();
  }
  input.addEventListener('input', applyCustomFo2);
  input.addEventListener('change', () => {
    let v = parseFloat(input.value);
    if (isNaN(v)) v = 0;
    v = Math.max(0, Math.min(100, Math.round(v)));
    input.value = v;
    FO2_CUSTOM = v / 100;
    draw();
  });

  // ---------- INIT ----------
  window.addEventListener('resize', resize);
  window.addEventListener('themechange', () => draw());
  resize();
  window.addEventListener('load', resize);
})();
