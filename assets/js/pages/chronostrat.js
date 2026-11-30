document.addEventListener('DOMContentLoaded', function () {
  if (!window.ICS) return;
  var EARTH = 4567;
  var RANKS = [['Super-eon', 'supereonothem'], ['Eon', 'eonothem'], ['Era', 'erathem'], ['Period', 'system'], ['Sub-period', 'subsystem'], ['Epoch', 'series'], ['Age', 'stage']];
  var U = ICS.units.map(function (r) {
    return { id: r[0], name: r[1], rank: r[2], pid: r[3], base: r[4], err: r[5], top: r[6], b: +r[4], t: +r[6], def: r[7], col: r[8], informal: r[9], change: r[10], kids: [] };
  });
  var by = {}; U.forEach(function (u) { by[u.id] = u; });
  U.forEach(function (u) { u.p = by[u.pid] || null; if (u.p) u.p.kids.push(u); });
  U.forEach(function (u) { u.kids.sort(function (a, c) { return a.t - c.t; }); });   // youngest first
  var roots = U.filter(function (u) { return !u.p; }).sort(function (a, c) { return a.t - c.t; });
  document.getElementById('ver').textContent = ICS.version;

  // light text on dark colours
  function dark(hex) {
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255;
    function l(c) { c /= 255; return c <= .03928 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); }
    return .2126 * l(r) + .7152 * l(g) + .0722 * l(b) < .2;
  }
  U.forEach(function (u) { u.dark = dark(u.col); });

  // grid columns: 0 super-eon, 1 eon, 2 era, 3 period, 4 sub-period, 5 epoch, 6 age;
  // a unit starts where its parent ends and stretches to the column of its subdivisions, or to the last column
  function lay(u, start) {
    u.c0 = start;
    u.c1 = u.kids.length ? Math.min.apply(null, u.kids.map(function (k) { return k.rank; })) : 7;
    if (u.c1 <= u.c0) u.c1 = u.c0 + 1;
    u.kids.forEach(function (k) { lay(k, u.c1); });
  }
  roots.forEach(function (r) { lay(r, 0); });
  var leaves = []; (function walk(list) { list.forEach(function (u) { if (u.kids.length) walk(u.kids); else leaves.push(u); }); })(roots);

  function dur(my) {
    if (my >= 1) return (my >= 100 ? Math.round(my) : +my.toFixed(my >= 10 ? 1 : 2)).toLocaleString('en') + ' million years';
    var y = my * 1e6; return (y >= 1e4 ? Math.round(y / 100) * 100 : Math.round(y)).toLocaleString('en') + ' years';
  }
  function ma(s, err) { var v = +s; return (v < .1 ? (v * 1e6).toLocaleString('en') + ' years' : s + (err ? ' ± ' + err : '') + ' Ma'); }
  var DEF = ['not yet ratified: the age is provisional', 'a GSSA, a numerical age', 'a ratified GSSP, a golden spike'];
  function rankName(u) { return RANKS[u.rank][0] + ' <span style="font-style:normal">·</span> ' + RANKS[u.rank][1]; }

  /* ---------------- reading of the selected unit ---------------- */

  var read = document.getElementById('read'), sel = null;
  function link(u) { return '<a data-id="' + u.id + '">' + u.name + '</a>'; }
  function select(u, zoom) {
    sel = u;
    var path = [], a = u.p; while (a) { path.unshift(a); a = a.p; }
    var rows = [
      ['Base', ma(u.base, u.err)], ['Top', +u.top === 0 ? 'the present' : ma(u.top)], ['Duration', dur(u.b - u.t)],
      ['Of Earth’s history', fmtPct(100 * (u.b - u.t) / EARTH)],
      ['Boundary at the base', DEF[u.def]]
    ];
    if (u.kids.length) rows.push(['Subdivisions', u.kids.slice().reverse().map(link).join(', ')]);
    if (u.change) rows.push(['Changed in ' + ICS.version, u.change.replace(/hasBeginning/g, 'base').replace(/hasEnd/g, 'top').replace(/->/g, '→') + ' Ma']);
    read.innerHTML = '<div class="sw" style="background:' + u.col + '"></div><div><div class="nm">' + u.name + '</div>' +
      '<div class="rk">' + rankName(u) + (u.informal ? ', named informally after its position' : '') + '</div>' +
      (path.length ? '<div class="path">' + path.map(link).join(' › ') + ' › ' + u.name + '</div>' : '') +
      '<dl>' + rows.map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>'; }).join('') + '</dl></div>';
    [].forEach.call(document.querySelectorAll('#tables td.u'), function (td) { td.classList.toggle('on', td.dataset.id === u.id); });
    if (zoom) zoomTo(u); else draw();
  }
  function fmtPct(p) { return (p >= 10 ? p.toFixed(1) : p >= 1 ? p.toFixed(2) : p >= .01 ? p.toFixed(3) : p.toPrecision(2)) + ' %'; }
  read.addEventListener('click', function (e) { var a = e.target.closest('a[data-id]'); if (a) select(by[a.dataset.id], true); });

  /* ---------------- the chart: three tables ---------------- */

  var PANELS = [
    ['Cenozoic and Mesozoic', function (l) { return l.b <= 251.902; }],
    ['Paleozoic', function (l) { return l.b > 251.902 && l.b <= 538.8; }],
    ['Precambrian', function (l) { return l.b > 538.8; }]
  ];
  var SPIKE = '<svg width="12" height="10" viewBox="0 0 12 10" aria-label="GSSP"><path d="M0 5 L9 2.5 L12 5 L9 7.5 Z" fill="var(--c-amber)"/></svg>';
  var CLOCK = '<svg width="11" height="11" viewBox="0 0 12 12" aria-label="GSSA"><circle cx="6" cy="6" r="5" fill="none" stroke="var(--ink)" stroke-width="1.2"/><path d="M6 2.6 V6 H8.6" fill="none" stroke="var(--ink)" stroke-width="1.2"/></svg>';
  var host = document.getElementById('tables');
  PANELS.forEach(function (P) {
    var rows = leaves.filter(P[1]);
    var t = document.createElement('table');
    var html = '<thead><tr><th colspan="2">Eonothem<br>Eon</th><th>Erathem<br>Era</th><th colspan="2">System<br>Period</th><th>Series<br>Epoch</th><th>Stage<br>Age</th><th colspan="2">Ma</th></tr></thead><tbody>';
    var cols = '<colgroup><col style="width:1.1rem"><col style="width:1.3rem"><col style="width:1.5rem"><col><col style="width:1.2rem"><col><col><col><col></colgroup>';
    html = cols + html;
    var top = rows[0];
    html += '<tr><td colspan="7" style="border:0;padding:0;cursor:default"></td><td class="top">' + (+top.top === 0 ? 'present' : top.top) + '</td><td class="g"></td></tr>';
    rows.forEach(function (l) {
      // the cells that open on this row: the leaf, and every ancestor whose youngest leaf in this panel it is
      var chain = [], u = l; while (u) { chain.unshift(u); u = u.p; }
      html += '<tr>';
      chain.forEach(function (u) {
        var span = rows.filter(function (r) { var a = r; while (a && a !== u) a = a.p; return a === u; });
        if (span[0] !== l) return;
        var vert = (u.c1 <= 3 || u.c0 === 4) && u.c1 < 7;
        var label = u.informal ? u.name.split(' ')[0] : u.name;
        html += '<td class="u' + (vert ? ' v' : '') + (u.dark ? ' lt' : '') + '" data-id="' + u.id + '" rowspan="' + span.length + '" colspan="' + (u.c1 - u.c0) + '" style="background:' + u.col + '" title="' + u.name + '">' +
          (vert ? '<span>' + label + '</span>' : label) + '</td>';
      });
      html += '<td class="n">' + l.base + (l.err ? '<span class="pm"> ±' + l.err + '</span>' : '') + '</td><td class="g">' + (l.def === 2 ? SPIKE : l.def === 1 ? CLOCK : '') + '</td></tr>';
    });
    t.innerHTML = html + '</tbody>';
    t.setAttribute('aria-label', P[0]);
    host.appendChild(t);
  });
  host.addEventListener('click', function (e) {
    var td = e.target.closest('td.u'); if (!td) return;
    select(by[td.dataset.id], true);
    document.getElementById('scale').scrollIntoView({ behavior: 'smooth' });
  });

  /* ---------------- time to scale ---------------- */

  var cv = document.getElementById('tl'), ctx = cv.getContext('2d'), W = 0, H = 0, dpr = 1;
  var hover = document.getElementById('hover'), col = {};
  var BAND = [0, 0, 1, 2, 2, 3, 4];           // grid column → band
  var drawn = U.filter(function (u) { return u.rank !== 0 && u.rank !== 4; });   // the super-eon and the sub-periods would overlap their neighbours
  drawn.forEach(function (u) {
    var kidRanks = [];
    (function down(v) { v.kids.forEach(function (k) { if (k.rank === 4) down(k); else kidRanks.push(k.rank); }); })(u);
    u.b0 = BAND[u.rank]; u.b1 = kidRanks.length ? BAND[Math.min.apply(null, kidRanks)] - 1 : 4;
    if (u.b1 < u.b0) u.b1 = u.b0;
  });
  var OV = 16, GAP = 10, AX = 30, view = { o: EARTH, y: 0 }, anim = null, family = 'serif';
  function readColors() {
    var cs = getComputedStyle(document.documentElement); ['--ink', '--muted', '--faint', '--grid', '--grid-strong', '--bg'].forEach(function (v) { col[v] = cs.getPropertyValue(v).trim(); });
    family = getComputedStyle(document.body).fontFamily;
  }
  function resize() { dpr = window.devicePixelRatio || 1; var r = cv.getBoundingClientRect(); W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); draw(); }
  function X(t) { return W * (view.o - t) / (view.o - view.y); }
  function T(x) { return view.o - x / W * (view.o - view.y); }
  function clampView(v) {
    var s = Math.min(EARTH, Math.max(.0006, v.o - v.y));
    var o = Math.min(EARTH, Math.max(s, v.o)); return { o: o, y: o - s };
  }
  function bandY(i) { var top = OV + GAP, h = (H - top - AX) / 5; return [top + i * h, h]; }
  function font(px, it) { return (it ? 'italic ' : '') + px + 'px ' + family; }
  function niceStep(span) {
    var raw = span / Math.max(2, W / 110), p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
    return p * (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10);
  }
  function tickLabel(t, step) {
    if (step < .001) return Math.round(t * 1e6).toLocaleString('en');
    var d = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
    return (+t.toFixed(d)).toLocaleString('en', { maximumFractionDigits: d });
  }
  function draw() {
    if (!W) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // the overview strip
    roots.forEach(function (r) {
      (r.rank === 0 ? r.kids : [r]).forEach(function (e) {
        ctx.fillStyle = e.col; ctx.fillRect(W * (EARTH - e.b) / EARTH, 0, W * (e.b - e.t) / EARTH, OV);
      });
    });
    var x0 = W * (EARTH - view.o) / EARTH, x1 = W * (EARTH - view.y) / EARTH;
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, 0, x0, OV); ctx.fillRect(x1, 0, W - x1, OV);
    ctx.strokeStyle = col['--ink']; ctx.lineWidth = 1.5; ctx.strokeRect(x0, .75, Math.max(2, x1 - x0), OV - 1.5);
    // the bands
    var vis = drawn.filter(function (u) { return u.b > view.y && u.t < view.o; });
    vis.forEach(function (u) {
      var a = Math.max(-2, X(u.b)), b = Math.min(W + 2, X(u.t)), y0 = bandY(u.b0)[0], y1 = bandY(u.b1)[0] + bandY(u.b1)[1];
      ctx.fillStyle = u.col; ctx.fillRect(a, y0, b - a, y1 - y0);
      ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 1; ctx.strokeRect(a + .5, y0 + .5, b - a - 1, y1 - y0 - 1);
      var w = b - a, h = bandY(0)[1], fs = Math.min(13, Math.max(9, h * .36));
      ctx.font = font(fs); ctx.fillStyle = u.dark ? '#fbfbf5' : '#1a1a1a';
      var lab = u.informal ? u.name.split(' ')[0] : u.name, tw = ctx.measureText(lab).width;
      if (tw > w - 6) { lab = u.informal ? u.name[0] : u.name.slice(0, 2); tw = ctx.measureText(lab).width; }
      if (ctx.measureText(lab).width < w - 4) {
        var cx = Math.min(Math.max((a + b) / 2, Math.max(a, 0) + tw / 2 + 4), Math.min(b, W) - tw / 2 - 4);   // keep the label in view
        ctx.fillText(lab, cx, (y0 + y1) / 2);
      }
    });
    if (sel && sel.rank !== 0 && sel.rank !== 4) {
      var s = sel, a = X(s.b), b = X(s.t), y0 = bandY(s.b0)[0], y1 = bandY(s.b1)[0] + bandY(s.b1)[1];
      ctx.strokeStyle = col['--ink']; ctx.lineWidth = 2.5; ctx.strokeRect(a, y0 + 1, Math.max(2, b - a), y1 - y0 - 2);
    }
    // the axis
    var span = view.o - view.y, step = niceStep(span), yA = H - AX;
    ctx.strokeStyle = col['--ink']; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, yA + .5); ctx.lineTo(W, yA + .5); ctx.stroke();
    ctx.font = font(11); ctx.fillStyle = col['--ink']; ctx.textBaseline = 'top';
    for (var t = Math.ceil(view.y / step) * step; t <= view.o + 1e-9; t += step) {
      var x = X(t); ctx.beginPath(); ctx.moveTo(x, yA); ctx.lineTo(x, yA + 5); ctx.stroke();
      if (x > 14 && x < W - 52) ctx.fillText(tickLabel(t, step), x, yA + 8);
    }
    ctx.font = font(11, true); ctx.fillStyle = col['--muted']; ctx.textAlign = 'right';
    ctx.fillText(step < .001 ? 'years ago' : 'Ma', W - 2, yA + 8);
  }
  // a smooth zoom: the span changes geometrically, and the centre moves in step with the span,
  // early when zooming in and late when zooming out, so the target never leaves the view
  var raf = 0;
  function animate(now) {
    raf = 0; if (!anim) return;
    var u = Math.min(1, (now - anim.t0) / 750), e = u < .5 ? 4 * u * u * u : 1 - Math.pow(2 - 2 * u, 3) / 2;
    var a = anim.from, b = anim.to, s0 = a.o - a.y, s1 = b.o - b.y, c0 = (a.o + a.y) / 2, c1 = (b.o + b.y) / 2;
    var s = s0 * Math.pow(s1 / s0, e), w = Math.abs(Math.log(s1 / s0)) > .05 ? (s - s0) / (s1 - s0) : e;
    view = clampView({ o: c0 + (c1 - c0) * w + s / 2, y: c0 + (c1 - c0) * w - s / 2 });
    if (u >= 1) { view = b; anim = null; }
    draw(); if (anim) raf = requestAnimationFrame(animate);
  }
  function setGoal(v) {
    var g = clampView(v);
    if (reduce) { view = g; anim = null; draw(); return; }
    anim = { from: view, to: g, t0: performance.now() }; if (!raf) raf = requestAnimationFrame(animate);
  }
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function zoomTo(u) { var pad = (u.b - u.t) * .12; setGoal({ o: u.b + pad, y: Math.max(0, u.t - pad) }); }
  function unitAt(x, y) {
    if (y < OV) return null;
    var t = T(x);
    for (var i = 0; i < 5; i++) {
      var b = bandY(i); if (y < b[0] || y > b[0] + b[1]) continue;
      for (var j = 0; j < drawn.length; j++) { var u = drawn[j]; if (u.b0 <= i && u.b1 >= i && t <= u.b && t > u.t) return u; }
    }
    return null;
  }
  var ptrs = {}, drag = null, moved = 0, pinch = null;
  cv.addEventListener('pointerdown', function (e) {
    cv.setPointerCapture(e.pointerId); ptrs[e.pointerId] = { x: e.offsetX, y: e.offsetY }; anim = null;
    var ids = Object.keys(ptrs);
    if (ids.length === 2) { var p = ptrs[ids[0]], q = ptrs[ids[1]]; pinch = { d: Math.abs(p.x - q.x) || 1, v: view, c: T((p.x + q.x) / 2) }; drag = null; }
    else { drag = { x: e.offsetX, v: view, ov: e.offsetY < OV }; moved = 0; cv.classList.add('drag'); }
  });
  cv.addEventListener('pointermove', function (e) {
    if (ptrs[e.pointerId]) ptrs[e.pointerId] = { x: e.offsetX, y: e.offsetY };
    var ids = Object.keys(ptrs);
    if (pinch && ids.length === 2) {
      var p = ptrs[ids[0]], q = ptrs[ids[1]], f = pinch.d / (Math.abs(p.x - q.x) || 1), s = (pinch.v.o - pinch.v.y) * f, m = (p.x + q.x) / 2;
      var o = pinch.c + m / W * s; view = clampView({ o: o, y: o - s }); draw(); return;
    }
    if (drag) {
      var dx = e.offsetX - drag.x; moved = Math.max(moved, Math.abs(dx));
      if (drag.ov) { var c = EARTH * (1 - e.offsetX / W), h = (view.o - view.y) / 2; view = clampView({ o: c + h, y: c - h }); }
      else { var dt = dx / W * (drag.v.o - drag.v.y); view = clampView({ o: drag.v.o + dt, y: drag.v.y + dt }); }
      draw(); return;
    }
    var u = unitAt(e.offsetX, e.offsetY);
    hover.innerHTML = u ? u.name + ' · ' + RANKS[u.rank][0].toLowerCase() + ' · ' + ma(u.base, u.err) + ' to ' + (+u.top === 0 ? 'the present' : ma(u.top)) : '&nbsp;';
    cv.style.cursor = u ? 'pointer' : e.offsetY < OV ? 'ew-resize' : '';
  });
  function up(e) {
    delete ptrs[e.pointerId]; cv.classList.remove('drag');
    if (pinch) { if (Object.keys(ptrs).length < 2) pinch = null; drag = null; return; }
    if (drag && moved < 4) {
      if (drag.ov) { var c = EARTH * (1 - e.offsetX / W), h = (view.o - view.y) / 2; setGoal({ o: c + h, y: c - h }); }
      else { var u = unitAt(e.offsetX, e.offsetY); if (u) select(u, true); }
    }
    drag = null;
  }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('pointerleave', function () { if (!drag) hover.innerHTML = '&nbsp;'; });
  cv.addEventListener('wheel', function (e) {
    e.preventDefault(); anim = null;
    var t = T(e.offsetX), f = Math.exp(e.deltaY * .0015), s = (view.o - view.y) * f, o = t + e.offsetX / W * s;
    view = clampView({ o: o, y: o - s }); draw();
  }, { passive: false });
  cv.addEventListener('dblclick', function () { setGoal({ o: EARTH, y: 0 }); });

  // quick jumps
  var jump = document.getElementById('jump');
  ['Precambrian', 'Phanerozoic', 'Paleozoic', 'Mesozoic', 'Cenozoic', 'Quaternary', 'Holocene'].forEach(function (id) {
    var b = document.createElement('button'); b.type = 'button'; b.textContent = id;
    b.addEventListener('click', function () { select(by[id], true); });
    jump.appendChild(b);
  });
  var all = document.createElement('button'); all.type = 'button'; all.textContent = 'The whole history';
  all.addEventListener('click', function () { setGoal({ o: EARTH, y: 0 }); }); jump.insertBefore(all, jump.firstChild);

  readColors();
  new MutationObserver(function () { readColors(); draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  window.addEventListener('resize', resize);
  resize();
  var h = location.hash.slice(1); select(by[h] || by.Phanerozoic, false);
  if (by[h]) zoomTo(by[h]);
});
