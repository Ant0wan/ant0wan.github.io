(function () {
  var PRESETS = {
    tiefenstein: { air: 5, o2: 20, he: 80, ean32: 6, tx1845: 60, fee: 4 },
    divefactory: { air: 3.5, o2: 20, he: 80, ean32: 3.5, tx1845: 0, fee: 0 }
  };
  var DEFAULTS = Object.assign({ cur: 'CHF', ppBottom: 1.2, ppDeco: 1.6 }, PRESETS.tiefenstein);

  // GUE standard mixes. V, P = default cylinder (L water volume, bar).
  var MIXES = [
    { id: 'ean32', name: 'EAN32',      o2: .32, he: 0,   role: 'bottom', V: 24,   P: 232, premix: 'ean32', qty: 1 },
    { id: 'tx3030', name: 'Trimix 30/30', o2: .30, he: .30, role: 'bottom', V: 24, P: 232 },
    { id: 'tx2135', name: 'Trimix 21/35', o2: .21, he: .35, role: 'bottom', V: 24, P: 232 },
    { id: 'tx1845', name: 'Trimix 18/45', o2: .18, he: .45, role: 'bottom', V: 24, P: 232, premix: 'tx1845' },
    { id: 'tx1555', name: 'Trimix 15/55', o2: .15, he: .55, role: 'bottom', V: 24, P: 232 },
    { id: 'tx1265', name: 'Trimix 12/65', o2: .12, he: .65, role: 'bottom', V: 24, P: 232 },
    { id: 'tx1070', name: 'Trimix 10/70', o2: .10, he: .70, role: 'bottom', V: 24, P: 232 },
    { id: 'ean50', name: 'EAN50',      o2: .50, he: 0,   role: 'deco',   V: 11.1, P: 207 },
    { id: 'o2',    name: 'Oxygen',     o2: 1,   he: 0,   role: 'deco',   V: 11.1, P: 207 }
  ];
  var KEY = 'gue-gas-cost-v1';
  var S;
  function fresh() {
    var s = Object.assign({}, DEFAULTS, { rows: {} });
    MIXES.forEach(function (m) { s.rows[m.id] = { V: m.V, P: m.P, qty: m.qty || 0 }; });
    return s;
  }
  try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  if (!S || !S.rows) S = fresh();
  MIXES.forEach(function (m) { if (!S.rows[m.id]) S.rows[m.id] = { V: m.V, P: m.P, qty: 0 }; });
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

  function num(v) { v = parseFloat(v); return isFinite(v) && v >= 0 ? v : 0; }
  function money(x) { return S.cur + ' ' + x.toFixed(2); }
  function L(x) { return Math.round(x).toLocaleString('en').replace(/,/g, ' '); }

  var tbody = document.getElementById('rows');
  MIXES.forEach(function (m) {
    var tr = document.createElement('tr'); tr.id = 'r-' + m.id;
    if (m.role === 'deco' && !tbody.querySelector('.deco')) tr.className = 'deco first-deco';
    tr.innerHTML =
      '<td>' + m.name + ' <span class="role">' + m.role + '</span></td>' +
      '<td class="n">' + Math.round(m.o2 * 100) + '/' + Math.round(m.he * 100) + '</td>' +
      '<td class="n mod"></td><td class="n end"></td>' +
      '<td class="n"><input data-r="V" type="number" min="0" step="0.1"></td>' +
      '<td class="n"><input data-r="P" type="number" min="0" step="1"></td>' +
      '<td class="n lit"></td>' +
      '<td class="n blend"></td><td class="n pre"></td>' +
      '<td class="n"><input data-r="qty" type="number" min="0" step="1" class="qty"></td>';
    tbody.appendChild(tr);
    tr.querySelectorAll('input').forEach(function (inp) {
      inp.value = S.rows[m.id][inp.dataset.r];
      inp.addEventListener('input', function () { S.rows[m.id][inp.dataset.r] = num(inp.value); update(); });
    });
  });

  var priceInputs = document.querySelectorAll('[data-k]');
  var PRICE_KEYS = Object.keys(PRESETS.tiefenstein);
  function snapshot() { var o = {}; PRICE_KEYS.forEach(function (k) { o[k] = S[k]; }); return o; }
  if (!S.custom) S.custom = snapshot();
  function syncPreset() {
    var sel = '';
    Object.keys(PRESETS).forEach(function (k) {
      if (Object.keys(PRESETS[k]).every(function (f) { return S[f] === PRESETS[k][f]; })) sel = sel || k;
    });
    document.getElementById('preset').value = sel || 'custom';
  }
  function fillControls() {
    syncPreset();
    priceInputs.forEach(function (inp) { inp.value = S[inp.dataset.k]; });
    document.getElementById('cur').value = S.cur;
    MIXES.forEach(function (m) {
      document.querySelectorAll('#r-' + m.id + ' input').forEach(function (inp) { inp.value = S.rows[m.id][inp.dataset.r]; });
    });
  }
  priceInputs.forEach(function (inp) {
    inp.addEventListener('input', function () { S[inp.dataset.k] = num(inp.value);
      // a price typed by the user becomes the Custom preset
      if (PRICE_KEYS.indexOf(inp.dataset.k) >= 0) { S.custom = snapshot(); S.customTyped = true; }
      syncPreset(); update(); });
  });
  document.getElementById('cur').addEventListener('input', function (e) { S.cur = e.target.value || ''; update(); });
  document.getElementById('preset').addEventListener('change', function (e) {
    var v = e.target.value, p;
    if (v === 'custom') p = S.custom;
    else {
      // until the user types a price, Custom remembers the last values they had selected
      if (!S.customTyped) S.custom = snapshot();
      p = PRESETS[v];
    }
    if (!p) return;
    Object.assign(S, p); fillControls(); e.target.value = v; update();
  });
  document.getElementById('reset').addEventListener('click', function () {
    S = fresh(); S.custom = snapshot(); fillControls(); update();
  });

  function update() {
    var total = 0, any = false;
    MIXES.forEach(function (m) {
      var r = S.rows[m.id], tr = document.getElementById('r-' + m.id);
      var gas = r.V * r.P;                               // surface litres
      var fN2 = Math.max(0, 1 - m.o2 - m.he);
      var fAir = fN2 / 0.79;
      var fO2add = Math.max(0, m.o2 - 0.21 * fAir);
      var he = gas * m.he, ox = gas * fO2add, air = gas * fAir;
      var blend = (he * S.he + ox * S.o2 + air * S.air) / 1000 + (gas > 0 ? S.fee : 0);
      var pre = m.premix && S[m.premix] > 0 ? gas * S[m.premix] / 1000 + (gas > 0 ? S.fee : 0) : null;
      var pp = m.role === 'deco' ? S.ppDeco : S.ppBottom;
      var mod = Math.max(0, (pp / m.o2 - 1) * 10);
      var end = Math.max(0, (mod + 10) * (1 - m.he) - 10);
      tr.querySelector('.mod').textContent = mod.toFixed(0) + ' m';
      tr.querySelector('.end').textContent = end.toFixed(0) + ' m';
      tr.querySelector('.lit').textContent = L(he) + ' / ' + L(ox) + ' / ' + L(air);
      var b = tr.querySelector('.blend'), p = tr.querySelector('.pre');
      b.textContent = money(blend);
      p.textContent = pre == null ? '—' : money(pre);
      var best = pre != null && pre < blend ? pre : blend;
      b.classList.toggle('best', pre != null && blend <= pre);
      p.classList.toggle('best', pre != null && pre < blend);
      if (r.qty > 0) { total += best * r.qty; any = true; }
      tr.classList.toggle('sel', r.qty > 0);
    });
    document.getElementById('total').textContent = any ? money(total) : '—';
    save();
  }

  fillControls();
  update();
})();
