(function() {
  const canvas = document.getElementById('chart');
  const ctx = canvas.getContext('2d');
  let C = themeColors();

  const altInput = document.getElementById('alt-val');
  const tempInput = document.getElementById('temp-val');
  const startHpaInput = document.getElementById('start-hpa');

  const p0Display = document.getElementById('p0-display');
  const pressureDisplay = document.getElementById('pressure-display');
  const tempDisplay = document.getElementById('temp-display');

  let W = 0, H = 0;
  let M = { top: 20, right: 20, bottom: 50, left: 60 };
  let plotW = 0, plotH = 0;

  const fracMin = 0, fracMax = 1.0;
  const depthMin = 0, depthMax = 90;

  const MSW_PER_ATM = 10.06;
  const STANDARD_HPA = 1013.25;
  const M_AIR = 0.0289644;
  const G = 9.81;
  const R = 8.314;

  let seaLevelReferenceHpa = STANDARD_HPA;

  // --- ZONE BOUNDARIES (bar) ---
  const HYPOXIC_MAX   = 0.18;
  const NORMOXIC_MAX  = 0.21;
  const HYPEROXIC_MAX = 1.40;
  const CRITICAL_MAX  = 1.60;

  // --- Zone colors ---
  const ZONE_HEX = {};
  function syncZones() {
    ZONE_HEX.hypoxic = C.zHypoxic; ZONE_HEX.normoxic = C.zNormoxic; ZONE_HEX.hyperoxic = C.zHyperoxic;
    ZONE_HEX.critical = C.zCritical; ZONE_HEX.toxic = C.zToxic;
  }

  // --- Flat field alpha per zone (no 3D/bevel effect) ---
  const ZONE_ALPHA = {
    hypoxic:   0.65,
    normoxic:  0.85,
    hyperoxic: 0.65,
    critical:  0.75,
    toxic:     0.85
  };

  // --- Transparency multiplier for the FIELD ONLY ---
  const OPACITY = 0.72;

  function getPressureFromReference(altitude, tempC) {
    const tempK = tempC + 273.15;
    return seaLevelReferenceHpa * Math.exp(-(M_AIR * G * altitude) / (R * tempK));
  }

  function getReferenceFromMeasured(measuredHpa, altitude, tempC) {
    const tempK = tempC + 273.15;
    return measuredHpa / Math.exp(-(M_AIR * G * altitude) / (R * tempK));
  }

  function xScale(f) { return M.left + (f - fracMin) / (fracMax - fracMin) * plotW; }
  function yScale(d) { return M.top + (d - depthMin) / (depthMax - depthMin) * plotH; }
  function invX(px) { return fracMin + (px - M.left) / plotW * (fracMax - fracMin); }
  function invY(py) { return depthMin + (py - M.top) / plotH * (depthMax - depthMin); }

  function pO2(fraction, depth, pressureHpa) {
    const atm = pressureHpa / seaLevelReferenceHpa;
    return fraction * (atm + depth / MSW_PER_ATM);
  }

  function getZone(o2) {
    if (o2 < HYPOXIC_MAX)   return { label: 'Hypoxic',   hex: ZONE_HEX.hypoxic };
    if (o2 < NORMOXIC_MAX)  return { label: 'Normoxic',  hex: ZONE_HEX.normoxic };
    if (o2 < HYPEROXIC_MAX) return { label: 'Hyperoxic', hex: ZONE_HEX.hyperoxic };
    if (o2 <= CRITICAL_MAX) return { label: 'Critical',  hex: ZONE_HEX.critical };
    return { label: 'Toxic', hex: ZONE_HEX.toxic };
  }

  let mouse = { x: -1, y: -1, inPlot: false };

  function resize() {
    const rect = canvas.getBoundingClientRect();
    W = rect.width;
    H = rect.height;

    if (W <= 0 || H <= 0) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    M.left = W < 600 ? 50 : 64;
    M.bottom = H < 400 ? 44 : 54;
    M.top = 20;
    M.right = 20;

    plotW = W - M.left - M.right;
    plotH = H - M.top - M.bottom;

    draw();
  }

  function syncPressureFromReference() {
    let alt = parseFloat(altInput.value);
    let temp = parseFloat(tempInput.value);
    if (isNaN(alt) || alt < 0) alt = 0;
    if (isNaN(temp)) temp = 15;

    let calculatedHpa = getPressureFromReference(alt, temp);
    startHpaInput.value = calculatedHpa.toFixed(2);
    startHpaInput.classList.remove('manual-override');

    updateDisplays();
    draw();
  }

  function updateDisplays() {
    let temp = parseFloat(tempInput.value);
    if (isNaN(temp)) temp = 15;
    let tempK = temp + 273.15;

    let currentHpa = parseFloat(startHpaInput.value);
    if (isNaN(currentHpa)) currentHpa = STANDARD_HPA;

    p0Display.textContent = seaLevelReferenceHpa.toFixed(2) + ' hPa';
    pressureDisplay.textContent = currentHpa.toFixed(2) + ' hPa';
    tempDisplay.textContent = tempK.toFixed(2) + ' K';
  }

  // ---- Fast isopleth field via a single ImageData pass ----
  function drawField(currentHpa) {
    const dpr = window.devicePixelRatio || 1;
    const fieldW = Math.max(1, Math.floor(plotW * dpr));
    const fieldH = Math.max(1, Math.floor(plotH * dpr));

    if (!drawField._buf || drawField._buf.width !== fieldW || drawField._buf.height !== fieldH) {
      drawField._buf = document.createElement('canvas');
      drawField._buf.width = fieldW;
      drawField._buf.height = fieldH;
      drawField._bufCtx = drawField._buf.getContext('2d');
    }
    const bufCtx = drawField._bufCtx;
    const img = bufCtx.createImageData(fieldW, fieldH);
    const data = img.data;

    const atm = currentHpa / seaLevelReferenceHpa;
    const depthRange = depthMax - depthMin;
    const fracRange = fracMax - fracMin;

    const dStep = depthRange / fieldH;
    const fStep = fracRange / fieldW;

    const rowDepth = new Float32Array(fieldH);
    for (let y = 0; y < fieldH; y++) {
      const d = depthMin + (y + 0.5) * dStep;
      rowDepth[y] = atm + d / MSW_PER_ATM;
    }

    const colFrac = new Float32Array(fieldW);
    for (let x = 0; x < fieldW; x++) {
      colFrac[x] = fracMin + (x + 0.5) * fStep;
    }

    const cH = hexToRgb(ZONE_HEX.hypoxic);
    const cN = hexToRgb(ZONE_HEX.normoxic);
    const cX = hexToRgb(ZONE_HEX.hyperoxic);
    const cC = hexToRgb(ZONE_HEX.critical);
    const cT = hexToRgb(ZONE_HEX.toxic);

    const aH = ZONE_ALPHA.hypoxic   * OPACITY;
    const aN = ZONE_ALPHA.normoxic  * OPACITY;
    const aX = ZONE_ALPHA.hyperoxic * OPACITY;
    const aC = ZONE_ALPHA.critical  * OPACITY;
    const aT = ZONE_ALPHA.toxic     * OPACITY;

    let idx = 0;
    for (let y = 0; y < fieldH; y++) {
      const depthFactor = rowDepth[y];
      for (let x = 0; x < fieldW; x++) {
        const o2 = colFrac[x] * depthFactor;

        let r, g, b, a;

        if (o2 < HYPOXIC_MAX) {
          a = aH; r = cH[0]; g = cH[1]; b = cH[2];
        } else if (o2 < NORMOXIC_MAX) {
          a = aN; r = cN[0]; g = cN[1]; b = cN[2];
        } else if (o2 < HYPEROXIC_MAX) {
          a = aX; r = cX[0]; g = cX[1]; b = cX[2];
        } else if (o2 <= CRITICAL_MAX) {
          a = aC; r = cC[0]; g = cC[1]; b = cC[2];
        } else {
          a = aT; r = cT[0]; g = cT[1]; b = cT[2];
        }

        data[idx]     = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = Math.round(a * 255);
        idx += 4;
      }
    }

    bufCtx.putImageData(img, 0, 0);

    ctx.drawImage(drawField._buf, 0, 0, fieldW, fieldH,
                  M.left, M.top, plotW, plotH);
  }

  function draw() {
    if (W <= 0 || H <= 0) return;

    let currentHpa = parseFloat(startHpaInput.value);
    if (isNaN(currentHpa) || currentHpa <= 0) currentHpa = STANDARD_HPA;

    C = themeColors();
    syncZones();
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, W, H);

    drawField(currentHpa);

    // --- Grid lines ---
    ctx.lineWidth = 1;
    for (let f = 0; f <= 1.0; f += 0.1) {
      const x = xScale(f);
      const isWhole = Math.abs(f - Math.round(f)) < 0.001;
      ctx.strokeStyle = isWhole ? C.gridStrong : C.grid;
      ctx.beginPath();
      ctx.moveTo(x, M.top);
      ctx.lineTo(x, M.top + plotH);
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = C.ink;
      ctx.font = '13px "Latin Modern Roman", "Computer Modern", "Times New Roman", serif';
      ctx.fillText((f * 100).toFixed(0) + '%', x, M.top + plotH + 12);
    }

    for (let d = depthMin; d <= depthMax; d += 10) {
      const y = yScale(d);
      ctx.strokeStyle = d === 0 ? C.gridStrong : C.grid;
      ctx.beginPath();
      ctx.moveTo(M.left, y);
      ctx.lineTo(M.left + plotW, y);
      ctx.stroke();

      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = C.ink;
      ctx.font = '13px "Latin Modern Roman", "Computer Modern", "Times New Roman", serif';
      ctx.fillText(d + ' m', M.left - 12, y);
    }

    // Axis labels
    ctx.save();
    ctx.translate(18, M.top + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = C.ink;
    ctx.font = '600 14px "Latin Modern Roman", "Computer Modern", "Times New Roman", serif';
    ctx.fillText('Depth (m)', 0, 0);
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = C.ink;
    ctx.font = '600 14px "Latin Modern Roman", "Computer Modern", "Times New Roman", serif';
    ctx.fillText('Oxygen Fraction (FO₂)', M.left + plotW / 2, M.top + plotH + 30);

    // --- Hover crosshair + tooltip ---
    if (mouse.inPlot) {
      const fraction = invX(mouse.x);
      const depth = invY(mouse.y);
      const o2 = pO2(fraction, depth, currentHpa);
      const zone = getZone(o2);
      const zoneColor = zone.hex;

      ctx.strokeStyle = withAlpha(C.ink, 0.7);
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(M.left, mouse.y);
      ctx.lineTo(M.left + plotW, mouse.y);
      ctx.moveTo(mouse.x, M.top);
      ctx.lineTo(mouse.x, M.top + plotH);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.arc(mouse.x, mouse.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = zoneColor;
      ctx.fill();
      ctx.strokeStyle = C.bg;
      ctx.lineWidth = 2;
      ctx.stroke();

      const lines = [
        { text: `FO₂: ${(fraction * 100).toFixed(1)}%`, color: C.ink },
        { text: `Depth: ${depth.toFixed(1)} m`, color: C.ink },
        { text: `pO₂: ${o2.toFixed(2)} bar`, color: C.ink, bold: true },
        { text: zone.label, color: zoneColor, bold: true },
        { text: `${fraction.toFixed(2)} × (${(currentHpa / seaLevelReferenceHpa).toFixed(3)} + ${(depth / MSW_PER_ATM).toFixed(2)})`, color: C.blue }
      ];

      ctx.font = '14px "Latin Modern Roman", "Computer Modern", "Times New Roman", serif';
      const padding = 14;
      const lineH = 20;
      const textWidths = lines.map(l => {
        ctx.font = l.bold ? '600 14px "Latin Modern Roman", "Computer Modern", "Times New Roman", serif' : '14px "Latin Modern Roman", "Computer Modern", "Times New Roman", serif';
        return ctx.measureText(l.text).width;
      });
      const boxW = Math.max(...textWidths) + padding * 2;
      const boxH = lines.length * lineH + padding * 2 - 4;

      let bx = mouse.x + 18;
      let by = mouse.y - boxH / 2;
      if (bx + boxW > W - 4) bx = mouse.x - boxW - 18;
      if (by < M.top) by = M.top;
      if (by + boxH > M.top + plotH) by = M.top + plotH - boxH;
      if (bx < M.left) bx = M.left + 4;

      ctx.shadowColor = 'rgba(0,0,0,0.25)';
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 4;

      ctx.fillStyle = withAlpha(C.bg, 0.97);
      roundRect(bx, by, boxW, boxH, 8);
      ctx.fill();
      ctx.strokeStyle = C.gridStrong;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      ctx.fillStyle = zoneColor;
      roundRectLeft(bx, by, 3, boxH, 8, 0);
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      lines.forEach((l, i) => {
        ctx.font = l.bold ? '600 14px "Latin Modern Roman", "Computer Modern", "Times New Roman", serif' : '14px "Latin Modern Roman", "Computer Modern", "Times New Roman", serif';
        ctx.fillStyle = l.color;
        ctx.fillText(l.text, bx + padding, by + padding + i * lineH - 2);
      });
    }
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function roundRectLeft(x, y, w, h, rTop, rBottom) {
    ctx.beginPath();
    ctx.moveTo(x + rTop, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x + rBottom, y + h);
    if (rBottom > 0) {
      ctx.quadraticCurveTo(x, y + h, x, y + h - rBottom);
    } else {
      ctx.lineTo(x, y + h);
    }
    ctx.lineTo(x, y + rTop);
    if (rTop > 0) {
      ctx.quadraticCurveTo(x, y, x + rTop, y);
    }
    ctx.closePath();
  }

  function getPos(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  let mouseRaf = 0;
  canvas.addEventListener('mousemove', e => {
    const p = getPos(e);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.inPlot = p.x >= M.left && p.x <= M.left + plotW &&
                   p.y >= M.top && p.y <= M.top + plotH;

    if (!mouseRaf) {
      mouseRaf = requestAnimationFrame(() => {
        mouseRaf = 0;
        draw();
      });
    }
  });

  canvas.addEventListener('mouseleave', () => {
    mouse.inPlot = false;
    draw();
  });

  altInput.addEventListener('input', syncPressureFromReference);
  tempInput.addEventListener('input', syncPressureFromReference);

  startHpaInput.addEventListener('input', () => {
    let alt = parseFloat(altInput.value);
    let temp = parseFloat(tempInput.value);
    let manualHpa = parseFloat(startHpaInput.value);

    if (!isNaN(alt) && !isNaN(temp) && !isNaN(manualHpa) && manualHpa > 0) {
      seaLevelReferenceHpa = getReferenceFromMeasured(manualHpa, alt, temp);
      startHpaInput.classList.add('manual-override');
      updateDisplays();
      draw();
    }
  });

  window.addEventListener('resize', resize);
  window.addEventListener('themechange', () => draw());
  resize();
  window.addEventListener('load', resize);
})();
