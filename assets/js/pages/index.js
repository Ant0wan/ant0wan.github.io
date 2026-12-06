/* Site map for the home page, drawn on a Riemann sphere (the Poincaré sphere of a polarisation state, or the
   complex plane plus the point at infinity): canvas, no dependencies.
   Home is the north pole; each level of the hierarchy lies one parallel further south, and each branch owns a
   sector of longitude proportional to its pages. Links are geodesics: arcs of great circles.
   Drag to rotate, hover to highlight, click a node to open the page. */
(function () {
  var cv = document.getElementById('sitemap');
  if (!cv) return;
  var ctx = cv.getContext('2d');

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
    n.u = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
    var tot = leaves(n), a = a0;
    n.kids.forEach(function (k) { var w = (a1 - a0) * leaves(k) / tot; place(k, depth + 1, a, a + w); a += w; });
  }
  place(by.home, 0, 0, 2 * Math.PI);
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
  var drag = null, moved = 0, hover = null, t0 = performance.now(), visible = true;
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

  function draw(now) {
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

  function frame(now) {
    if (visible) {
      if (!drag) { yaw += vyaw * (hover ? .15 : 1); }
      draw(now);
    }
    requestAnimationFrame(frame);
  }

  // ---- interaction ----------------------------------------------------
  function pick(e) {
    var r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, best = null, bd = 1e9;
    N.forEach(function (n) {
      if (!n.q || n.q.z > .3 * R) return;   // the far side cannot be picked
      var d = Math.hypot(n.q.x - mx, n.q.y - my), lim = Math.max(20, n.r * 0.3 * n.q.s * 2.6);
      if (d < lim && d < bd) { bd = d; best = n; }
    });
    return best;
  }
  cv.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY }; moved = 0; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', function (e) {
    if (drag) {
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y; moved += Math.abs(dx) + Math.abs(dy);
      yaw += dx * .008; pitch = Math.max(-1.2, Math.min(1.2, pitch + dy * .006)); vyaw = dx ? Math.sign(dx) * .003 : vyaw;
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
