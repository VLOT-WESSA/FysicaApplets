/* meettabel.js — gedeelde meettabel met meetruis en "Kopieer tabel".
 *
 *   MeetTabel.mount(el, {
 *     kolommen: [{ n: 'I', e: 'A', d: 1 }, ...],  // naam (HTML mag), eenheid, decimalen (of s: beduidende cijfers)
 *     uitleg:   'korte opdracht (HTML mag)',
 *     meet:     (rijen) => [waarden] of een tekst die zegt waarom meten nog niet kan,
 *     bijWijziging: (rijen) => {}                 // optioneel
 *   })
 *
 * el is een leeg element dat React verder met rust laat. De waarden worden afgerond bewaard, zodat
 * de leerling rekent met wat in de tabel staat. */
(function () {
  function ruis(x, s) {
    var g;
    do { g = Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random()); } while (Math.abs(g) > 2.5);
    return x * (1 + s * g);
  }
  function maak(tag, css, tekst) {
    var e = document.createElement(tag);
    if (css) e.style.cssText = css;
    if (tekst != null) e.textContent = tekst;
    return e;
  }
  function kopieer(txt) {
    function oud() {
      var t = maak('textarea', 'position:fixed;opacity:0'); t.value = txt;
      document.body.appendChild(t); t.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
      t.remove(); return ok;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(txt).then(function () { return true; }, oud);
    }
    return Promise.resolve(oud());
  }

  function mount(el, o) {
    if (!el) return null;
    var rijen = [], K = o.kolommen;
    var knop = 'font-family:inherit;font-size:13px;border-radius:4px;min-height:36px;padding:6px 12px;cursor:pointer;';
    var wit = knop + 'border:1px solid var(--rule);background:#fff;color:var(--ink)';
    el.textContent = '';
    var kaart = maak('div', 'background:var(--card);border:1px solid var(--ink);border-radius:4px;padding:14px 16px;box-shadow:var(--shadow)');
    var uitleg = maak('div', 'font-size:12.5px;color:var(--ink-2);line-height:1.5;margin:6px 0 10px'); uitleg.innerHTML = o.uitleg || '';
    var meet = maak('button', knop + 'width:100%;border:none;background:var(--accent);color:#fff;font-weight:600', 'Meting noteren');
    var melding = maak('div', 'font-size:12.5px;color:#8a3b2c;line-height:1.4;margin-top:8px'); melding.setAttribute('role', 'status');
    var vak = maak('div', 'overflow-x:auto;margin-top:8px');
    var onder = maak('div', 'display:flex;gap:8px;margin-top:8px');
    var kop = maak('button', wit + ';flex:1', 'Kopieer tabel'), wis = maak('button', wit, 'Wis');
    onder.append(kop, wis);
    kaart.append(maak('div', 'font-family:var(--font-display);font-size:16px;font-weight:700', 'Metingen'), uitleg, meet, melding, vak, onder);
    el.append(kaart);

    function rond(k, v) { return typeof v !== 'number' ? v : k.s ? +v.toPrecision(k.s) : +v.toFixed(k.d || 0); }
    function cel(k, v) { return typeof v === 'number' ? (k.s ? String(v) : v.toFixed(k.d || 0)).replace('.', ',').replace('-', '\u2212') : String(v); }
    function eenheid(k) { return k.e ? ' (' + k.e + ')' : ''; }
    function teken() {
      vak.textContent = ''; onder.style.display = rijen.length ? 'flex' : 'none';
      if (rijen.length) {
        var t = maak('table', 'width:100%;border-collapse:collapse;font-family:var(--font-mono);font-size:12.5px'), r = t.createTHead().insertRow();
        K.forEach(function (k) {
          var h = maak('th', 'text-align:right;font-weight:600;color:var(--muted);padding:4px 5px;border-bottom:1px solid var(--ink);white-space:nowrap');
          h.innerHTML = k.n + (k.e ? '<br><span style="font-weight:400">' + k.e + '</span>' : ''); h.scope = 'col'; r.append(h);
        });
        r.append(maak('td', 'border-bottom:1px solid var(--ink)'));
        var b = t.createTBody();
        rijen.forEach(function (rij, i) {
          var w = b.insertRow();
          rij.forEach(function (v, j) { w.append(maak('td', 'text-align:right;padding:3px 5px;border-bottom:1px solid #ece5d6;white-space:nowrap', cel(K[j], v))); });
          var x = maak('button', 'border:none;background:none;color:var(--muted);cursor:pointer;font-size:14px;padding:2px 6px', '\u00d7');
          x.setAttribute('aria-label', 'Verwijder meting ' + (i + 1));
          x.onclick = function () { rijen.splice(i, 1); klaar(''); };
          var c = maak('td', 'border-bottom:1px solid #ece5d6;text-align:right;width:20px'); c.append(x); w.append(c);
        });
        vak.append(t);
      }
    }
    function klaar(m) { melding.textContent = m; kop.textContent = 'Kopieer tabel'; teken(); if (o.bijWijziging) o.bijWijziging(rijen); }
    meet.onclick = function () {
      var r = o.meet(rijen);
      if (typeof r === 'string') { melding.textContent = r; return; }
      rijen.push(r.map(function (v, j) { return rond(K[j], v); }));
      klaar('');
    };
    wis.onclick = function () { rijen.length = 0; klaar(''); };
    kop.onclick = function () {
      var hulp = maak('span');
      var hoofd = K.map(function (k) { hulp.innerHTML = k.n; return hulp.textContent + eenheid(k); });
      var regels = [hoofd].concat(rijen.map(function (r) { return r.map(function (v, j) { return cel(K[j], v).replace('\u2212', '-'); }); }));
      kopieer(regels.map(function (r) { return r.join('\t'); }).join('\n')).then(function (ok) { kop.textContent = ok ? 'Gekopieerd' : 'Kopi\u00ebren lukt niet'; });
    };
    teken();
    return { rijen: rijen, wis: wis.onclick };
  }
  window.MeetTabel = { mount: mount, ruis: ruis };
})();
