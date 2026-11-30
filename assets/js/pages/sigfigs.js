document.addEventListener('DOMContentLoaded', function () {
  /* ---------------- reading a number: which digits are significant ---------------- */

  // returns { ok, neg, int, frac, dot, exp, kinds (per digit of int+frac), sf, sfMax, lsd (power of ten of the last sure significant digit), value }
  function parse(str) {
    var s = String(str).trim().replace(/\s+/g, '').replace(/,/g, '.').replace(/[−–]/g, '-')
      .replace(/(?:×|x|\*)10\^?/i, 'e').replace(/·10\^?/, 'e').replace(/E/, 'e');
    var m = /^([+-]?)(\d*)(\.?)(\d*)(?:e([+-]?\d+))?$/.exec(s);
    if (!m || (m[2] + m[4]) === '') return { ok: false };
    var int = m[2], dot = m[3] === '.', frac = m[4], exp = m[5] ? parseInt(m[5], 10) : 0, d = int + frac, kinds = [], i;
    var first = d.search(/[1-9]/), last = -1;
    for (i = d.length - 1; i >= 0; i--) if (d[i] !== '0') { last = i; break; }
    for (i = 0; i < d.length; i++) {
      if (first < 0 || i < first) kinds.push('lead');
      else if (d[i] !== '0') kinds.push('sig');
      else if (i < last) kinds.push('captive');
      else if (dot || frac.length) kinds.push('trail');       // after a decimal point
      else kinds.push('amb');                               // trailing zeros of a whole number
    }
    var sf = kinds.filter(function (k) { return k === 'sig' || k === 'captive' || k === 'trail'; }).length;
    var amb = kinds.filter(function (k) { return k === 'amb'; }).length;
    var lastSure = -1; kinds.forEach(function (k, j) { if (k === 'sig' || k === 'captive' || k === 'trail') lastSure = j; });
    var lsd = (first < 0 ? (frac.length ? -frac.length : 0) : int.length - 1 - lastSure) + exp;
    if (first < 0 && !frac.length) lsd = exp;
    return { ok: true, neg: m[1] === '-', int: int, frac: frac, dot: dot, exp: exp, kinds: kinds, sf: first < 0 ? 0 : sf, sfMax: sf + amb,
             zero: first < 0, lsd: lsd, value: parseFloat(s) };
  }
  function sup(n) { return String(n).replace(/-/g, '−'); }
  function digitsHTML(p) {
    var h = p.neg ? '−' : '', d = p.int + p.frac;
    for (var i = 0; i < d.length; i++) {
      if (i === p.int.length && (p.dot || p.frac)) h += '.';
      var k = p.kinds[i]; h += '<span class="' + (k === 'lead' ? 'd-no' : k === 'amb' ? 'd-amb' : 'd-sig') + '">' + d[i] + '</span>';
    }
    if (p.dot && !p.frac) h += '.';
    if (p.exp) h += ' × 10<sup>' + sup(p.exp) + '</sup>';
    return h;
  }
  function placeName(e) {
    var names = { 3: 'thousands', 2: 'hundreds', 1: 'tens', 0: 'units', '-1': 'tenths', '-2': 'hundredths', '-3': 'thousandths' };
    return names[e] || '10<sup>' + sup(e) + '</sup>';
  }

  /* ---------------- writing a result with n significant figures ---------------- */

  function clean(v) { return Number(v.toPrecision(12)); }
  function fmt(v, sf) {
    if (!isFinite(v)) return '—';
    if (v === 0) return '0';
    sf = Math.max(1, sf);
    var r = Number(Math.abs(v).toPrecision(sf)), e = Math.floor(Math.log10(r) + 1e-12), lsd = e - sf + 1, sign = v < 0 ? '−' : '';
    var sci = lsd > 0 || e >= 6 || e <= -5 || (lsd === 0 && /0$/.test(String(Math.round(r))) && sf > 0 && r >= 10);
    if (sci) {
      var mant = (r / Math.pow(10, e)).toFixed(sf - 1);
      return sign + mant + ' × 10<sup>' + sup(e) + '</sup>';
    }
    return sign + r.toFixed(Math.max(0, -lsd));
  }
  function full(v) { return isFinite(v) ? String(clean(v)).replace('-', '−').replace(/e([+-]?\d+)/, function (_, x) { return ' × 10<sup>' + sup(+x) + '</sup>'; }) : '—'; }

  /* ---------------- the counter ---------------- */

  var cIn = document.getElementById('cIn'), cD = document.getElementById('cDigits'), cO = document.getElementById('cOut');
  function count() {
    var p = parse(cIn.value);
    if (!p.ok) { cD.innerHTML = ''; cO.innerHTML = '<span class="warn">Not a number this tool can read.</span>'; return; }
    cD.innerHTML = digitsHTML(p);
    if (p.zero) { cO.innerHTML = 'A zero has no significant figure; its precision is its last place: the ' + placeName(p.lsd) + '.'; return; }
    var why = [], d = p.int + p.frac;
    p.kinds.forEach(function (k, i) {
      var t = { lead: 'leading zero, not significant (rule 3)', sig: 'nonzero, significant (rule 1)', captive: 'zero between nonzero digits, significant (rule 2)',
                trail: 'trailing zero after a decimal point, significant (rule 4)', amb: 'trailing zero of a whole number: ambiguous (rule 5)' }[k];
      why.push('<li><b>' + d[i] + '</b> (digit ' + (i + 1) + '): ' + t + '</li>');
    });
    var n = p.sf === p.sfMax ? '<b>' + p.sf + '</b> significant figure' + (p.sf > 1 ? 's' : '') : '<b>' + p.sf + ' to ' + p.sfMax + '</b> significant figures: ambiguous';
    var mant = d.replace(/^0+/, ''), sci = '';
    if (p.sf) {
      var e = p.int.length - 1 - d.search(/[1-9]/) + p.exp, sig = mant.slice(0, p.sf);
      sci = sig[0] + (sig.length > 1 ? '.' + sig.slice(1) : '') + ' × 10<sup>' + sup(e) + '</sup>';
    }
    cO.innerHTML = n + '. Last significant place: the ' + placeName(p.lsd) + '. In scientific notation: ' + (p.neg ? '−' : '') + sci +
      (p.sf !== p.sfMax ? ' (taking the ambiguous zeros as not significant; with all of them: ' + p.sfMax + ' figures).' : '.') +
      '<ol>' + why.join('') + '</ol>';
  }
  cIn.addEventListener('input', count); count();

  /* ---------------- the rounding tool: on the digits as written, no binary arithmetic ---------------- */

  var rIn = document.getElementById('rIn'), rN = document.getElementById('rN'), rOut = document.getElementById('rOut');
  function roundSteps() {
    var p = parse(rIn.value), n = parseInt(rN.value, 10);
    if (!p.ok || p.zero) { rOut.innerHTML = '<span class="warn">Enter a nonzero number.</span>'; return; }
    if (!(n >= 1 && n <= 30)) { rOut.innerHTML = '<span class="warn">Enter a number of figures, 1 or more.</span>'; return; }
    var d = p.int + p.frac, f = d.search(/[1-9]/), k = f + n - 1, steps = [];
    var place = p.int.length - 1 - k + p.exp;   // power of ten of the last kept digit
    function mark(upto) { var h = ''; for (var j = 0; j < d.length; j++) { if (j === p.int.length && (p.dot || p.frac)) h += '.'; h += j <= upto && j >= f ? '<b>' + d[j] + '</b>' : '<span class="d-no">' + d[j] + '</span>'; } return (p.neg ? '−' : '') + h + (p.exp ? ' × 10<sup>' + sup(p.exp) + '</sup>' : ''); }
    if (k >= d.length) {
      rOut.innerHTML = 'The number has only ' + (d.length - f) + ' digits from its first nonzero one: rounding cannot add figures. Writing zeros at the end would claim a precision that was never measured.';
      return;
    }
    steps.push('Count ' + n + ' significant figure' + (n > 1 ? 's' : '') + ' from the first nonzero digit: ' + mark(k) + '. The last kept digit is the <b>' + d[k] + '</b>, at the ' + placeName(place) + '.');
    var next = d[k + 1], rest = d.slice(k + 2), up, tieUp = null;
    if (next === undefined) { steps.push('Nothing follows it: the number already has exactly ' + n + ' figures.'); up = false; }
    else if (+next < 5) { steps.push('The first dropped digit is ' + next + ', below 5: the kept digit stays (rule 8).'); up = false; }
    else if (+next > 5 || /[1-9]/.test(rest)) { steps.push('The first dropped digit is ' + next + (next === '5' ? ', followed by ' + rest + ', more than half' : ', above 5') + ': the kept digit goes up by one (rule 8).'); up = true; }
    else {
      var even = +d[k] % 2 === 0;
      steps.push('The dropped part is exactly 5: a tie (rule 9). Rounding half up: the kept digit goes up. Rounding to even: the kept digit ' + d[k] + ' is ' + (even ? 'even, so it stays' : 'odd, so it goes up') + '.');
      up = true; tieUp = !even;
    }
    function build(goUp) {
      var keep = d.slice(0, k + 1).split('').map(Number), j = k;
      if (goUp) { while (j >= 0) { if (keep[j] < 9) { keep[j]++; break; } keep[j] = 0; j--; } if (j < 0) keep.unshift(1); }
      var carried = keep.length > k + 1;   // 9.96 → 10.0: one more digit in front
      var digits = keep.join(''), intLen = p.int.length + (carried ? 1 : 0), e10 = p.exp;
      var sigStart = digits.search(/[1-9]/), sigDigits = digits.slice(sigStart, sigStart + n);
      var top = intLen - 1 - sigStart + e10;   // power of ten of the first significant digit
      var last = top - n + 1, sign = p.neg ? '−' : '';
      if (last > 0 || top >= 6 || top <= -5) return sign + sigDigits[0] + (n > 1 ? '.' + sigDigits.slice(1) : '') + ' × 10<sup>' + sup(top) + '</sup>';
      var str = '';
      if (top < 0) str = '0.' + '0'.repeat(-top - 1) + sigDigits;
      else { str = sigDigits.slice(0, top + 1); var fr = sigDigits.slice(top + 1); str += fr ? '.' + fr : (last === 0 && /0$/.test(str) ? '.' : ''); }
      return sign + str;
    }
    var res = build(up), carry = up && /^9+$/.test(d.slice(f, k + 1).replace(/^0+/, '').slice(-1)) && d[k] === '9';
    if (carry) steps.push('The kept digit is a 9: it becomes 0 and the carry moves to the digit before it, as far as needed (step 4).');
    steps.push('Drop the rest and write the ' + n + ' figure' + (n > 1 ? 's' : '') + ' so they can be read: zeros produced after the decimal point are kept; dropped places before it become a power of ten (rule 11).');
    var h = '<ol>' + steps.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ol>';
    if (tieUp !== null && !tieUp) h += '<div class="res">Result: <b>' + res + '</b> (half up) &nbsp;or&nbsp; <b>' + build(false) + '</b> (to even)</div>';
    else h += '<div class="res">Result: <b>' + res + '</b></div>';
    rOut.innerHTML = h;
  }
  rIn.addEventListener('input', roundSteps); rN.addEventListener('input', roundSteps); roundSteps();

  /* ---------------- the expression calculator ---------------- */

  function mag(v) { return Math.floor(Math.log10(Math.abs(v)) + 1e-12); }
  function sfText(n) { return n + ' significant figure' + (n === 1 ? '' : 's'); }
  function lastPlace(q) { return 'last place: the ' + placeName(q.lsd); }
  // a value carried through the calculation: full value, and either exact or its figures and last place
  function measured(v, sf) { return { v: v, exact: false, sf: sf, lsd: v === 0 ? -sf : mag(v) - sf + 1 }; }
  function shown(q) { return q.exact ? full(q.v) + ' (exact)' : fmt(q.v, q.sf); }
  function tokenize(str) {
    var s = str.replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/π/g, 'pi'), out = [], m;
    var re = /\s*(?:(\d+(?:[.,]\d*)?(?:[eE][+-]?\d+)?|[.,]\d+(?:[eE][+-]?\d+)?)|([A-Za-z]+[0-9]*)|(\*\*|[-+*/^()]))/y;
    re.lastIndex = 0;
    while (re.lastIndex < s.length) {
      if (/^\s*$/.test(s.slice(re.lastIndex))) break;
      var at = re.lastIndex; m = re.exec(s);
      if (!m) throw 'Cannot read “' + s.slice(at).trim().slice(0, 12) + '”.';
      if (m[1]) out.push({ t: 'num', s: m[1] }); else if (m[2]) out.push({ t: 'id', s: m[2].toLowerCase() }); else out.push({ t: 'op', s: m[3] === '**' ? '^' : m[3] });
    }
    return out;
  }
  // whole numbers, and powers of ten written 1e5, are exact when the box is ticked
  function isExact(s, on) { return on && (/^\d+$/.test(s) || /^1[eE][+-]?\d+$/.test(s)); }
  function pretty(s) {
    s = s.replace(',', '.'); var m = /^(.*?)[eE]([+-]?\d+)$/.exec(s);
    if (!m) return s;
    return (m[1] === '1' ? '' : m[1] + ' × ') + '10<sup>' + sup(+m[2]) + '</sup>';
  }
  function evaluate(str, intExact) {
    var tk = tokenize(str), i = 0, steps = [];
    function peek() { return tk[i]; }
    function eat(s) { if (tk[i] && tk[i].s === s) { i++; return true; } return false; }
    function step(expr, q, why, rule) { steps.push({ expr: expr, q: q, why: why, rule: rule }); }
    function lit(s) {
      var p = parse(s);
      if (!p.ok) throw 'Cannot read the number ' + s + '.';
      var exact = isExact(s, intExact);
      var q = exact ? { v: p.value, exact: true } : { v: p.value, exact: false, sf: p.sf, lsd: p.lsd, amb: p.sf !== p.sfMax, zero: p.zero };
      q.label = pretty(s); return q;
    }
    function atom() {
      var t = peek(); if (!t) throw 'The expression ends too early.';
      if (t.t === 'num') { i++; return lit(t.s); }
      if (t.t === 'op' && t.s === '(') { i++; var q = add(); if (!eat(')')) throw 'A parenthesis is not closed.'; q = Object.assign({}, q); q.inner = q.label; if (!/^<span class="frac">[\s\S]*<\/span><\/span>$/.test(q.label) || /<\/span><\/span>[^<]/.test(q.label)) q.label = '(' + q.label + ')'; return q; }   // a fraction groups itself: no parentheses
      if (t.t === 'id') {
        i++;
        if (t.s === 'pi') return { v: Math.PI, exact: true, label: 'π' };
        if (t.s === 'e') return { v: Math.E, exact: true, label: 'e' };
        var F = { sqrt: 1, log: 1, log10: 1, ln: 1, exp: 1, pow10: 1 };
        if (!F[t.s]) throw 'Unknown name “' + t.s + '”.';
        if (!eat('(')) throw t.s + ' needs parentheses: ' + t.s + '( … ).';
        var a = add(); if (!eat(')')) throw 'A parenthesis is not closed.';
        return fn(t.s === 'log10' ? 'log' : t.s, a);
      }
      throw 'Unexpected “' + t.s + '”.';
    }
    function fn(name, a) {
      var x = a.inner || a.label, q, why, rule;
      var lab = { sqrt: '<span class="rad"><svg class="rs" viewBox="0 0 10 20" preserveAspectRatio="none" aria-hidden="true"><path d="M0.5 12.5 L2.8 11.2 L5.2 19.5 L9.6 0.5" fill="none" stroke="currentColor" stroke-width="1.1" vector-effect="non-scaling-stroke"/></svg><span class="rc">' + x + '</span></span>', log: 'log<sub>10</sub>(' + x + ')', ln: 'ln(' + x + ')', exp: 'e<sup>' + x + '</sup>', pow10: '10<sup>' + x + '</sup>' }[name];
      var v = { sqrt: Math.sqrt, log: Math.log10, ln: Math.log, exp: Math.exp, pow10: function (x) { return Math.pow(10, x); } }[name](a.v);
      if (!isFinite(v)) throw lab + ' is not defined.';
      if (a.exact) { q = { v: v, exact: true }; why = 'the argument is exact, so is the result'; rule = 7; }
      else if (name === 'sqrt') { q = measured(v, a.sf); why = 'a root keeps the figures of its argument (' + a.sf + ')'; rule = 14; }
      else if (name === 'log' || name === 'ln') {
        q = { v: v, exact: false, lsd: -a.sf }; q.sf = Math.max(1, mag(v === 0 ? 1 : v) + a.sf + 1);
        why = 'a logarithm keeps as many decimal places as its argument has figures: ' + a.sf; rule = 15;
      } else {
        var dec = Math.max(0, -a.lsd); q = measured(v, Math.max(1, dec));
        why = 'an exponential has as many figures as its exponent has decimal places: ' + dec + (dec ? '' : ' (shown with 1: an order of magnitude only)'); rule = 16;
      }
      q.label = lab; step(lab, q, why, rule); return q;
    }
    function power() {
      var a = atom();
      if (eat('^')) {
        var b = unary(), v = Math.pow(a.v, b.v), q, why, rule = 14;
        if (!isFinite(v)) throw 'The power is not defined.';
        if (a.exact && b.exact) { q = { v: v, exact: true }; why = 'exact numbers give an exact result'; rule = 7; }
        else if (b.exact) { q = measured(v, a.sf); why = 'a power keeps the figures of its base (' + a.sf + '); the exponent ' + b.label + ' is exact'; }
        else {   // a measured exponent: write the power as 10^z with z = b log a, then rule 16
          var z = b.v * Math.log10(a.v), zsf = a.exact ? b.sf : Math.min(a.sf, b.sf), zl = z === 0 ? -zsf : mag(z) - zsf + 1, d = Math.max(0, -zl);
          q = measured(v, Math.max(1, d));
          why = 'a measured exponent: the power is 10 to the ' + full(z) + ', an exponent of ' + zsf + ' figures, so ' + d + ' decimal places, so ' + Math.max(1, d) + ' figures'; rule = 16;
        }
        q.label = a.label + '<sup>' + (b.inner || b.label) + '</sup>'; step(q.label, q, why, rule); return q;
      }
      return a;
    }
    function unary() {
      if (eat('-')) { var a = unary(), q = Object.assign({}, a, { v: -a.v, label: '−' + a.label }); return q; }
      if (eat('+')) return unary();
      return power();
    }
    function mul() {
      var a = unary();
      while (peek() && peek().t === 'op' && (peek().s === '*' || peek().s === '/')) {
        var op = tk[i++].s, b = unary(), v = op === '*' ? a.v * b.v : a.v / b.v, q, why, rule = 12;
        if (!isFinite(v)) throw 'Division by zero.';
        var lab = op === '*' ? a.label + ' × ' + b.label : '<span class="frac"><span>' + (a.inner || a.label) + '</span><span>' + (b.inner || b.label) + '</span></span>';
        if (a.exact && b.exact) { q = { v: v, exact: true }; why = 'both are exact, so is the result'; rule = 7; }
        else {
          var parts = [a, b].filter(function (x) { return !x.exact; }), n = Math.min.apply(null, parts.map(function (x) { return x.sf; }));
          q = measured(v, n);
          why = parts.length === 2 ? 'a product keeps the fewest figures: ' + a.label + ' has ' + a.sf + ', ' + b.label + ' has ' + b.sf + ', so ' + n
                                   : (a.exact ? a : b).label + ' is exact, so the result keeps the ' + n + ' figures of ' + parts[0].label + ' (not its decimal places)';
          if (parts.some(function (x) { return x.amb; })) why += '; a number with ambiguous zeros was counted at its smallest';
        }
        q.label = lab; step(lab, q, why, rule); a = q;
      }
      return a;
    }
    function add() {
      var a = mul();
      while (peek() && peek().t === 'op' && (peek().s === '+' || peek().s === '-')) {
        var op = tk[i++].s, b = mul(), v = op === '+' ? a.v + b.v : a.v - b.v, q, why, rule = 13;
        var lab = a.label + (op === '+' ? ' + ' : ' − ') + b.label;
        if (a.exact && b.exact) { q = { v: v, exact: true }; why = 'both are exact, so is the result'; rule = 7; }
        else {
          var parts = [a, b].filter(function (x) { return !x.exact; }), place = Math.max.apply(null, parts.map(function (x) { return x.lsd; }));
          var r = clean(Math.round(clean(v) / Math.pow(10, place)) * Math.pow(10, place));
          why = 'a sum is rounded at the coarsest last place: ' + parts.map(function (x) { return x.label + ' ends at the ' + placeName(x.lsd); }).join(', ') + ', so the ' + placeName(place);
          if (r === 0) { q = { v: v, exact: false, sf: 0, lsd: place }; why += '; nothing significant is left (cancellation)'; }
          else {
            q = { v: v, exact: false, lsd: place, sf: mag(r) - place + 1 };
            var fewest = Math.min.apply(null, parts.map(function (x) { return x.sf; }));
            if (q.sf < fewest) why += ' — figures were lost (' + q.sf + ' left)';
            else if (q.sf > Math.max.apply(null, parts.map(function (x) { return x.sf; }))) why += ' — the sum gains figures (' + q.sf + ')';
            else why += ' — ' + q.sf + ' figures';
          }
        }
        q.label = lab; step(lab, q, why, rule); a = q;
      }
      return a;
    }
    var res = add();
    if (i < tk.length) throw 'Unexpected “' + tk[i].s + '”.';
    return { res: res, steps: steps };
  }
  function show(q) {   // the full value, with the figures it may keep
    if (q.exact) return full(q.v) + ' <span class="why">(exact)</span>';
    if (!q.sf) return full(q.v) + ' <span class="why">(no significant figure)</span>';
    return full(q.v) + ' <span class="why">→ ' + q.sf + ' fig.: ' + (q.lsd !== undefined && q.sf ? fmtPlace(q) : fmt(q.v, q.sf)) + '</span>';
  }
  function fmtPlace(q) { return fmt(q.v, q.sf); }
  var xIn = document.getElementById('xIn'), xInt = document.getElementById('xInt'), xOut = document.getElementById('xOut');
  function calc() {
    var r;
    try { r = evaluate(xIn.value, xInt.checked); } catch (err) { xOut.innerHTML = '<span class="warn">' + err + '</span>'; return; }
    var lits = [];
    (function collect() { tokenize(xIn.value).forEach(function (t) { if (t.t === 'num') lits.push(t.s); }); })();
    var dataRows = lits.map(function (s) {
      var p = parse(s), ex = isExact(s, xInt.checked);
      return '<tr><td>' + digitsHTML(p) + '</td><td>' + (ex ? 'exact (' + (/e/i.test(s) ? 'a power of ten' : 'a whole number') + ')' : p.zero ? 'a measured zero' : sfText(p.sf) + (p.sf !== p.sfMax ? ' (ambiguous)' : '') + ', last place: the ' + placeName(p.lsd)) + '</td></tr>';
    }).join('');
    var h = (dataRows ? '<table class="st"><thead><tr><th>Datum</th><th>Precision</th></tr></thead><tbody>' + dataRows + '</tbody></table>' : '');
    if (r.steps.length) {
      h += '<table class="st"><thead><tr><th>Step</th><th>Operation</th><th>Full value, kept for the next step</th></tr></thead><tbody>' +
        r.steps.map(function (s, k) {
          return '<tr><td>' + (k + 1) + '</td><td class="mx">' + s.expr + '<div class="why">' + s.why + ' (rule ' + s.rule + ')</div></td><td class="n">' + show(s.q) + '</td></tr>';
        }).join('') + '</tbody></table>';
    }
    var q = r.res;
    h += '<div class="res">Result: <b>' + (q.exact ? full(q.v) + '</b> (exact)' : !q.sf ? '0</b> (nothing significant is left)' : fmt(q.v, q.sf) + '</b> <span class="why">' + sfText(q.sf) + ', rounded once, at the end (rules 8, 18)</span>') + '</div>';
    xOut.innerHTML = h;
  }
  var qx = new URLSearchParams(location.search).get('expr'); if (qx) xIn.value = qx;   // ?expr=… opens the calculator on an expression
  xIn.addEventListener('input', calc); xInt.addEventListener('change', calc); calc();
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('.try'); if (!b) return;
    xIn.value = b.dataset.expr; xInt.checked = true; calc();
    document.getElementById('calc').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  /* ---------------- the molar mass calculator ---------------- */

  var mIn = document.getElementById('mIn'), mOut = document.getElementById('mOut');
  var E = window.PERIODIC_ELEMENTS || [], W = {}; E.forEach(function (e) { W[e.sym] = e; });
  function molar() {
    var f = mIn.value.trim().replace(/\./g, '·').replace(/\s+/g, ''), n;
    try { n = window.Compounds.count(f); } catch (err) { n = null; }
    var syms = n ? Object.keys(n) : [];
    if (!syms.length || syms.some(function (s) { return !W[s]; })) { mOut.innerHTML = '<span class="warn">Not a formula this tool can read (check the capital letters: Co is cobalt, CO is carbon monoxide).</span>'; return; }
    var rows = [], terms = [];
    syms.forEach(function (s) {
      var w = W[s].mass, br = /^\[/.test(w), p = parse(w.replace(/[\[\]]/g, '')), k = n[s], v = k * p.value;
      var q = k === 1 ? { v: v, sf: p.sf, lsd: p.lsd } : measured(v, p.sf);
      terms.push(q);
      rows.push('<tr><td>' + s + '</td><td class="n">' + k + '</td><td class="n">' + w + '</td><td>' + sfText(p.sf) + (br ? ', a mass number' : '') + '</td><td class="n">' +
        (k === 1 ? w.replace(/[\[\]]/g, '') : k + ' × ' + w.replace(/[\[\]]/g, '') + ' = ' + full(v)) + '</td><td class="n">' + fmt(v, q.sf) + '</td><td>' + placeName(q.lsd) + '</td></tr>');
    });
    var tot = terms.reduce(function (t, q) { return t + q.v; }, 0), place = Math.max.apply(null, terms.map(function (q) { return q.lsd; }));
    var r = clean(Math.round(clean(tot) / Math.pow(10, place)) * Math.pow(10, place)), sf = mag(r) - place + 1;
    var coarse = syms.filter(function (s, j) { return terms[j].lsd === place; });
    mOut.innerHTML = '<table class="st"><thead><tr><th>El.</th><th>Count (exact)</th><th>Atomic weight</th><th>Figures</th><th>Count × weight</th><th>Kept as</th><th>Last place</th></tr></thead><tbody>' + rows.join('') + '</tbody></table>' +
      '<ol><li>Each product keeps the figures of its atomic weight; the count, exact, does not limit it, but it moves the last place to the left when it makes the number larger (rules 7, 12).</li>' +
      '<li>Sum, unrounded: ' + terms.map(function (q) { return full(q.v); }).join(' + ') + ' = ' + full(tot) + '.</li>' +
      '<li>The coarsest last place is the ' + placeName(place) + ', set by ' + coarse.join(', ') + ': round the sum there (rule 13).</li></ol>' +
      '<div class="res"><i>M</i>(' + window.Compounds.html(f) + ') = <b>' + fmt(r, sf) + ' g/mol</b> <span class="why">' + sfText(sf) + '</span></div>';
  }
  mIn.addEventListener('input', molar); molar();
});
