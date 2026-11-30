(function () { // zoom and move the figure like a picture
  var svg = document.getElementById('sgchart'), vb = svg.viewBox.baseVal, W = vb.width, H = vb.height;
  var v = { x: 0, y: 0, w: W, h: H }, drag = null, pts = {}, pinch = null;
  function set() {
    v.w = Math.min(W, Math.max(W / 8, v.w)); v.h = v.w * H / W;
    v.x = Math.min(W - v.w, Math.max(0, v.x)); v.y = Math.min(H - v.h, Math.max(0, v.y));
    svg.setAttribute('viewBox', v.x + ' ' + v.y + ' ' + v.w + ' ' + v.h);
  }
  function pt(ev) { var r = svg.getBoundingClientRect(); return { x: v.x + (ev.clientX - r.left) / r.width * v.w, y: v.y + (ev.clientY - r.top) / r.height * v.h, k: v.w / r.width }; }
  function zoom(f, p) { v.x = p.x - (p.x - v.x) * f; v.y = p.y - (p.y - v.y) * f; v.w *= f; set(); }
  svg.addEventListener('wheel', function (ev) {
    var f = Math.exp(ev.deltaY * .0015);
    if (f > 1 && v.w >= W) return;                         // fully zoomed out: let the page scroll
    ev.preventDefault(); zoom(f, pt(ev));
  }, { passive: false });
  svg.addEventListener('pointerdown', function (ev) {
    svg.setPointerCapture(ev.pointerId); pts[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
    var ids = Object.keys(pts);
    if (ids.length === 2) { var a = pts[ids[0]], b = pts[ids[1]]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, w: v.w }; drag = null; }
    else { drag = { x: ev.clientX, y: ev.clientY }; svg.classList.add('drag'); }
  });
  svg.addEventListener('pointermove', function (ev) {
    if (!pts[ev.pointerId]) return;
    pts[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
    var ids = Object.keys(pts), k = v.w / svg.getBoundingClientRect().width;
    if (pinch && ids.length === 2) {
      var a = pts[ids[0]], b = pts[ids[1]], r = svg.getBoundingClientRect();
      var c = { x: v.x + ((a.x + b.x) / 2 - r.left) / r.width * v.w, y: v.y + ((a.y + b.y) / 2 - r.top) / r.height * v.h };
      zoom(pinch.w * pinch.d / (Math.hypot(a.x - b.x, a.y - b.y) || 1) / v.w, c);
    } else if (drag) {
      v.x -= (ev.clientX - drag.x) * k; v.y -= (ev.clientY - drag.y) * k; drag = { x: ev.clientX, y: ev.clientY }; set();
    }
  });
  function up(ev) { delete pts[ev.pointerId]; pinch = null; drag = null; svg.classList.remove('drag'); }
  svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
  svg.addEventListener('dblclick', function () { v = { x: 0, y: 0, w: W, h: H }; set(); });
})();
