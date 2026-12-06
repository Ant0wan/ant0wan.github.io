document.addEventListener('DOMContentLoaded', function () {
  var MN = window.Minerals, CP = window.Compounds, E = window.PERIODIC_ELEMENTS;
  if (!MN || !CP || !E) return;
  var Z = {}; E.forEach(function (e) { Z[e.sym] = e.z; });
  function sg(s) { return s.replace(/(\d)\u0304/g, '<span class="bar">$1</span>'); }   // 3̄ → 3 with an overline
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  function slug(s) { return 'm-' + s.toLowerCase().replace(/\(.*?\)/g, '').trim().replace(/[^a-z]+/g, '-'); }
  var LAT = {}; MN.LATTICES.forEach(function (l) { LAT[l.id] = l; });

  /* ---------------- contents and classes ---------------- */

  var CLASSES = [
    ['native element', 'Native Elements', 'Elements found uncombined in nature: the noble metals, which resist oxidation, and a few nonmetals. Diamond and graphite are the same carbon in two structures, and so in two crystal systems.'],
    ['silicate', 'Silicates', 'Nine tenths of the crust. All are built from the SiO<sub>4</sub> tetrahedron, a silicon between four oxygens; how the tetrahedra share their corners sorts them: isolated (olivine, garnet, zircon), in rings (beryl), in sheets (micas, clays, talc) or in a three-dimensional framework (quartz, feldspars).'],
    ['carbonate', 'Carbonates', 'Built on the flat CO<sub>3</sub><sup>2−</sup> group: limestone and marble, shells and corals. Most fizz with acid, giving off CO<sub>2</sub>.'],
    ['halide', 'Halides', 'Salts of the halogens, mostly left by evaporating seas: soft, often cubic, sometimes soluble.'],
    ['sulfate', 'Sulfates', 'Built on the SO<sub>4</sub><sup>2−</sup> tetrahedron; gypsum forms where seawater evaporates.'],
    ['phosphate', 'Phosphates', 'Built on the PO<sub>4</sub><sup>3−</sup> tetrahedron; apatite holds most of the phosphorus of rocks, and of bones.'],
    ['sulfide', 'Sulfides', 'Metals bound to sulfur, mostly from hot hydrothermal fluids: heavy, often metallic, the ores of most base metals.'],
    ['oxide and hydroxide', 'Oxides and Hydroxides', 'Metals bound to oxygen or to hydroxide: hard gems, the ores of iron, titanium, tin and uranium, and ice.']
  ];
  var toc = document.getElementById('toc');
  toc.insertAdjacentHTML('beforeend', '<li><span class="num">2.4.1.1.1</span><span><a href="#lattices">Crystal Systems and Bravais Lattices</a><span class="desc">7 systems, 14 lattices</span></span></li>');
  var host = document.getElementById('classes');
  function composition(f) {
    var n = CP.count(f), m = CP.molarMass(f), syms = Object.keys(n);
    if (syms.length < 2 || !m) return '';
    return syms.map(function (s) { var p = 100 * n[s] * CP.MASS[s] / m; return '<a href="element.html?z=' + Z[s] + '">' + s + '</a> ' + (p < 1 ? p.toFixed(2) : p.toFixed(1)) + ' %'; }).join(' · ');
  }
  function card(m) {
    var d = document.createElement('div'); d.className = 'mn'; d.id = slug(m.name);
    var M = CP.molarMass(m.f), L = LAT[m.lattice];
    var rows = [['System', m.system], ['Lattice', '<button type="button" data-lat="' + m.lattice + '">' + m.lattice + ' · ' + L.name + '</button>'], ['Space group', sg(m.sg)],
      ['Hardness', 'Mohs ' + m.mohs], ['Density', m.rho + ' g/cm³'], ['Lustre', m.lustre], ['Colour', m.colour], ['Streak', m.streak], ['Cleavage', m.cleavage], ['Habit', m.habit]];
    d.innerHTML = '<span class="k">' + esc(m.cls) + ' · ' + m.system + '</span><span class="f">' + CP.html(m.f) + '</span><span class="nm">' + esc(m.name) + '</span>' +
      '<span class="m"><i>M</i> = ' + M.toFixed(2) + ' g·mol<sup>−1</sup></span>' +
      '<dl>' + rows.map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>'; }).join('') + '</dl>' +
      '<span class="note">' + esc(m.note) + '</span><span class="comp">' + composition(m.f) + '</span>';
    d.dataset.q = [m.f, m.name, m.cls, m.system, m.lattice, L.name, m.sg, m.lustre, m.colour, m.streak, m.habit, m.note].join(' ').toLowerCase();
    return d;
  }
  var blocks = CLASSES.map(function (c, i) {
    var items = MN.list.filter(function (m) { return m.cls === c[0]; }), no = '2.4.1.1.' + (i + 2);
    toc.insertAdjacentHTML('beforeend', '<li><span class="num">' + no + '</span><span><a href="#' + c[0].replace(/ /g, '-') + '">' + c[1] + '</a><span class="desc">' + items.length + ' mineral' + (items.length > 1 ? 's' : '') + '</span></span></li>');
    var sec = document.createElement('section'); sec.id = c[0].replace(/ /g, '-');
    sec.innerHTML = '<h2 class="section"><span class="no">' + no + '</span>' + c[1] + '</h2><p class="mn-intro">' + c[2] + '</p>';
    var grid = document.createElement('div'); grid.className = 'mn-grid';
    items.forEach(function (m) { grid.appendChild(card(m)); });
    sec.appendChild(grid); host.appendChild(sec);
    return sec;
  });
  var q = document.getElementById('q'), count = document.getElementById('count');
  function filter() {
    var t = q.value.trim().toLowerCase(), shown = 0;
    blocks.forEach(function (sec) {
      var n = 0;
      [].forEach.call(sec.querySelectorAll('.mn'), function (d) { var ok = !t || d.dataset.q.indexOf(t) >= 0; d.hidden = !ok; if (ok) n++; });
      sec.hidden = !n; shown += n;
    });
    count.textContent = shown + ' of ' + MN.list.length + ' minerals';
  }
  q.addEventListener('input', filter); filter();
  host.addEventListener('click', function (ev) {
    var b = ev.target.closest('button[data-lat]'); if (!b) return;
    pickLattice(b.dataset.lat); document.getElementById('lattices').scrollIntoView({ behavior: 'smooth' });
  });

  /* ---------------- the Bravais lattice viewer ---------------- */

  var pick = document.getElementById('pick'), read = document.getElementById('latRead');
  var ORDER = ['triclinic', 'monoclinic', 'orthorhombic', 'tetragonal', 'trigonal', 'hexagonal', 'cubic'];
  pick.innerHTML = ORDER.map(function (s) {
    return '<span class="sys">' + s + '</span><span class="bt">' + MN.LATTICES.filter(function (l) { return l.system === s; }).map(function (l) {
      return '<button type="button" data-l="' + l.id + '" title="' + l.name + '">' + l.id + '</button>'; }).join('') + '</span>';
  }).join('');
  pick.addEventListener('click', function (ev) { var b = ev.target.closest('button'); if (b) pickLattice(b.dataset.l); });
  var cur = null;
  function pickLattice(id) {
    cur = LAT[id];
    [].forEach.call(pick.querySelectorAll('button'), function (b) { b.classList.toggle('on', b.dataset.l === id); });
    var S = MN.SYSTEMS[cur.system], users = MN.list.filter(function (m) { return m.lattice === id; });
    var n = MN.points(cur.c).length, perCell = { P: 1, I: 2, C: 2, F: 4, R: 1 }[cur.c];
    read.innerHTML = '<div class="nm">' + cur.name + ' <span style="color:var(--muted)">(' + cur.id + ')</span></div><dl>' +
      '<dt>System</dt><dd>' + cur.system + '</dd><dt>Cell</dt><dd>' + S.rule + '</dd><dt>Symmetry</dt><dd>' + S.sym + '</dd>' +
      '<dt>Points</dt><dd>' + n + ' drawn, ' + perCell + ' per cell (a corner counts ⅛, a face ½)</dd>' +
      '<dt>Minerals</dt><dd>' + (users.length ? users.map(function (m) { return '<a href="#' + slug(m.name) + '">' + esc(m.name) + '</a>'; }).join(', ') : '<i>none in this list</i>') + '</dd></dl>';
  }
  var cv = document.getElementById('cell'), ctx = cv.getContext('2d'), W = 0, H = 0, dpr = 1;
  var yaw = -.75, pitch = .42, zoom = 1, drag = null, col = {}, cBlock = document.getElementById('cBlock'), cSpin = document.getElementById('cSpin');
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) cSpin.checked = false;
  function readColors() { var cs = getComputedStyle(document.documentElement); ['--ink', '--muted', '--grid-strong', '--bg'].forEach(function (v) { col[v] = cs.getPropertyValue(v).trim(); }); }
  function resize() { dpr = window.devicePixelRatio || 1; var r = cv.getBoundingClientRect(); W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  cv.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', function (e) { if (!drag) return; yaw -= (e.clientX - drag.x) * .01; pitch = Math.max(-1.5, Math.min(1.5, pitch + (e.clientY - drag.y) * .01)); drag = { x: e.clientX, y: e.clientY }; });
  cv.addEventListener('pointerup', function () { drag = null; }); cv.addEventListener('pointercancel', function () { drag = null; });
  cv.addEventListener('wheel', function (e) { e.preventDefault(); zoom = Math.max(.4, Math.min(4, zoom * Math.exp(-e.deltaY * .0015))); }, { passive: false });
  cv.addEventListener('dblclick', function () { yaw = -.75; pitch = .42; zoom = 1; });
  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    if (!cur) return;
    var B = MN.basis(cur.system), n = cBlock.checked ? 2 : 1, font = getComputedStyle(document.body).fontFamily;
    function at(u, v, w) { return [u * B[0][0] + v * B[1][0] + w * B[2][0], u * B[0][1] + v * B[1][1] + w * B[2][1], u * B[0][2] + v * B[1][2] + w * B[2][2]]; }
    var ctr = at(n / 2, n / 2, n / 2), cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    var k = Math.min(W, H) * .3 * zoom / n;
    function proj(p) {
      var x = p[0] - ctr[0], y = p[1] - ctr[1], z = p[2] - ctr[2];
      var x1 = x * cy - y * sy, y1 = x * sy + y * cy;
      return [W / 2 + x1 * k, H / 2 - (z * cp - y1 * sp) * k, z * sp + y1 * cp];
    }
    // edges of every cell
    ctx.strokeStyle = col['--ink']; ctx.lineWidth = 1;
    for (var i = 0; i <= n; i++) for (var j = 0; j <= n; j++) {
      [[[i, j, 0], [i, j, n]], [[i, 0, j], [i, n, j]], [[0, i, j], [n, i, j]]].forEach(function (e) {
        var a = proj(at.apply(null, e[0])), b = proj(at.apply(null, e[1]));
        ctx.globalAlpha = .55; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      });
    }
    // lattice points, far ones first
    var seen = {}, pts = [];
    for (var u = 0; u < n; u++) for (var v = 0; v < n; v++) for (var w = 0; w < n; w++) MN.points(cur.c).forEach(function (q) {
      var key = (u + q[0]) + ',' + (v + q[1]) + ',' + (w + q[2]); if (seen[key]) return; seen[key] = 1;
      var p = proj(at(u + q[0], v + q[1], w + q[2])); p.push(q[3]); pts.push(p);
    });
    pts.sort(function (a, b) { return a[2] - b[2]; });
    var R = Math.max(3.5, Math.min(8, k * .07));
    pts.forEach(function (p) {
      var r = R * (1 + .12 * p[2]);
      ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 6.283);
      if (p[3]) { ctx.fillStyle = col['--bg']; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = col['--ink']; ctx.stroke(); ctx.lineWidth = 1; }
      else { ctx.fillStyle = col['--ink']; ctx.fill(); }
    });
    // the cell vectors a, b, c from the origin
    ctx.fillStyle = col['--muted']; ctx.font = 'italic 16px ' + font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    [['a', [1.18, 0, 0]], ['b', [0, 1.18, 0]], ['c', [0, 0, 1.18]]].forEach(function (L) {
      var p = proj(at(L[1][0], L[1][1], L[1][2])); ctx.globalAlpha = 1; ctx.fillText(L[0], p[0], p[1]);
    });
    ctx.globalAlpha = 1; ctx.font = '13px ' + font; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
    ctx.fillText(cur.id + ' · ' + cur.name, 12, H - 10);
  }
  var last = 0;
  function frame(t) { var dt = last ? Math.min(.05, (t - last) / 1000) : 0; last = t; if (cSpin.checked && !drag) yaw += dt * .25; draw(); requestAnimationFrame(frame); }
  readColors(); resize();
  window.addEventListener('resize', resize);
  window.addEventListener('themechange', readColors);
  document.addEventListener('visibilitychange', function () { last = 0; });
  var ql = new URLSearchParams(location.search).get('lattice'); pickLattice(LAT[ql] ? ql : 'cF');
  requestAnimationFrame(frame);
  if (location.hash) { var t = document.querySelector(location.hash); if (t) t.scrollIntoView(); }
});
