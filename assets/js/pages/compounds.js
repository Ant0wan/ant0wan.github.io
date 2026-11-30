document.addEventListener('DOMContentLoaded', function () {
  var CP = window.Compounds, E = window.PERIODIC_ELEMENTS;
  if (!CP || !E) return;
  var Z = {}; E.forEach(function (e) { Z[e.sym] = e.z; });
  var SECTIONS = [
    ['cation', 'Cations', 'Positive ions: an atom or a group of atoms that has lost one or more electrons. Metals give monatomic cations; ammonium and hydronium are the common polyatomic ones; in a complex ion, molecules (ligands) are bound around a metal ion.'],
    ['anion', 'Anions', 'Negative ions: an atom or a group of atoms that has gained one or more electrons. Nonmetals give monatomic anions; most polyatomic anions are oxoanions, a central atom bound to oxygens, whose names end in <i>-ate</i> or, with one oxygen less, <i>-ite</i>.'],
    ['molecule', 'Molecules', 'Neutral groups of atoms held together by covalent bonds, outside organic chemistry: the elements that exist as molecules, and simple molecular compounds of the nonmetals.'],
    ['organic', 'Organic Molecules', 'The compounds of carbon, bound to hydrogen and to oxygen, nitrogen, sulfur, phosphorus or the halogens: fuels and solvents, sugars and amino acids, drugs and the molecules of life.'],
    ['acid', 'Acids', 'Proton donors (Brønsted). The acid constant <i>K</i><sub>a</sub> measures how far an acid gives its proton to water, and p<i>K</i><sub>a</sub> = −log <i>K</i><sub>a</sub>: the lower it is, the stronger the acid. A strong acid gives up its proton completely; a polyprotic acid has one p<i>K</i><sub>a</sub> per proton.'],
    ['base', 'Bases', 'Proton acceptors. The hydroxides of the alkali and alkaline-earth metals are strong bases, fully dissociated; ammonia and the amines are weak, with p<i>K</i><sub>b</sub> = 14 − p<i>K</i><sub>a</sub> of their conjugate acid; amphoteric hydroxides dissolve in acids and in bases alike.'],
    ['oxide', 'Oxides', 'Compounds of an element with oxygen. The oxides of nonmetals are acidic (with water they give acids), those of metals basic, those of the elements in between amphoteric; a few, such as CO, NO and N<sub>2</sub>O, are neutral.'],
    ['salt', 'Salts', 'Ionic compounds of a cation and an anion, as formed when an acid neutralises a base, with their solubility in water. Hydrates hold water molecules in their crystal, written after a middle dot.']
  ];
  var toc = document.getElementById('toc'), host = document.getElementById('sections');
  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  function fig(c) {
    var t = esc(c.fig).replace(/pK([ab])/g, 'p<i>K</i><sub>$1</sub>');
    if (c.cat === 'oxide') return '';   // its character is already in its kind
    if (c.cat === 'base' && /^(strong|weak|amphoteric)/.test(c.fig)) return t.replace(/^(strong|weak|amphoteric)( · )?/, '');
    if (c.cat === 'acid') return t.replace(/^strong · /, '');
    return t;
  }
  function composition(c) {
    var n = CP.count(c.f), m = CP.molarMass(c.f), syms = Object.keys(n);
    if (syms.length < 2 || !m) return '';
    return syms.map(function (s) {
      var p = 100 * n[s] * CP.MASS[s] / m;
      return '<a href="element.html?z=' + Z[s] + '">' + s + '</a> ' + (p < 1 ? p.toFixed(2) : p.toFixed(1)) + ' %';
    }).join(' · ');
  }
  function card(c) {
    var m = CP.molarMass(c.f), f = fig(c);
    var d = document.createElement('div'); d.className = 'cp';
    d.innerHTML = '<span class="k">' + esc(c.kind) + '</span><span class="f">' + CP.html(c.f) + '</span><span class="nm">' + esc(c.name) + '</span>' +
      '<span class="m"><i>M</i> = ' + m.toFixed(m < 10 ? 3 : 2) + ' g·mol<sup>−1</sup></span>' + (f ? '<span class="fig">' + f + '</span>' : '') +
      (c.note ? '<span class="note">' + esc(c.note) + '</span>' : '') + '<span class="comp">' + composition(c) + '</span>';
    d.dataset.q = (c.f.replace(/[\^\[\]]/g, '') + ' ' + c.name + ' ' + c.note + ' ' + c.kind + ' ' + c.fig).toLowerCase();
    return d;
  }
  var blocks = SECTIONS.map(function (s, i) {
    var items = CP.list.filter(function (c) { return c.cat === s[0]; }), no = '2.2.2.' + (i + 1);
    toc.insertAdjacentHTML('beforeend', '<li><span class="num">' + no + '</span><span><a href="#' + s[0] + '">' + s[1] + '</a><span class="desc">' + items.length + ' species</span></span></li>');
    var sec = document.createElement('section'); sec.id = s[0];
    sec.innerHTML = '<h2 class="section"><span class="no">' + no + '</span>' + s[1] + '</h2><p class="cp-intro">' + s[2] + '</p>';
    var grid = document.createElement('div'); grid.className = 'cp-grid';
    items.forEach(function (c) { grid.appendChild(card(c)); });
    sec.appendChild(grid); host.appendChild(sec);
    return sec;
  });
  var q = document.getElementById('q'), count = document.getElementById('count'), empty = document.getElementById('empty');
  function filter() {
    var t = q.value.trim().toLowerCase(), shown = 0;
    blocks.forEach(function (sec) {
      var n = 0;
      [].forEach.call(sec.querySelectorAll('.cp'), function (d) { var ok = !t || d.dataset.q.indexOf(t) >= 0; d.hidden = !ok; if (ok) n++; });
      sec.hidden = !n; shown += n;
    });
    count.textContent = shown + ' of ' + CP.list.length + ' species';
    empty.hidden = shown > 0;
  }
  q.addEventListener('input', filter);
  filter();
  if (location.hash) { var t = document.querySelector(location.hash); if (t) t.scrollIntoView(); }
});
