/* teken-core.js — gedeelde tekenhulp voor de applets over warmte, stroming en wisselstroom.
 *
 *   Teken.start(this)    in componentDidMount: schaalt het canvas, herschaalt bij een andere maat en start de lus.
 *                        De applet geeft BREED = [b, h] en SMAL = [b, h] (ontwerpmaat), draw(c) en eventueel stap(dt).
 *   Teken.stop(this)     in componentWillUnmount.
 *   Teken.koppel(this, ['V2', ...], na)   geeft { V2, onV2, ... } voor schuifregelaars.
 *   Teken.knoppen(waarden)   rond de return van renderVals: geeft bij elke xAan een xStijl voor de keuzeknoppen.
 *
 * In teksten staat _1 of _{max} voor een index: 'p_1', 'U_{max}'. */
(function () {
  var F = "'Atkinson Hyperlegible', sans-serif", M = "'IBM Plex Mono', monospace";
  var INKT = '#1d2a3a', GRIJS = '#4f5b69', LIJN = '#ddd5c4';

  function fmt(v, d) { return v.toFixed(d).replace('.', ',').replace(/^-(?=[0,]*$)/, '').replace('-', '\u2212'); }

  function delen(s) {
    var r = [], re = /_\{([^}]*)\}|_(.)/g, i = 0, m;
    while ((m = re.exec(s))) { if (m.index > i) r.push([s.slice(i, m.index), 0]); r.push([m[1] || m[2], 1]); i = re.lastIndex; }
    if (i < s.length) r.push([s.slice(i), 0]);
    return r;
  }
  // o: p grootte, k kleur, a uitlijning, w gewicht, m mono, bg achtergrond
  function tekst(c, s, x, y, o) {
    o = o || {};
    var p = o.p || 14, w = o.w || 500, fam = o.m ? M : F, ds = delen(String(s)), b = 0;
    var font = function (sub) { c.font = w + ' ' + (sub ? Math.round(p * 0.75) : p) + 'px ' + fam; };
    ds.forEach(function (d) { font(d[1]); d[2] = c.measureText(d[0]).width; b += d[2]; });
    var X = o.a === 'left' ? x : o.a === 'right' ? x - b : x - b / 2;
    if (o.bg) { c.fillStyle = o.bg; c.fillRect(X - 3, y - p * 0.85, b + 6, p * 1.2); }
    c.fillStyle = o.k || GRIJS; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    ds.forEach(function (d) { font(d[1]); c.fillText(d[0], X, y + (d[1] ? p * 0.28 : 0)); X += d[2]; });
    return b;
  }
  function pijl(c, x, y, dx, dy, k, b) {
    var L = Math.hypot(dx, dy); if (L < 2) return;
    b = b || 3; var ux = dx / L, uy = dy / L, h = Math.min(6 + b * 2, L * 0.6), q = h * 0.5;
    c.strokeStyle = c.fillStyle = k; c.lineWidth = b; c.lineCap = 'butt'; c.setLineDash([]);
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + dx - ux * h * 0.8, y + dy - uy * h * 0.8); c.stroke();
    c.beginPath(); c.moveTo(x + dx, y + dy); c.lineTo(x + dx - ux * h - uy * q, y + dy - uy * h + ux * q);
    c.lineTo(x + dx - ux * h + uy * q, y + dy - uy * h - ux * q); c.closePath(); c.fill();
  }
  function lijn(c, pts, k, b, streep) {
    if (pts.length < 2) return;
    c.strokeStyle = k; c.lineWidth = b || 2; c.lineJoin = 'round'; c.setLineDash(streep || []);
    c.beginPath(); pts.forEach(function (p, i) { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.stroke(); c.setLineDash([]);
  }
  function vlak(c, pts, k) { c.fillStyle = k; c.beginPath(); pts.forEach(function (p, i) { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.closePath(); c.fill(); }
  function stip(c, x, y, r, k, open) { c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fillStyle = open ? '#fbf8f1' : k; c.fill(); if (open) { c.strokeStyle = k; c.lineWidth = 2; c.stroke(); } }

  // mooie rasterstap voor een bereik met ongeveer n stappen
  function rond(b, n) { var r = b / (n || 5), e = Math.pow(10, Math.floor(Math.log10(r))), q = r / e; return (q <= 1 ? 1 : q <= 2 ? 2 : q <= 2.5 ? 2.5 : q <= 5 ? 5 : 10) * e; }
  function dec(s) { for (var d = 0; d < 5; d++) if (Math.abs(s * Math.pow(10, d) - Math.round(s * Math.pow(10, d))) < 1e-6) return d; return 5; }
  /* Assenstelsel. o: x, y, w, h (tekenvak), x0, x1, y0, y1 (bereik), xn, yn (namen), geenX (geen getallen op de x-as), nx, ny (aantal rasterstappen).
   * Geeft functies X(v) en Y(v) terug. */
  function assen(c, o) {
    var x0 = o.x0 || 0, y0 = o.y0 || 0, xs = o.xs || rond(o.x1 - x0, o.nx || 5), ys = o.ys || rond(o.y1 - y0, o.ny || 5), dx = dec(xs), dy = dec(ys);
    var X = function (v) { return o.x + (v - x0) / (o.x1 - x0) * o.w; }, Y = function (v) { return o.y + o.h - (v - y0) / (o.y1 - y0) * o.h; }, v;
    c.lineWidth = 1; c.setLineDash([]);
    for (v = Math.ceil(x0 / xs - 1e-9) * xs; v <= o.x1 + xs * 1e-6; v += xs) { c.strokeStyle = LIJN; c.beginPath(); c.moveTo(X(v), o.y); c.lineTo(X(v), o.y + o.h); c.stroke(); if (!o.geenX) tekst(c, fmt(v, dx), X(v), o.y + o.h + 18, { m: 1, p: 13 }); }
    for (v = Math.ceil(y0 / ys - 1e-9) * ys; v <= o.y1 + ys * 1e-6; v += ys) { c.strokeStyle = LIJN; c.beginPath(); c.moveTo(o.x, Y(v)); c.lineTo(o.x + o.w, Y(v)); c.stroke(); tekst(c, fmt(v, dy), o.x - 7, Y(v) + 4, { m: 1, p: 13, a: 'right' }); }
    c.strokeStyle = INKT; c.lineWidth = 1.5; c.beginPath(); c.moveTo(o.x, o.y - 6); c.lineTo(o.x, o.y + o.h); c.lineTo(o.x + o.w + 6, o.y + o.h); c.stroke();
    if (y0 < 0 && o.y1 > 0) { c.beginPath(); c.moveTo(o.x, Y(0)); c.lineTo(o.x + o.w, Y(0)); c.stroke(); }
    tekst(c, o.yn, o.x - 8, o.y - 14, { a: 'left', w: 700 }); tekst(c, o.xn, o.x + o.w, o.y + o.h + 38, { a: 'right', w: 700 });
    return { X: X, Y: Y };
  }

  function start(k) {
    var zet = function () {
      var cv = k.stageRef.current; if (!cv) return;
      k.smal = cv.parentElement.clientWidth < 560; var m = k.smal ? k.SMAL : k.BREED; k.W = m[0]; k.H = m[1];
      cv.style.aspectRatio = k.W + ' / ' + k.H; delete cv.dataset.acCapped; k._s = AppletCore.fitCanvas(cv, k.W, k.H);
    };
    k.teken = function () {
      var cv = k.stageRef.current; if (!cv || !cv.getContext) return;
      var c = cv.getContext('2d'), s = k._s || 1;
      c.setTransform(s, 0, 0, s, 0, 0); c.fillStyle = '#fbf8f1'; c.fillRect(0, 0, k.W, k.H); k.draw(c);
    };
    zet(); k._stop = AppletCore.observe(k.stageRef.current && k.stageRef.current.parentElement, function () { zet(); k.teken(); });
    var vorig = performance.now(), lees = 0;
    var lus = function (ts) {
      var dt = Math.min(0.05, Math.max(0, (ts - vorig) / 1000)); vorig = ts;
      if (k.stap) k.stap(dt);
      k.teken();
      if (k.loopt && ts - lees > 90) { lees = ts; k.forceUpdate(); }   // afleeswaarden in het paneel
      k._raf = requestAnimationFrame(lus);
    };
    k._raf = requestAnimationFrame(lus);
  }
  function stop(k) { cancelAnimationFrame(k._raf); if (k._stop) k._stop(); }
  function koppel(k, namen, na) {
    var r = {};
    namen.forEach(function (n) { r[n] = k.state[n]; r['on' + n] = function (e) { var o = {}; o[n] = Number(e.target.value); k.setState(o, na); }; });
    return r;
  }
  // elke { xAan: true/false } krijgt een xStijl; applet-core.js leest de stand van een knop uit deze inline kleuren
  function knoppen(v) {
    Object.keys(v).forEach(function (n) { if (/Aan$/.test(n)) v[n.slice(0, -3) + 'Stijl'] = v[n] ? 'background:var(--accent);color:#fff' : 'background:white;color:var(--muted)'; });
    return v;
  }
  window.Teken = { fmt: fmt, tekst: tekst, pijl: pijl, lijn: lijn, vlak: vlak, stip: stip, assen: assen, rond: rond, start: start, stop: stop, koppel: koppel, knoppen: knoppen, INKT: INKT, GRIJS: GRIJS };
})();
