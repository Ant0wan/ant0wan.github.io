/* Site map for the home page: canvas, no dependencies. Two views of the same tree, one chosen at random on each
   load (add ?map=sphere or ?map=disk to the address to force one).
   Riemann sphere: Home is the north pole; each level lies one parallel further south, and each branch owns a
   sector of longitude proportional to its pages. Links are geodesics: arcs of great circles. Drag to rotate.
   Poincare disk: the hyperbolic plane, whose room grows exponentially with the distance, so a tree fits without
   crowding; Home starts at the centre, links are geodesics (circles meeting the edge at right angles), and
   dragging moves the focus by a hyperbolic translation (a Moebius transformation of the disk).
   Hover to highlight, click a node to open the page. */
(function () {
  var cv = document.getElementById('sitemap');
  if (!cv) return;
  var ctx = cv.getContext('2d');
  var DISK = /[?&]map=disk/.test(location.search) || (!/[?&]map=sphere/.test(location.search) && Math.random() < .5);
  var hintEl = document.querySelector('.sitemap-hint');
  if (DISK) {
    cv.setAttribute('aria-label', 'Interactive map of the site drawn on the Poincar\u00e9 disk, the hyperbolic plane: links are geodesics. Drag to move the focus, click a node to open the page. The same links are listed under Contents.');
    if (hintEl) hintEl.innerHTML = 'Poincar&eacute;&rsquo;s disk (1882). Drag to move the focus &middot; click a node to open it.';
  }

  // ---- graph ----------------------------------------------------------
  var N = [
    { id: 'home', label: 'Home', href: 'index.html', r: 9 },
    { id: 'ex', label: 'Explore', href: 'explore.html', r: 7, p: 'home' },
    { id: 'dv', label: 'Diving', href: 'diving.html', r: 7, p: 'ex' },
    { id: 'cv', label: 'Caving', href: 'caving.html', r: 7, p: 'ex' },
    { id: 'sl', label: 'Sailing', href: 'sailing.html', r: 7, p: 'ex' },
    { id: 'fd', label: 'Freediving', href: 'freediving.html', r: 7, p: 'ex' },
    { id: 'un', label: 'Understand', href: 'understand.html', r: 7, p: 'home' },
    { id: 'mt', label: 'Mathematics', href: 'mathematics.html', r: 7, p: 'un' },
    // { id: 'py', label: 'Physics', href: 'physics.html', r: 7, p: 'un' },   // hidden for now
    { id: 'cm', label: 'Chemistry', href: 'chemistry.html', r: 7, p: 'un' },
    { id: 'bi', label: 'Biology', href: 'biology.html', r: 7, p: 'un' },
    { id: 'ge', label: 'Geology', href: 'geology.html', r: 7, p: 'un' },
    { id: 'mi', label: 'Mineralogy', href: 'mineralogy.html', r: 7, p: 'ge' },
    { id: 'st', label: 'Stratigraphy', href: 'stratigraphy.html', r: 7, p: 'ge' },
    { id: 'pa', label: 'Paleontology', href: 'paleontology.html', r: 7, p: 'ge' },
    { id: 'cs', label: 'Computer Science', href: 'computer-science.html', r: 7, p: 'un' },
    { id: 'ph', label: 'Physics of Diving', href: 'diving-physics.html', r: 7, p: 'dv' },
    { id: 'pp', label: 'pO₂ vs depth', href: 'ppo2.html', r: 6, p: 'ph' },
    { id: 'vo', label: 'Volume vs depth', href: 'volumes.html', r: 6, p: 'ph' },
    { id: 'ox', label: 'pO₂ isopleths', href: 'oxygen-chart.html', r: 6, p: 'ph' },
    { id: 'pd', label: 'GUE', href: 'plan-a-dive.html', r: 7, p: 'dv' },
    { id: 'sg', label: 'Standard gases', href: 'standard-gases.html', r: 6.5, p: 'pd' },
    { id: 'gc', label: 'Gas cost', href: 'gas-cost.html', r: 6.5, p: 'pd' },
    { id: 'cc', label: 'Course cost', href: 'course-cost.html', r: 6.5, p: 'pd' },
    { id: 'pt', label: 'Periodic table', href: 'periodic-table.html', r: 7, p: 'cm' },
    { id: 'cp', label: 'Ions & molecules', href: 'compounds.html', r: 7, p: 'cm' },
    { id: 'mn', label: 'Minerals', href: 'minerals.html', r: 7, p: 'mi' },
    { id: 'ic', label: 'Time scale', href: 'chronostrat.html', r: 7, p: 'st' },
    { id: 'sf', label: 'Significant figures', href: 'sigfigs.html', r: 7, p: 'mt' },
    { id: 'ms', label: 'Raup morphospace', href: 'morphospace.html', r: 7, p: 'pa' },
    { id: 'ch', label: 'Cheatsheets', href: 'cheatsheets.html', r: 6.5, p: 'cs' },
    { id: 'lt', label: 'Literature', href: 'literature.html', r: 7, p: 'un' },
    { id: 'bk', label: 'Books', href: 'books.html', r: 6.5, p: 'lt' }
  ];

  // ---- layout on the sphere -------------------------------------------
  var R = 250, COLAT = [0, .27, .46, .64, .82];          // sphere radius; colatitude of each level, in half-turns
  var by = {}; N.forEach(function (n) { n.kids = []; by[n.id] = n; });
  N.forEach(function (n) { if (n.p) by[n.p].kids.push(n); });
  function leaves(n) { return n.kids.length ? n.kids.reduce(function (t, k) { return t + leaves(k); }, 0) : 1; }
  function place(n, depth, a0, a1) {                    // longitude sector [a0, a1] for n and its subtree
    var th = COLAT[Math.min(depth, COLAT.length - 1)] * Math.PI, ph = (a0 + a1) / 2;
    n.ph = ph; n.depth = depth;
    n.u = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
    var tot = leaves(n), a = a0;
    n.kids.forEach(function (k) { var w = (a1 - a0) * leaves(k) / tot; place(k, depth + 1, a, a + w); a += w; });
  }
  place(by.home, 0, 0, 2 * Math.PI);
  // the same tree in the Poincare disk: hyperbolic distance RHO from Home by level, same sector of angle
  var RHO = [0, 1.1, 2.0, 2.9, 3.8];
  N.forEach(function (n) { var r = Math.tanh(RHO[Math.min(n.depth, RHO.length - 1)] / 2); n.z0 = [r * Math.cos(n.ph), r * Math.sin(n.ph)]; });
  var edges = N.filter(function (n) { return n.p; }).map(function (n) { return [by[n.p], n]; });
  // branches for the running light: the path from Home to a page with no sub-pages
  var tips = N.filter(function (n) { return !n.kids.length; });
  function branch() {
    var n = tips[Math.floor(Math.random() * tips.length)], path = [n];
    while (n.p) { n = by[n.p]; path.unshift(n); }
    return path;
  }
  var lights = [], nextLight = .6, LIGHT_SPEED = 1.1, LIGHT_LEN = .55; // edges per second, streak length in edges

  // a point a fraction t of the way along the great circle from u to v (spherical interpolation)
  function slerp(u, v, t) {
    var d = Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2])), w = Math.acos(d), sw = Math.sin(w);
    if (sw < 1e-6) return u;
    var A = Math.sin((1 - t) * w) / sw, B = Math.sin(t * w) / sw;
    return [A * u[0] + B * v[0], A * u[1] + B * v[1], A * u[2] + B * v[2]];
  }

  // ---- state ----------------------------------------------------------
  var W = 0, H = 0, dpr = 1;
  var yaw = -0.5, pitch = 0.35, vyaw = 0.003, zoom = .72;
  var manual = false, drag = null, moved = 0, hover = null, t0 = performance.now(), visible = true;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) vyaw = 0;

  function resize() {
    var r = cv.getBoundingClientRect(); dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function project(x, y, z) {
    var cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    var x1 = x * cy - z * sy, z1 = x * sy + z * cy;
    var y1 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
    var d = 700, s = d / (d + z2) * zoom * Math.min(W / 640, 1.3);
    return { x: W / 2 + x1 * s, y: H / 2 + y1 * s, s: s, z: z2 };
  }

  function col() {
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    return dark
      ? { line: '232,230,221', node: '232,230,221', hot: '255,196,90', ink: '#e8e6dd' }
      : { line: '26,26,26', node: '26,26,26', hot: '200,90,10', ink: '#1a1a1a' };
  }

  function P(u) { return project(u[0] * R, u[1] * R, u[2] * R); }
  function fogOf(z) { return Math.max(.18, Math.min(1, .62 - z / (2.2 * R))); }   // near side bright, far side faint
  function poly(pts, C, aMul, w) {                      // a polyline of unit vectors, faded by depth
    var prev = P(pts[0]);
    for (var i = 1; i < pts.length; i++) {
      var q = P(pts[i]);
      ctx.strokeStyle = 'rgba(' + C + ',' + (aMul * fogOf((prev.z + q.z) / 2)) + ')'; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(q.x, q.y); ctx.stroke(); prev = q;
    }
  }

  function drawSphere(now) {
    var C = col(), t = Math.max(0, (now - t0) / 1000); // the first frame's timestamp can precede t0
    ctx.clearRect(0, 0, W, H);
    var i, j, k;

    // graticule: parallels and meridians every 30 degrees, and the equator of the sphere
    for (i = 1; i < 6; i++) {
      var pts = [], th = i * Math.PI / 6;
      for (j = 0; j <= 72; j++) { var ph = j * Math.PI / 36; pts.push([Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)]); }
      poly(pts, C.line, i === 3 ? .3 : .13, i === 3 ? 1.1 : .8);
    }
    for (i = 0; i < 12; i++) {
      var pm = [], ph2 = i * Math.PI / 6;
      for (j = 0; j <= 36; j++) { var th2 = j * Math.PI / 36; pm.push([Math.sin(th2) * Math.cos(ph2), Math.cos(th2), Math.sin(th2) * Math.sin(ph2)]); }
      poly(pm, C.line, .13, .8);
    }

    // project nodes
    N.forEach(function (n) { n.q = P(n.u); });

    // links: geodesic arcs
    edges.forEach(function (e) {
      var hot = hover && (hover === e[0] || hover === e[1]), arc = [];
      for (k = 0; k <= 16; k++) arc.push(slerp(e[0].u, e[1].u, k / 16));
      poly(arc, hot ? C.hot : C.line, hot ? 1.5 : .85, hot ? 2.2 : 1.3);
    });

    // light running from Home out along one branch to its tip
    if (!reduce && !lights.length && t >= nextLight) { // one light at a time, a short pause after it reaches the tip
      var path = branch(); lights.push({ path: path, t0: t }); nextLight = t + (path.length - 1 + LIGHT_LEN) / LIGHT_SPEED + .4 + Math.random() * .8;
    }
    lights = lights.filter(function (L) { return (t - L.t0) * LIGHT_SPEED < L.path.length - 1 + LIGHT_LEN; });
    lights.forEach(function (L) {
      var head = (t - L.t0) * LIGHT_SPEED, tail = head - LIGHT_LEN;
      for (k = 0; k < L.path.length - 1; k++) {
        var s0 = Math.max(tail, k), s1 = Math.min(head, k + 1);
        if (s1 <= s0) continue;
        var seg = [], n = 8;
        for (j = 0; j <= n; j++) seg.push(slerp(L.path[k].u, L.path[k + 1].u, (s0 + (s1 - s0) * j / n) - k));
        var prev = P(seg[0]);
        for (j = 1; j <= n; j++) {                      // dim at the tail, bright at the head
          var q = P(seg[j]), s = s0 + (s1 - s0) * j / n;
          ctx.strokeStyle = 'rgba(' + C.hot + ',' + (.9 * fogOf(q.z) * Math.max(0, (s - tail) / LIGHT_LEN)) + ')'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(q.x, q.y); ctx.stroke(); prev = q;
        }
      }
    });

    // nodes, far to near
    var order = N.slice().sort(function (p, q) { return q.q.z - p.q.z; });
    order.forEach(function (n) {
      var q = n.q, hot = hover === n, fog = fogOf(q.z) + .1, front = q.z < .25 * R;
      var Rn = n.r * 0.3 * q.s * (hot ? 1.35 : 1), rgb = hot ? C.hot : C.node;
      ctx.fillStyle = 'rgba(' + rgb + ',' + Math.min(1, fog * (front ? 1.4 : .7)) + ')';
      ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(1.5, Rn * .9), 0, 6.283); ctx.fill();
      if (!front && !hot) return;                       // labels only on the visible hemisphere
      ctx.font = (hot ? '600 ' : '') + Math.round(11 + 3 * Math.min(q.s, 1.4)) + 'px ' + getComputedStyle(document.body).getPropertyValue('--font');
      ctx.textAlign = 'center'; ctx.fillStyle = hot ? 'rgb(' + C.hot + ')' : C.ink;
      ctx.globalAlpha = hot ? 1 : Math.max(.5, Math.min(1, fog + .3));
      var lab = n.label, hw = ctx.measureText(lab).width / 2 + 8;
      ctx.fillText(lab, Math.max(hw, Math.min(W - hw, q.x)), q.y - Rn * 2.2 - 6);
      ctx.globalAlpha = 1;
    });

    // HUD
    ctx.font = '11px ' + getComputedStyle(document.body).getPropertyValue('--font');
    ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(' + C.node + ',.75)';
    ctx.fillText('Riemann sphere  ' + N.length + ' pages  longitude ' + String(((((-yaw * 57.3) % 360) + 360) % 360).toFixed(0)).padStart(3, ' ') + '°', 12, H - 12);
    ctx.textAlign = 'right';
    ctx.fillText(hover ? '▶ ' + hover.href : 'Drag · scroll · click', W - 12, H - 12);
  }


  // ---- Poincare disk ----------------------------------------------------
  // complex numbers are [re, im]; the view is the Moebius map z -> (a z + b) / (conj(b) z + conj(a)), |a|^2 - |b|^2 = 1
  function cm(p, q) { return [p[0] * q[0] - p[1] * q[1], p[0] * q[1] + p[1] * q[0]]; }
  function cd(p, q) { var m = q[0] * q[0] + q[1] * q[1]; return [(p[0] * q[0] + p[1] * q[1]) / m, (p[1] * q[0] - p[0] * q[1]) / m]; }
  function cj(p) { return [p[0], -p[1]]; }
  function ca(p, q) { return [p[0] + q[0], p[1] + q[1]]; }
  var view = { a: [1, 0], b: [0, 0] };
  function mob(z) { return cd(ca(cm(view.a, z), view.b), ca(cm(cj(view.b), z), cj(view.a))); }
  function renorm() { var k = Math.sqrt(view.a[0] * view.a[0] + view.a[1] * view.a[1] - view.b[0] * view.b[0] - view.b[1] * view.b[1]); view.a = [view.a[0] / k, view.a[1] / k]; view.b = [view.b[0] / k, view.b[1] / k]; }
  function viewTranslate(d) {                            // move the point d to the centre
    var a = ca(view.a, cm([-d[0], -d[1]], cj(view.b))), b = ca(view.b, cm([-d[0], -d[1]], cj(view.a)));
    view.a = a; view.b = b; renorm();
  }
  function viewRotate(phi) { var e = [Math.cos(phi / 2), Math.sin(phi / 2)]; view.a = cm(e, view.a); view.b = cm(e, view.b); }
  function geo(w1, w2, t) {                              // the point a fraction t along the geodesic from w1 to w2
    var u = cd(ca(w2, [-w1[0], -w1[1]]), ca([1, 0], cm([-w1[0], w1[1]], w2))), r = Math.hypot(u[0], u[1]);
    if (r < 1e-9) return w1;
    var k = Math.tanh(t * Math.atanh(Math.min(r, .999999))) / r, p = [u[0] * k, u[1] * k];
    return cd(ca(p, w1), ca([1, 0], cm(cj(w1), p)));
  }
  var RD = 200, CX = 0, CY = 0;
  function S(w) { return { x: CX + w[0] * RD, y: CY + w[1] * RD, s: .25 + .9 * (1 - w[0] * w[0] - w[1] * w[1]), z: 0 }; }
  function dpoly(ws, C, a, lw) {
    ctx.strokeStyle = 'rgba(' + C + ',' + a + ')'; ctx.lineWidth = lw; ctx.beginPath();
    ws.forEach(function (w, i) { var q = S(w); if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); });
    ctx.stroke();
  }
  function drawDisk(now) {
    var C = col(), t = Math.max(0, (now - t0) / 1000), i, j, k;
    ctx.clearRect(0, 0, W, H);
    RD = Math.max(60, Math.min(W / 2, H / 2) - 18); CX = W / 2; CY = H / 2;

    // the edge of the disk (infinity), the circles of constant hyperbolic distance from Home, and the geodesics through Home
    ctx.strokeStyle = 'rgba(' + C.line + ',.5)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(CX, CY, RD, 0, 6.283); ctx.stroke();
    RHO.slice(1).forEach(function (rho) {
      var ws = [], r = Math.tanh(rho / 2);
      for (j = 0; j <= 96; j++) ws.push(mob([r * Math.cos(j * Math.PI / 48), r * Math.sin(j * Math.PI / 48)]));
      dpoly(ws, C.line, .14, .8);
    });
    for (i = 0; i < 12; i++) {
      var ws2 = [], an = i * Math.PI / 6;
      for (j = 0; j <= 40; j++) { var r2 = Math.tanh(j * .12 / 2 * 1.0); ws2.push(mob([r2 * Math.cos(an), r2 * Math.sin(an)])); }
      dpoly(ws2, C.line, .12, .8);
    }

    N.forEach(function (n) { n.w = mob(n.z0); n.q = S(n.w); });

    // links: geodesics
    edges.forEach(function (e) {
      var hot = hover && (hover === e[0] || hover === e[1]), arc = [];
      for (k = 0; k <= 20; k++) arc.push(geo(e[0].w, e[1].w, k / 20));
      dpoly(arc, hot ? C.hot : C.line, hot ? 1 : .6, hot ? 2.2 : 1.3);
    });

    // light running from Home out along one branch to its tip
    if (!reduce && !lights.length && t >= nextLight) {
      var path = branch(); lights.push({ path: path, t0: t }); nextLight = t + (path.length - 1 + LIGHT_LEN) / LIGHT_SPEED + .4 + Math.random() * .8;
    }
    lights = lights.filter(function (L) { return (t - L.t0) * LIGHT_SPEED < L.path.length - 1 + LIGHT_LEN; });
    lights.forEach(function (L) {
      var head = (t - L.t0) * LIGHT_SPEED, tail = head - LIGHT_LEN;
      for (k = 0; k < L.path.length - 1; k++) {
        var s0 = Math.max(tail, k), s1 = Math.min(head, k + 1);
        if (s1 <= s0) continue;
        var n = 8, prev = S(geo(L.path[k].w, L.path[k + 1].w, s0 - k));
        for (j = 1; j <= n; j++) {
          var s = s0 + (s1 - s0) * j / n, q = S(geo(L.path[k].w, L.path[k + 1].w, s - k));
          ctx.strokeStyle = 'rgba(' + C.hot + ',' + (.9 * Math.max(0, (s - tail) / LIGHT_LEN)) + ')'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(q.x, q.y); ctx.stroke(); prev = q;
        }
      }
    });

    // nodes, small ones (near the edge) first
    var order = N.slice().sort(function (p, q) { return p.q.s - q.q.s; });
    order.forEach(function (n) {
      var q = n.q, hot = hover === n, c2 = n.w[0] * n.w[0] + n.w[1] * n.w[1], fog = Math.max(.35, 1 - c2);
      var Rn = n.r * 0.3 * q.s * (hot ? 1.35 : 1), rgb = hot ? C.hot : C.node;
      ctx.fillStyle = 'rgba(' + rgb + ',' + Math.min(1, fog + .25) + ')';
      ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(1.5, Rn * .9), 0, 6.283); ctx.fill();
      if (!hot && c2 > .9) return;                       // too close to the edge to label
      ctx.font = (hot ? '600 ' : '') + Math.round(9 + 4 * Math.min(q.s, 1.2)) + 'px ' + getComputedStyle(document.body).getPropertyValue('--font');
      ctx.textAlign = 'center'; ctx.fillStyle = hot ? 'rgb(' + C.hot + ')' : C.ink;
      ctx.globalAlpha = hot ? 1 : Math.max(.45, Math.min(1, fog + .3));
      var hw = ctx.measureText(n.label).width / 2 + 8;
      ctx.fillText(n.label, Math.max(hw, Math.min(W - hw, q.x)), q.y - Rn * 2.2 - 6);
      ctx.globalAlpha = 1;
    });

    ctx.font = '11px ' + getComputedStyle(document.body).getPropertyValue('--font');
    ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(' + C.node + ',.75)';
    ctx.fillText('Poincaré disk  ' + N.length + ' pages  curvature −1', 12, H - 12);
    ctx.textAlign = 'right';
    ctx.fillText(hover ? '▶ ' + hover.href : 'Drag · click', W - 12, H - 12);
  }
  function draw(now) { if (DISK) drawDisk(now); else drawSphere(now); }

  function frame(now) {
    if (visible) {
      if (!drag && !manual) { if (DISK) { if (!reduce) viewRotate(.0025 * (hover ? .15 : 1)); } else yaw += vyaw * (hover ? .15 : 1); }   // the turning stops for good once the visitor takes hold
      draw(now);
    }
    requestAnimationFrame(frame);
  }

  // ---- interaction ----------------------------------------------------
  function pick(e) {
    var r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, best = null, bd = 1e9;
    N.forEach(function (n) {
      if (!n.q || (!DISK && n.q.z > .3 * R)) return;   // the far side cannot be picked
      var d = Math.hypot(n.q.x - mx, n.q.y - my), lim = Math.max(20, n.r * 0.3 * n.q.s * 2.6);
      if (d < lim && d < bd) { bd = d; best = n; }
    });
    return best;
  }
  cv.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY }; moved = 0; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', function (e) {
    if (drag) {
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y; moved += Math.abs(dx) + Math.abs(dy); if (moved >= 6) manual = true;
      if (DISK) { var dl = [-dx / RD, -dy / RD], m = Math.hypot(dl[0], dl[1]); if (m > .5) dl = [dl[0] * .5 / m, dl[1] * .5 / m]; viewTranslate(dl); }
      else yaw += dx * .008; if (!DISK) pitch = Math.max(-1.2, Math.min(1.2, pitch + dy * .006)); vyaw = dx ? Math.sign(dx) * .003 : vyaw;
      drag.x = e.clientX; drag.y = e.clientY;
    } else { hover = pick(e); cv.style.cursor = hover ? 'pointer' : 'grab'; }
  });
  cv.addEventListener('pointerup', function (e) {
    var wasClick = moved < 6; drag = null;
    if (wasClick) { var n = pick(e); if (n) location.href = window.themeUrl ? window.themeUrl(n.href) : n.href; }
  });
  cv.addEventListener('pointerleave', function () { hover = null; });
  cv.addEventListener('wheel', function (e) {
    if (!e.ctrlKey && !e.shiftKey) return; // keep normal page scrolling
    e.preventDefault(); zoom = Math.max(.45, Math.min(2, zoom * (e.deltaY < 0 ? 1.08 : .92)));
  }, { passive: false });
  window.addEventListener('resize', resize);
  if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }).observe(cv);

  resize(); requestAnimationFrame(frame);
})();
