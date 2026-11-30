(function () {
  const canvas = document.getElementById('shell');
  // the shell is drawn with WebGL (depth buffer, no sorting, smooth shading); plain 2D canvas if WebGL is missing
  const gl = canvas.getContext('webgl', { antialias: true, preserveDrawingBuffer: true }) || canvas.getContext('experimental-webgl', { antialias: true, preserveDrawingBuffer: true });   // kept for printing and screenshots
  const ctx = gl ? null : canvas.getContext('2d');
  const TAU = Math.PI * 2;
  let C = themeColors(), W = 0, H = 0;

  // name, W, D, T, aperture stretch, ribs, rib amplitude, colour 1, colour 2, stripes per turn
  const PRESETS = [
    ['Nautilus',     3.0,   0.03, 0.0,  1.15, 0,  0,     '#f3e6cf', '#b5532a', 16],
    ['Ammonite',     2.2,   0.35, 0.0,  1.0,  0,  0,     '#d9b97d', '#7a5428', 11],
    ['Spirula',      2.0,   0.65, 0.0,  1.0,  0,  0,     '#f6f1e4', '#d8cdb4', 0],
    ['Periwinkle',   2.6,   0.12, 1.6,  1.0,  0,  0,     '#6b5a48', '#2b2420', 7],
    ['Turritella',   1.25,  0.10, 5.0,  1.0,  0,  0,     '#c9a273', '#8c5e38', 0],
    ['Mussel',       2000,  0.0,  0.25, 2.2,  0,  0,     '#2c3f78', '#10152c', 0],
    ['Scallop',      30000, 0.0,  0.12, 1.0,  16, 0.05,  '#f0a177', '#c8553d', 0],
    ['Brachiopod',   300,   0.0,  0.0,  1.2,  0,  0,     '#f1e0d0', '#c98e84', 0],
    ['Limpet',       1e6,   -0.45, 2.0, 1.25, 28, 0.025, '#b9b2a2', '#6f6a5e', 0],
    ['Torus',        1.05,  0.88, 0.0,  1.0,  0,  0,     '#7cc4c0', '#2b6f86', 0]
  ];
  const s = { lw: 0, D: 0, T: 0, a: 1, nr: 0, amp: 0, c1: '#d9b97d', c2: '#7a5428', sp: 0 };
  const view = { yaw: -0.6, pitch: 1.05, zoom: 1 };
  const el = id => document.getElementById(id);
  const sel = el('preset');
  PRESETS.forEach((p, i) => sel.add(new Option(p[0], i)));
  sel.add(new Option('Custom', 'custom'));

  let mesh = null;
  function build() {
    const Wv = Math.pow(10, s.lw), lnW = Math.log(Wv);
    const turns = Math.min(12, Math.max(0.3, Math.log(1000) / lnW));
    const nT = Math.max(40, Math.ceil(turns * 56)), nP = 32;
    const kr = (1 - s.D) / (1 + s.D);
    const v = new Float32Array((nT + 1) * nP * 3);
    let k = 0;
    for (let i = 0; i <= nT; i++) {
      const th = -turns * TAU * (1 - i / nT);
      const R = Math.exp(th / TAU * lnW), r = R * kr, zc = -s.T * R;
      const c = Math.cos(th), sn = Math.sin(th);
      for (let j = 0; j < nP; j++) {
        const ph = j / nP * TAU;
        const rr = r * (1 + (s.nr ? s.amp * Math.cos(s.nr * ph) : 0));
        const rho = R + rr * Math.cos(ph);
        v[k++] = rho * c; v[k++] = rho * sn; v[k++] = zc + rr * Math.sin(ph) / s.a;
      }
    }
    // centre / radius for framing
    let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (let i = 0; i < v.length; i += 3) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], v[i + a]); mx[a] = Math.max(mx[a], v[i + a]); }
    const ctr = mn.map((m, a) => (m + mx[a]) / 2);
    let rad = 0;
    for (let i = 0; i < v.length; i += 3) rad = Math.max(rad, Math.hypot(v[i] - ctr[0], v[i + 1] - ctr[1], v[i + 2] - ctr[2]));
    mesh = { v, nT, nP, ctr, rad: rad || 1, w: new Float32Array(v.length), depth: new Float32Array(nT * nP), order: new Uint32Array(nT * nP) };
    for (let i = 0; i < mesh.order.length; i++) mesh.order[i] = i;
    const A = hexToRgb(s.c1), B = hexToRgb(s.c2), col = new Float32Array(nT * nP * 3);
    for (let q = 0; q < nT * nP; q++) {
      const i = Math.floor(q / nP), j = q % nP;
      const stripe = s.sp ? Math.pow(0.5 + 0.5 * Math.cos(i / nT * turns * TAU * s.sp + j / nP * TAU), 3) : 0;
      const f = Math.min(1, 0.6 * stripe + 0.35 * (0.5 + 0.5 * Math.sin(j / nP * TAU)) + 0.25 * (1 - i / nT));
      for (let c = 0; c < 3; c++) col[q * 3 + c] = A[c] + (B[c] - A[c]) * f;
    }
    mesh.col = col;
    if (gl) upload(turns);
  }

  // ---------- WebGL ----------
  let prog = null, buf = null, nIdx = 0;
  function initGL() {
    const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return o; };
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, `
      attribute vec3 aPos; attribute vec3 aNor; attribute vec3 aCol;
      uniform vec4 uRot;   // cos yaw, sin yaw, cos pitch, sin pitch
      uniform vec3 uScale; // x and y scale to clip space, depth scale
      varying vec3 vCol; varying vec3 vNor;
      vec3 rot(vec3 p) {   // same view as before: x right, y depth (away from the viewer), z up
        float x1 = p.x * uRot.x - p.y * uRot.y, y1 = p.x * uRot.y + p.y * uRot.x;
        return vec3(x1, y1 * uRot.z - p.z * uRot.w, y1 * uRot.w + p.z * uRot.z);
      }
      void main() {
        vec3 w = rot(aPos);
        gl_Position = vec4(w.x * uScale.x, w.z * uScale.y, w.y * uScale.z, 1.0);
        vNor = rot(aNor); vCol = aCol;
      }`));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, `
      precision mediump float;
      varying vec3 vCol; varying vec3 vNor;
      uniform float uDark;
      void main() {
        float d = abs(dot(normalize(vNor), normalize(vec3(-0.4, -0.77, 0.5))));   // light from upper left, in front
        float t = 0.18 + 0.82 * min(1.0, d);
        float f = uDark > 0.5 ? 0.15 + 0.85 * t : 0.5 + 0.5 * t;
        gl_FragColor = vec4(vCol * f / 255.0, 1.0);
      }`));
    gl.linkProgram(prog);
    buf = { pos: gl.createBuffer(), nor: gl.createBuffer(), col: gl.createBuffer(), idx: gl.createBuffer() };
    gl.enable(gl.DEPTH_TEST);
  }
  function upload(turns) {
    if (!prog) initGL();
    const { v, nT, nP, ctr } = mesh, nV = (nT + 1) * nP;
    const pos = new Float32Array(nV * 3), nor = new Float32Array(nV * 3), col = new Float32Array(nV * 3);
    const A = hexToRgb(s.c1), B = hexToRgb(s.c2);
    const at = (i, j, a) => v[((Math.max(0, Math.min(nT, i))) * nP + ((j + nP) % nP)) * 3 + a];
    for (let i = 0; i <= nT; i++) for (let j = 0; j < nP; j++) {
      const k = (i * nP + j) * 3;
      for (let a = 0; a < 3; a++) pos[k + a] = v[k + a] - ctr[a];
      const tx = at(i + 1, j, 0) - at(i - 1, j, 0), ty = at(i + 1, j, 1) - at(i - 1, j, 1), tz = at(i + 1, j, 2) - at(i - 1, j, 2);
      const ux = at(i, j + 1, 0) - at(i, j - 1, 0), uy = at(i, j + 1, 1) - at(i, j - 1, 1), uz = at(i, j + 1, 2) - at(i, j - 1, 2);
      nor[k] = ty * uz - tz * uy; nor[k + 1] = tz * ux - tx * uz; nor[k + 2] = tx * uy - ty * ux;
      const stripe = s.sp ? Math.pow(0.5 + 0.5 * Math.cos(i / nT * turns * TAU * s.sp + j / nP * TAU), 3) : 0;
      const fc = Math.min(1, 0.6 * stripe + 0.35 * (0.5 + 0.5 * Math.sin(j / nP * TAU)) + 0.25 * (1 - i / nT));
      for (let c = 0; c < 3; c++) col[k + c] = A[c] + (B[c] - A[c]) * fc;
    }
    const idx = new Uint16Array(nT * nP * 6); let m = 0;
    for (let i = 0; i < nT; i++) for (let j = 0; j < nP; j++) {
      const a = i * nP + j, b = i * nP + (j + 1) % nP, c = (i + 1) * nP + (j + 1) % nP, d = (i + 1) * nP + j;
      idx[m++] = a; idx[m++] = b; idx[m++] = c; idx[m++] = a; idx[m++] = c; idx[m++] = d;
    }
    nIdx = m;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf.pos); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf.nor); gl.bufferData(gl.ARRAY_BUFFER, nor, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf.col); gl.bufferData(gl.ARRAY_BUFFER, col, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf.idx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  }
  function drawGL() {
    C = themeColors();
    const bg = hexToRgb(C.bg);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(bg[0] / 255, bg[1] / 255, bg[2] / 255, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(prog);
    const sc = Math.min(W, H) * 0.46 / mesh.rad * view.zoom;
    gl.uniform4f(gl.getUniformLocation(prog, 'uRot'), Math.cos(view.yaw), Math.sin(view.yaw), Math.cos(view.pitch), Math.sin(view.pitch));
    gl.uniform3f(gl.getUniformLocation(prog, 'uScale'), sc * 2 / W, sc * 2 / H, 1 / (mesh.rad * 1.05));
    gl.uniform1f(gl.getUniformLocation(prog, 'uDark'), C.dark ? 1 : 0);
    [['aPos', buf.pos], ['aNor', buf.nor], ['aCol', buf.col]].forEach(([n, b]) => {
      const loc = gl.getAttribLocation(prog, n); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0);
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf.idx);
    gl.drawElements(gl.TRIANGLES, nIdx, gl.UNSIGNED_SHORT, 0);
  }

  function draw() {
    if (!mesh || W <= 0) return;
    if (gl) return drawGL();
    C = themeColors();
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
    const { v, w, nT, nP, ctr, rad, depth, order } = mesh;
    const cy = Math.cos(view.yaw), sy = Math.sin(view.yaw), cp = Math.cos(view.pitch), sp = Math.sin(view.pitch);
    const sc = Math.min(W, H) * 0.46 / rad * view.zoom;
    for (let i = 0; i < v.length; i += 3) {
      const x = v[i] - ctr[0], y = v[i + 1] - ctr[1], z = v[i + 2] - ctr[2];
      const x1 = x * cy - y * sy, y1 = x * sy + y * cy;
      w[i] = x1; w[i + 1] = y1 * cp - z * sp; w[i + 2] = y1 * sp + z * cp; // x right, y = depth (away from viewer), z = screen up
    }
    const quad = q => { const i = Math.floor(q / nP), j = q % nP, j2 = (j + 1) % nP;
      return [(i * nP + j) * 3, (i * nP + j2) * 3, ((i + 1) * nP + j2) * 3, ((i + 1) * nP + j) * 3]; };
    for (let q = 0; q < depth.length; q++) {
      const a = quad(q); depth[q] = w[a[0] + 1] + w[a[1] + 1] + w[a[2] + 1] + w[a[3] + 1];
    }
    // painter's algorithm: far (large view-depth w[1]) first
    const ord = Array.from(order).sort((p, q) => depth[q] - depth[p]);
    const cx = W / 2, cyc = H / 2;
    ctx.lineWidth = 0.6; ctx.lineJoin = 'round';
    for (const q of ord) {
      const a = quad(q);
      const ux = w[a[1]] - w[a[0]], uy = w[a[1] + 1] - w[a[0] + 1], uz = w[a[1] + 2] - w[a[0] + 2];
      const vx = w[a[3]] - w[a[0]], vy = w[a[3] + 1] - w[a[0] + 1], vz = w[a[3] + 2] - w[a[0] + 2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const nl = Math.hypot(nx, ny, nz) || 1;
      // light from upper-left, in front
      const d = Math.abs((-0.4 * nx - 0.77 * ny + 0.5 * nz) / nl);
      const t = Math.round((0.18 + 0.82 * Math.min(1, d)) * 24) / 24;
      const f = C.dark ? 0.15 + 0.85 * t : 0.5 + 0.5 * t, k = q * 3, cl = mesh.col;
      const col = 'rgb(' + Math.round(cl[k] * f) + ',' + Math.round(cl[k + 1] * f) + ',' + Math.round(cl[k + 2] * f) + ')';
      ctx.fillStyle = col; ctx.strokeStyle = col;
      ctx.beginPath();
      for (let m = 0; m < 4; m++) {
        const X = cx + w[a[m]] * sc, Y = cyc - w[a[m] + 2] * sc;
        m ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
  let raf = 0;
  const redraw = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { draw(); drawCube(); }); };
  const redrawShell = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); };   // turning or zooming the shell leaves the cube as it is

  // ---------- morphospace cube ----------
  const cc = el('cube'), cx2 = cc.getContext('2d');
  const cv = { yaw: -0.7, pitch: 1.1 };
  let CW = 0, CH = 0, cpts = [];
  const LW0 = 0.02, LW1 = 6, D0 = -0.6, D1 = 0.95, T1 = 6;
  const toCube = (lw, D, T) => [(lw - LW0) / (LW1 - LW0) * 2 - 1, (D - D0) / (D1 - D0) * 2 - 1, T / T1 * 2 - 1]; // x: W, y: D, z: T (up)
  function proj(p) {
    const cy = Math.cos(cv.yaw), sy = Math.sin(cv.yaw), cp = Math.cos(cv.pitch), sp = Math.sin(cv.pitch);
    const x1 = p[0] * cy - p[1] * sy, y1 = p[0] * sy + p[1] * cy;
    const sc = Math.min(CW * 0.19, CH * 0.27);
    return [CW / 2 + x1 * sc, CH / 2 - (y1 * sp + p[2] * cp) * sc, y1 * cp - p[2] * sp];
  }
  function drawCube() {
    if (CW <= 0) return;
    C = themeColors();
    cx2.fillStyle = C.bg; cx2.fillRect(0, 0, CW, CH);
    const corner = i => [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1];
    const line = (a, b, style, w, dash) => {
      const A = proj(a), B = proj(b);
      cx2.strokeStyle = style; cx2.lineWidth = w; cx2.setLineDash(dash || []);
      cx2.beginPath(); cx2.moveTo(A[0], A[1]); cx2.lineTo(B[0], B[1]); cx2.stroke(); cx2.setLineDash([]);
    };
    // floor grid
    for (let k = -1; k <= 1; k += 0.5) { line([k, -1, -1], [k, 1, -1], C.grid, 1); line([-1, k, -1], [1, k, -1], C.grid, 1); }
    for (let i = 0; i < 8; i++) for (let b = 0; b < 3; b++) if (!(i & (1 << b))) line(corner(i), corner(i | (1 << b)), C.gridStrong, 1);
    // axis labels
    cx2.fillStyle = C.muted; cx2.font = 'italic 15px ' + getComputedStyle(document.body).fontFamily; cx2.textAlign = 'center'; cx2.textBaseline = 'middle';
    const lab = (p, txt) => { const q = proj(p); cx2.fillText(txt, q[0], q[1]); };
    lab([0, -1.28, -1.04], 'W  (log)'); lab([-1, -1.12, -1.04], '1'); lab([1, -1.12, -1.04], '10⁶');
    lab([1.32, 0, -1.04], 'D'); lab([1.14, -1, -1.04], '−0.6'); lab([1.14, 1, -1.04], '0.95');
    lab([-1.2, -1.2, 0], 'T'); lab([-1.2, -1.2, -1], '0'); lab([-1.2, -1.2, 1], '6');
    // D = 1/W curtain (whorls touch)
    {
      const n = 60, lw0 = Math.log10(1 / D1), bot = [], top = [];
      for (let i = 0; i <= n; i++) { const lw = lw0 + (LW1 - lw0) * i / n, D = Math.pow(10, -lw), c = toCube(lw, D, 0); bot.push(proj([c[0], c[1], -1])); top.push(proj([c[0], c[1], 1])); }
      cx2.fillStyle = 'rgba(255,158,64,0.10)'; cx2.beginPath();
      bot.forEach((q, i) => i ? cx2.lineTo(q[0], q[1]) : cx2.moveTo(q[0], q[1]));
      for (let i = n; i >= 0; i--) cx2.lineTo(top[i][0], top[i][1]);
      cx2.closePath(); cx2.fill();
      cx2.strokeStyle = '#e08a2e'; cx2.lineWidth = 1.4;
      [bot, top].forEach(a => { cx2.beginPath(); a.forEach((q, i) => i ? cx2.lineTo(q[0], q[1]) : cx2.moveTo(q[0], q[1])); cx2.stroke(); });
    }
    // occupied regions: dot clouds
    const dots = [];
    REGIONS.forEach(R => R.pts.forEach(c => { const q = proj(c); dots.push([q[0], q[1], q[2], R.col]); }));
    dots.sort((a, b) => b[2] - a[2]);
    cx2.globalAlpha = 0.5;
    for (const d of dots) { cx2.fillStyle = d[3]; cx2.beginPath(); cx2.arc(d[0], d[1], 2.6, 0, TAU); cx2.fill(); }
    cx2.globalAlpha = 1;
    // points
    cpts = PRESETS.map((p, i) => { const c = toCube(Math.log10(p[1]), p[2], p[3]); return { i, c, q: proj(c), f: proj([c[0], c[1], -1]) }; });
    const cur = toCube(s.lw, s.D, s.T), cq = proj(cur), cf = proj([cur[0], cur[1], -1]);
    const items = cpts.map(o => ({ z: o.q[2], o })).concat([{ z: cq[2], cur: true }]).sort((a, b) => b.z - a.z);
    cx2.textAlign = 'left'; cx2.font = '14px ' + getComputedStyle(document.body).fontFamily;
    for (const it of items) {
      if (it.cur) {
        cx2.strokeStyle = C.red; cx2.setLineDash([2, 3]); cx2.beginPath(); cx2.moveTo(cq[0], cq[1]); cx2.lineTo(cf[0], cf[1]); cx2.stroke(); cx2.setLineDash([]);
        cx2.fillStyle = C.red; cx2.beginPath(); cx2.arc(cq[0], cq[1], 6, 0, TAU); cx2.fill();
      } else {
        const o = it.o;
        cx2.strokeStyle = C.gridStrong; cx2.setLineDash([2, 3]); cx2.beginPath(); cx2.moveTo(o.q[0], o.q[1]); cx2.lineTo(o.f[0], o.f[1]); cx2.stroke(); cx2.setLineDash([]);
        cx2.fillStyle = PRESETS[o.i][7]; cx2.strokeStyle = PRESETS[o.i][8]; cx2.lineWidth = 1.5; cx2.beginPath(); cx2.arc(o.q[0], o.q[1], 5, 0, TAU); cx2.fill(); cx2.stroke();
        cx2.fillStyle = C.ink; cx2.fillText(PRESETS[o.i][0], o.q[0] + 8, o.q[1] - 6);
      }
    }
    cx2.font = 'bold 14px ' + getComputedStyle(document.body).fontFamily; cx2.textAlign = 'center';
    REGIONS.forEach(R => { const q = proj(R.labelAt); cx2.lineWidth = 4; cx2.strokeStyle = C.bg; cx2.strokeText(R.name, q[0], q[1]); cx2.fillStyle = C.ink; cx2.fillText(R.name, q[0], q[1]); });
    const R = inRegion(s.lw, s.D, s.T), over = s.D > 1 / Math.pow(10, s.lw);
    el('zoneRead').innerHTML = '<b style="color:var(--ink);font-weight:normal">' + (R ? R.name.replace(' *', '') : 'Empty region') + '</b> &mdash; '
      + (R ? (R.sub || R.name.toLowerCase().replace(' *', '')) + (R.note ? ' (' + R.note + ')' : '') : 'no known shell lives here') + ' &middot; ' + (over ? 'whorls overlap' : 'whorls do not overlap');
  }
  // families: centre [log10 W, D, T] and semi-axes of an ellipsoidal cloud (zones after Raup 1966, approximate)
  const REGIONS = [
    { name: 'Brachiopods',        col: '#b39ddb', ce: [2.8, 0.05, 0],    r: [1.6, 0.2, 0.12] },
    { name: 'Limpets *',          col: '#ff8a65', ce: [5, -0.45, 2.1],   r: [1.2, 0.18, 0.7], note: 'not in Raup’s model' },
    { name: 'Bivalves',           col: '#5fd0c4', ce: [3.3, 0.2, 0.6],   r: [2.0, 0.4, 1.0] },
    { name: 'Ammonoids',          col: '#f4c35a', ce: [0.45, 0.25, 0],   r: [0.32, 0.4, 0.35], sub: 'planispiral cephalopods' },
    { name: 'Turreted gastropods', col: '#90caf9', ce: [0.45, 0.25, 2.8], r: [0.6, 0.45, 3.4] }
  ];
  const inRegion = (lw, D, T) => REGIONS.find(R => ((lw - R.ce[0]) / R.r[0]) ** 2 + ((D - R.ce[1]) / R.r[1]) ** 2 + ((T - R.ce[2]) / R.r[2]) ** 2 <= 1);
  (function () { // deterministic point clouds, clipped to the cube
    let sd = 7; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;
    REGIONS.forEach(R => {
      R.pts = [];
      for (let tries = 0; R.pts.length < 420 && tries < 20000; tries++) {
        const u = [rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1];
        if (u[0] ** 2 + u[1] ** 2 + u[2] ** 2 > 1) continue;
        const lw = R.ce[0] + u[0] * R.r[0], D = R.ce[1] + u[1] * R.r[1], T = R.ce[2] + u[2] * R.r[2];
        if (lw < LW0 || lw > LW1 || D < D0 || D > D1 || T < 0 || T > T1) continue;
        R.pts.push(toCube(lw, D, T));
      }
      const top = Math.min(T1, R.ce[2] + R.r[2]);
      R.labelAt = toCube(R.ce[0], R.ce[1], top); R.labelAt[2] += 0.1;
    });
    el('zoneLegend').innerHTML = REGIONS.map(R => '<div class="legend-item"><span class="swatch" style="background:' + R.col + '"></span>' + R.name + '</div>').join('')
      + '<div class="legend-item"><span class="line-swatch" style="background:#ff9e40"></span>D = 1/W <span class="limits">whorls touch</span></div>'
      + '<div class="legend-item"><span class="swatch" style="background:var(--c-red)"></span>current shell</div>';
  })();
  let cdrag = null, cmoved = 0;
  cc.style.touchAction = 'none'; cc.style.cursor = 'grab';
  cc.addEventListener('pointerdown', e => { cdrag = { x: e.clientX, y: e.clientY }; cmoved = 0; cc.setPointerCapture(e.pointerId); cc.style.cursor = 'grabbing'; });
  cc.addEventListener('pointermove', e => {
    if (!cdrag) return;
    const dx = e.clientX - cdrag.x, dy = e.clientY - cdrag.y; cmoved += Math.abs(dx) + Math.abs(dy);
    cv.yaw += dx * 0.01; cv.pitch = Math.max(0, Math.min(Math.PI, cv.pitch - dy * 0.01));
    cdrag = { x: e.clientX, y: e.clientY }; drawCube();
  });
  cc.addEventListener('pointerup', e => {
    cdrag = null; cc.style.cursor = 'grab';
    if (cmoved > 4) return;
    const r = cc.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    let best = null, bd = 18;
    cpts.forEach(o => { const d = Math.hypot(o.q[0] - mx, o.q[1] - my); if (d < bd) { bd = d; best = o; } });
    if (best) apply(best.i);
  });
  cc.addEventListener('pointercancel', () => { cdrag = null; cc.style.cursor = 'grab'; });
  cc.addEventListener('dblclick', () => { cv.yaw = -0.7; cv.pitch = 1.1; drawCube(); });

  function sync() {
    el('sW').value = s.lw; el('sD').value = s.D; el('sT').value = s.T; el('sA').value = s.a;
    const w = Math.pow(10, s.lw);
    el('vW').innerHTML = w < 100 ? w.toFixed(2) : w.toExponential(1).replace(/e\+(\d+)/, ' &times; 10<sup>$1</sup>');
    el('vD').textContent = s.D.toFixed(2); el('vT').textContent = s.T.toFixed(2); el('vA').textContent = s.a.toFixed(2);
  }
  function apply(i) {
    const p = PRESETS[i];
    s.lw = Math.log10(p[1]); s.D = p[2]; s.T = p[3]; s.a = p[4]; s.nr = p[5]; s.amp = p[6]; s.c1 = p[7]; s.c2 = p[8]; s.sp = p[9];
    sel.value = i; sync(); build(); redraw();
  }
  sel.addEventListener('change', () => { if (sel.value !== 'custom') apply(+sel.value); });
  [['sW', 'lw'], ['sD', 'D'], ['sT', 'T'], ['sA', 'a']].forEach(([id, key]) =>
    el(id).addEventListener('input', e => { s[key] = parseFloat(e.target.value); sel.value = 'custom'; sync(); build(); redraw(); }));

  // view interaction
  let drag = null;
  canvas.style.touchAction = 'none'; canvas.style.cursor = 'grab';
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing'; });
  canvas.addEventListener('pointermove', e => {
    if (!drag) return;
    view.yaw += (e.clientX - drag.x) * 0.01;
    view.pitch = Math.max(0, Math.min(Math.PI, view.pitch - (e.clientY - drag.y) * 0.01));
    drag = { x: e.clientX, y: e.clientY }; redrawShell();
  });
  const end = () => { drag = null; canvas.style.cursor = 'grab'; };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('wheel', e => { e.preventDefault(); view.zoom = Math.max(0.3, Math.min(5, view.zoom * Math.exp(-e.deltaY * 0.001))); redrawShell(); }, { passive: false });
  canvas.addEventListener('dblclick', () => { view.yaw = -0.6; view.pitch = 1.05; view.zoom = 1; redrawShell(); });

  function resize() {
    const r = canvas.getBoundingClientRect(); W = r.width; H = r.height;
    if (W <= 0 || H <= 0) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = W * dpr; canvas.height = H * dpr; if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
    const r2 = cc.getBoundingClientRect(); CW = r2.width; CH = r2.height;
    if (CW > 0) { cc.width = CW * dpr; cc.height = CH * dpr; cx2.setTransform(dpr, 0, 0, dpr, 0, 0); drawCube(); }
  }
  window.addEventListener('resize', resize);
  window.addEventListener('themechange', () => { redraw(); });
  apply(1); resize();
})();
