(function () {
  var DEFAULTS = { rate: 260, reg: 120, gasOn: 1 };
  // gas prices are shared with gas-cost.html (its saved values, else its defaults)
  var GAS = { cur: 'CHF', air: 5, o2: 20, he: 80, ean32: 6, tx1845: 60, fee: 4 };
  try { var g = JSON.parse(localStorage.getItem('gue-gas-cost-v1')); if (g) Object.keys(GAS).forEach(function (k) { if (g[k] != null) GAS[k] = g[k]; }); } catch (e) {}

  var MIX = {
    air:    { o2: .21, he: 0 },
    ean32:  { o2: .32, he: 0,   premix: 'ean32' },
    tx3030: { o2: .30, he: .30 },
    tx2135: { o2: .21, he: .35 },
    tx1845: { o2: .18, he: .45, premix: 'tx1845' },
    tx1555: { o2: .15, he: .55 },
    tx1070: { o2: .10, he: .70 },
    ean50:  { o2: .50, he: 0 },
    o2:     { o2: 1,   he: 0 }
  };
  // gas configurations: cylinders [mix, water volume L, fill bar]
  var KIT = {
    none:  { name: 'None',                               cyl: [] },
    air1:  { name: 'Single 12 L, air',                   cyl: [['air', 12, 232]] },
    ean1:  { name: 'Single 12 L, EAN32',                 cyl: [['ean32', 12, 232]] },
    ean2:  { name: 'Twinset 2×12 L, EAN32',              cyl: [['ean32', 24, 232]] },
    tri2:  { name: 'Twinset 2×12 L, 30/30',              cyl: [['tx3030', 24, 232]] },
    cave2: { name: 'Twinset EAN32 + EAN50 stage',        cyl: [['ean32', 24, 232], ['ean50', 11.1, 207]] },
    t1:    { name: 'Twinset 21/35 + EAN50 stage',        cyl: [['tx2135', 24, 232], ['ean50', 11.1, 207]] },
    t2:    { name: 'Twinset 18/45 + EAN50 + O₂ stages',  cyl: [['tx1845', 24, 232], ['ean50', 11.1, 207], ['o2', 11.1, 207]] },
    ccr:   { name: 'CCR 2×3 L: O₂ + 21/35 diluent',      cyl: [['o2', 3, 200], ['tx2135', 3, 200]] },
    ccr3:  { name: 'CCR O₂ + 10/70 dil., 5 stages: 10/70, 15/55, 21/35, EAN50, O₂', cyl: [['o2', 3, 200], ['tx1070', 3, 200], ['tx1070', 11.1, 207], ['tx1555', 11.1, 207], ['tx2135', 11.1, 207], ['ean50', 11.1, 207], ['o2', 11.1, 207]] },
    bl2135: { name: '2× S80 of 21/35, blended',         cyl: [['tx2135', 11.1, 207], ['tx2135', 11.1, 207]] },
    bl1845: { name: '2× S80 of 18/45, blended',         cyl: [['tx1845', 11.1, 207], ['tx1845', 11.1, 207]] }
  };
  // GUE courses: days and minimum open-water dives from gue.com course pages
  var C = [
    ['Primers'],
    ['dry', 'Drysuit Primer', '', 1, 2, 'ean1'],
    ['dbl', 'Doubles Primer', '', 1, 2, 'ean2'],
    ['deep', 'Deep Primer', 'Triox', 2, 4, 'tri2'],
    ['nav', 'Navigation Primer', '', 2, 3, 'ean1'],
    ['resc', 'Rescue Primer', '', 2, 3, 'ean1'],
    ['Foundational'],
    ['bfund', 'Basic Fundamentals', '', 3, 6, 'ean1'],
    ['tpass', 'Tech Pass', 'tech upgrade', 1, 2, 'ean2', '1‡'],
    ['tfund', 'Technical Fundamentals', '', 4, 8, 'ean2'],
    ['Specialty'],
    ['dpv1', 'DPV Diver 1', '', 3, 5, 'ean2'],
    ['doc', 'Documentation Diver', '', 4, 4, 'ean2'],
    ['photo', 'Photogrammetry', '', 4, 3, 'ean2'],
    ['sci', 'Scientific Diver', '', 5, 6, 'ean2'],
    ['blend', 'Gas Blender', '', 1, 0, 'bl2135', null, false, true],
    ['Technical'],
    ['t1', 'Technical Diver Level 1', 'Tech 1', 6, 7, 't1'],
    ['t2', 'Technical Diver Level 2', 'Tech 2', 6, 7, 't2'],
    ['rb80', 'PSCR – RB80', '', 5, 8, 't2'],
    ['t3', 'Technical Diver Level 3', 'Tech 3', 4, 4, 'ccr3'],
    ['Rebreather'],
    ['ccrf', 'CCR Fundamentals', '', 5, 6, 'ccr'],
    ['ccr1', 'CCR Diver Level 1', 'CCR 1', 6, 8, 'ccr'],
    ['ccr2', 'CCR Diver Level 2', 'CCR 2', 6, 7, 'ccr'],
    ['Cave'],
    ['c1', 'Cave Diver Level 1', 'Cave 1', 6, 12, 'ean2'],
    ['c2', 'Cave Diver Level 2', 'Cave 2', 6, 10, 'cave2'],
    ['dpvc', 'DPV Cave', '', 5, 5, 'cave2'],
    ['smc', 'Sidemount Cave Diver', '', 5, 10, 'ean2'],
    ['ccrc', 'CCR Cave Diver', '', 4, 5, 'ccr'],
    ['c3', 'Cave Diver Level 3', 'Cave 3', 4, 4, 'ccr3'],
    ['surv', 'Underwater Cave Survey', '', 5, 5, 'cave2', null, true]
  ];

  var KEY = 'gue-course-cost-v1', S;
  function fresh() {
    var s = Object.assign({}, DEFAULTS, { rows: {} });
    C.forEach(function (c) { if (c.length > 1) s.rows[c[0]] = { n: c[4], kit: c[5], on: false }; });
    return s;
  }
  try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  if (!S || !S.rows) S = fresh();
  C.forEach(function (c) { if (c.length > 1 && !S.rows[c[0]]) S.rows[c[0]] = { n: c[4], kit: c[5], on: false }; });
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function num(v) { v = parseFloat(v); return isFinite(v) && v >= 0 ? v : 0; }
  function money(x) { return GAS.cur + ' ' + Math.round(x).toLocaleString('en').replace(/,/g, ' '); }

  // one fill of one cylinder, as on gas-cost.html: cheaper of blend and premix, plus fill fee
  function fill(c) {
    var m = MIX[c[0]], gas = c[1] * c[2];
    var fAir = Math.max(0, 1 - m.o2 - m.he) / 0.79, fO2 = Math.max(0, m.o2 - 0.21 * fAir);
    var blend = gas * (m.he * GAS.he + fO2 * GAS.o2 + fAir * GAS.air) / 1000;
    if (m.premix && GAS[m.premix] > 0) blend = Math.min(blend, gas * GAS[m.premix] / 1000);
    return blend + GAS.fee;
  }
  function kitCost(k) { return KIT[k].cyl.reduce(function (s, c) { return s + fill(c); }, 0); }

  var opts = Object.keys(KIT).map(function (k) { return '<option value="' + k + '">' + KIT[k].name + '</option>'; }).join('');
  var tbody = document.getElementById('rows');
  C.forEach(function (c) {
    var tr = document.createElement('tr');
    if (c.length === 1) { tr.className = 'group'; tr.innerHTML = '<td colspan="8">' + c[0] + '</td>'; tbody.appendChild(tr); return; }
    tr.id = 'r-' + c[0];
    tr.innerHTML =
      '<td><input type="checkbox" aria-label="Add ' + c[1] + ' to the total"></td>' +
      '<td>' + c[1] + (c[2] ? ' <span class="abbr">' + c[2] + '</span>' : '') + '</td>' +
      '<td class="n">' + (c[6] || c[3]) + '</td>' +
      '<td class="n">' + (c[8] ? '—' : '<input type="number" min="0" step="1" class="qty">' + (c[7] ? '&dagger;' : '')) + '</td>' +
      '<td><select>' + opts + '</select></td>' +
      '<td class="n ins"></td><td class="n gas"></td><td class="n tot"></td>';
    tbody.appendChild(tr);
    var r = S.rows[c[0]], cb = tr.querySelector('[type=checkbox]'), n = tr.querySelector('.qty'), sel = tr.querySelector('select');
    cb.addEventListener('change', function () { r.on = cb.checked; update(); });
    if (n) n.addEventListener('input', function () { r.n = num(n.value); update(); });
    sel.addEventListener('change', function () { r.kit = sel.value; update(); });
  });

  var inputs = document.querySelectorAll('[data-k]'), gasOn = document.getElementById('gasOn');
  inputs.forEach(function (inp) { inp.addEventListener('input', function () { S[inp.dataset.k] = num(inp.value); update(); }); });
  gasOn.addEventListener('change', function () { S.gasOn = +gasOn.value; update(); });
  document.getElementById('reset').addEventListener('click', function () { S = fresh(); fill_(); update(); });

  function fill_() {
    inputs.forEach(function (inp) { inp.value = S[inp.dataset.k]; });
    gasOn.value = String(S.gasOn);
    C.forEach(function (c) {
      if (c.length === 1) return;
      var tr = document.getElementById('r-' + c[0]), r = S.rows[c[0]];
      tr.querySelector('[type=checkbox]').checked = r.on;
      var q = tr.querySelector('.qty'); if (q) q.value = r.n;
      tr.querySelector('select').value = r.kit;
    });
  }

  function update() {
    var total = 0, any = false;
    C.forEach(function (c) {
      if (c.length === 1) return;
      var tr = document.getElementById('r-' + c[0]), r = S.rows[c[0]];
      var ins = c[3] * S.rate + S.reg, gas = S.gasOn ? (c[8] ? 1 : r.n) * kitCost(r.kit) : 0, tot = ins + gas;
      tr.querySelector('.ins').textContent = money(ins);
      tr.querySelector('.gas').textContent = S.gasOn ? money(gas) : '—';
      tr.querySelector('.tot').textContent = money(tot);
      tr.querySelector('select').disabled = !S.gasOn;
      tr.classList.toggle('sel', r.on);
      if (r.on) { total += tot; any = true; }
    });
    document.getElementById('total').textContent = any ? money(total) : '—';
    document.getElementById('gasUsed').innerHTML = S.gasOn
      ? 'Gas prices from <a href="gas-cost.html">the gas page</a>: air ' + GAS.air + ', O₂ ' + GAS.o2 + ', He ' + GAS.he + ' ' + GAS.cur + '/m³, fill fee ' + GAS.cur + ' ' + GAS.fee + ' per cylinder.'
      : 'Gas not included.';
    save();
  }

  fill_();
  update();
})();
