/* ---------- Stundenplan aus Google-Tabelle (optional) ----------
   Tabelle: Spalten tag | zeit | bis | kurs | info  (tag = Mo, Di, Mi, Do, Fr, Sa, So)
   Datei > Freigeben > Im Web veröffentlichen > CSV, Link hier eintragen. Leer = eingebauter Plan. */
var P4P_SHEET_URL = '';
(function () {
  if (!P4P_SHEET_URL || !window.fetch) return;
  var TAG = { so: 0, mo: 1, di: 2, mi: 3, do: 4, fr: 5, sa: 6 };
  var NAME = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  var KURSE = { 'bjj gi': 'BJJ Gi', 'gi': 'BJJ Gi', 'no-gi': 'No-Gi', 'nogi': 'No-Gi', 'mma': 'MMA', 'kinder': 'Kinder', 'kids': 'Kinder', 'open mat': 'Open Mat' };
  var CLS = { 'BJJ Gi': 'bjj', 'No-Gi': 'nogi', 'MMA': 'mma', 'Kinder': 'kids', 'Open Mat': 'open' };
  var ROT = ['-1.2deg', '0.9deg', '-0.6deg', '1.6deg', '-1.6deg', '0.7deg'];
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function csv(t) {
    var rows = [], row = [], cur = '', q = false;
    for (var i = 0; i < t.length; i++) {
      var c = t[i];
      if (q) { if (c === '"' && t[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
      else if (c === '"') q = true; else if (c === ',') { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
      else cur += c;
    }
    if (cur || row.length) { row.push(cur); rows.push(row); }
    return rows;
  }
  function hm(s) { var m = String(s).trim().replace('.', ':').match(/^(\d{1,2}):(\d{2})$/); return m ? ('0' + m[1]).slice(-2) + ':' + m[2] : null; }
  var ctrl = window.AbortController ? new AbortController() : null; setTimeout(function () { if (ctrl) ctrl.abort(); }, 6000);
  fetch(P4P_SHEET_URL, { signal: ctrl ? ctrl.signal : undefined }).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) {
    var plan = [];
    csv(t).slice(1).forEach(function (r) {
      var tag = TAG[String(r[0] || '').trim().slice(0, 2).toLowerCase()], z = hm(r[1] || ''), b = hm(r[2] || ''), k = KURSE[String(r[3] || '').trim().toLowerCase()];
      if (tag === undefined || !z || !b || !k) return;
      plan.push({ tag: tag, zeit: z, bis: b, kurs: k, info: String(r[4] || '').trim().slice(0, 40) });
    });
    if (plan.length < 3) return; /* Tabelle leer oder kaputt: eingebauten Plan behalten */
    plan.sort(function (a, b) { return ((a.tag + 6) % 7) - ((b.tag + 6) % 7) || a.zeit.localeCompare(b.zeit); });
    window.P4P_PLAN = plan;
    var box = document.querySelector('[data-plan]');
    if (box) {
      var h = '', n = 0;
      [1, 2, 3, 4, 5, 6, 0].forEach(function (d) {
        var day = plan.filter(function (p) { return p.tag === d; }); if (!day.length) return;
        h += '<div class="day" data-day="' + d + '"><span class="day__n"><abbr title="' + NAME[d] + '" style="text-decoration:none">' + NAME[d].slice(0, 2) + '</abbr></span><div class="strips">';
        day.forEach(function (p) {
          var inner = '<time>' + p.zeit + '</time>' + esc(p.kurs) + (p.info ? ' <small>' + esc(p.info) + '</small>' : ''), st = ' style="--r:' + ROT[n++ % ROT.length] + '"';
          h += p.kurs === 'Open Mat' ? '<span class="strip strip--open"' + st + '>' + inner + '</span>'
            : '<a class="strip strip--' + CLS[p.kurs] + '"' + st + ' href="index.html?kurs=' + encodeURIComponent(p.kurs) + '#probetraining" aria-label="' + esc(p.kurs) + ' um ' + p.zeit + ': Probetraining anfragen">' + inner + '</a>';
        });
        h += '</div></div>';
      });
      box.innerHTML = h;
      var today = new Date().getDay(), cur = box.querySelector('.day[data-day="' + today + '"]'); if (cur) cur.classList.add('is-today');
    }
    document.querySelectorAll('[data-wann]').forEach(function (el) {
      var k = el.getAttribute('data-wann'), n = 0;
      el.innerHTML = plan.filter(function (p) { return p.kurs === k; }).map(function (p) {
        return '<span class="strip strip--' + CLS[k] + '" style="--r:' + ROT[n++ % ROT.length] + '"><time>' + NAME[p.tag].slice(0, 2) + '</time>' + p.zeit + '–' + p.bis + '</span>';
      }).join('');
    });
    document.dispatchEvent(new Event('p4p:plan'));
  }).catch(function () { /* offline oder gesperrt: eingebauter Plan bleibt */ });
})();

/* P4P Augsburg – Seitenskript „Plakat & Matte“ */
/* Anfragen gehen an diesen n8n-Webhook (Workflow „P4P – Probetraining-Anfrage“). Leer = nur Danke-Meldung. */
var N8N_WEBHOOK_URL = 'https://n8n.m2f-solutions.de/webhook/p4p-probetraining';
/* Nur auf der echten Domain wird ein Sendefehler angezeigt; in der Vorschau läuft die Demo trotzdem durch. */
var LIVE_HOST = /(^|\.)augsburgmma\.com$|github\.io$|netlify\.app$/.test(location.hostname);
var FORM_START = Date.now();
var TAGE_LANG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

/* ---------- Kopfleiste: Menü ---------- */
(function () {
  var btn = document.querySelector('.burger'), menu = document.getElementById('menu'); if (!btn || !menu) return;
  function set(open) {
    btn.setAttribute('aria-expanded', String(open)); btn.setAttribute('aria-label', open ? 'Menü schließen' : 'Menü öffnen');
    menu.hidden = !open; document.body.classList.toggle('menu-open', open);
  }
  btn.addEventListener('click', function () { set(btn.getAttribute('aria-expanded') !== 'true'); });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) set(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { set(false); btn.focus({ preventScroll: true }); } });
  addEventListener('resize', function () { if (innerWidth >= 1080) set(false); });
})();

/* ---------- Probetraining buchen ---------- */
(function () {
  var form = document.getElementById('booking'); if (!form || !window.P4P_PLAN) return;
  var slotsBox = document.getElementById('b-slots');
  var TAGE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  var chosen = null;

  function kurs() { return form.querySelector('input[name="kurs"]:checked').value; }

  function nextDates(k) {
    var now = new Date(), out = [];
    for (var add = 0; add < 14; add++) {
      var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + add);
      window.P4P_PLAN.forEach(function (p) {
        if (p.kurs !== k || p.tag !== d.getDay()) return;
        var hm = p.zeit.split(':'), at = new Date(d); at.setHours(+hm[0], +hm[1], 0, 0);
        if (at - now > 2 * 3600 * 1000) out.push({ at: at, p: p });
      });
    }
    return out.slice(0, 6);
  }
  function label(x) {
    return TAGE[x.at.getDay()] + ' ' + x.at.getDate() + '.' + (x.at.getMonth() + 1) + '. · ' + x.p.zeit;
  }
  function renderSlots() {
    chosen = null; var es = document.getElementById('e-slot'); if (es) es.textContent = '';
    var k = kurs(), list = nextDates(k);
    slotsBox.innerHTML = '';
    if (!list.length) { slotsBox.innerHTML = '<p class="muted">Gerade keine Termine. Schreib uns auf <a href="https://www.instagram.com/p4paugsburg/" target="_blank" rel="noopener">Instagram</a>, wir finden einen.</p>'; return; }
    list.forEach(function (x, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'slot-btn'; b.setAttribute('aria-pressed', 'false');
      b.innerHTML = '<b>' + TAGE[x.at.getDay()] + ' ' + x.at.getDate() + '.' + (x.at.getMonth() + 1) + '.</b><small>' + x.p.zeit + ' Uhr</small>';
      b.setAttribute('data-at', x.at.toISOString());
      b.addEventListener('click', function () {
        slotsBox.querySelectorAll('.slot-btn').forEach(function (o) { o.setAttribute('aria-pressed', 'false'); });
        b.setAttribute('aria-pressed', 'true'); chosen = x;
        document.getElementById('e-slot').textContent = '';
      });
      slotsBox.appendChild(b);
    });
    form.querySelector('.kid-only').hidden = k !== 'Kinder';
    var ln = document.getElementById('l-name'); if (ln) ln.textContent = k === 'Kinder' ? 'Dein Name (Elternteil)' : 'Dein Name';
  }

  // Kurs aus der Adresse übernehmen (z. B. index.html?kurs=MMA#probetraining)
  var m = location.search.match(/[?&]kurs=([^&]+)/);
  if (m) {
    var want = decodeURIComponent(m[1].replace(/\+/g, ' '));
    var r = form.querySelector('input[name="kurs"][value="' + want + '"]'); if (r) r.checked = true;
  }
  form.querySelectorAll('input[name="kurs"]').forEach(function (r) { r.addEventListener('change', renderSlots); });
  renderSlots();
  document.addEventListener('p4p:plan', renderSlots);

  // Info-Leiste: nächstes freies Probetraining (gleiche Termine wie im Formular)
  var nt = document.getElementById('next-trial');
  if (nt) {
    var best = null;
    ['BJJ Gi', 'No-Gi', 'MMA', 'Kinder'].forEach(function (k) { var l = nextDates(k); if (l[0] && (!best || l[0].at < best.at)) best = l[0]; });
    if (best) {
      nt.textContent = label(best) + ' · ' + best.p.kurs;
      nt.addEventListener('click', function () {
        var r = form.querySelector('input[name="kurs"][value="' + best.p.kurs + '"]'); if (r) { r.checked = true; renderSlots(); }
        var btn = slotsBox.querySelector('[data-at="' + best.at.toISOString() + '"]'); if (btn) btn.click();
      });
    }
  }

  form.addEventListener('input', function (e) { var t = e.target; if (t.getAttribute('aria-invalid') === 'true') { t.setAttribute('aria-invalid', 'false'); var er = t.parentElement.querySelector('.err'); if (er) er.textContent = ''; } });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var first = null;
    function val(id) { return document.getElementById(id).value.trim(); }
    function check(el, errId, good, msg) {
      document.getElementById(errId).textContent = good ? '' : msg;
      if (el) el.setAttribute('aria-invalid', String(!good));
      if (!good && !first) first = el || slotsBox.querySelector('button');
    }
    check(null, 'e-slot', !!chosen, 'Bitte wähle einen Termin.');
    check(document.getElementById('f-name'), 'e-name', val('f-name').length > 1, 'Bitte gib deinen Namen ein.');
    check(document.getElementById('f-mail'), 'e-mail', /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val('f-mail')), 'Bitte gib eine gültige E-Mail-Adresse ein.');
    if (kurs() === 'Kinder') { var ag = +val('f-age'); check(document.getElementById('f-age'), 'e-age', ag >= 1 && ag <= 17, 'Bitte gib das Alter deines Kindes an.'); }
    if (first) { first.focus(); return; }

    var data = {
      kurs: kurs(), termin: chosen.at.toISOString(), termin_text: label(chosen) + ' Uhr',
      name: val('f-name'), email: val('f-mail'), telefon: val('f-phone'),
      alter_kind: val('f-age'), nachricht: val('f-msg'), quelle: 'website',
      hp: (document.getElementById('f-web') || {}).value || '', dauer_s: Math.round((Date.now() - FORM_START) / 1000)
    };
    /* Spam-Schutz: verstecktes Feld ausgefüllt oder in unter 3 Sekunden abgeschickt = Bot, still ignorieren */
    if (data.hp || data.dauer_s < 3) { done(); return; }
    var btn = document.getElementById('b-submit'), status = document.getElementById('form-status');
    function done() {
      form.querySelectorAll('.step, #b-submit, .fine').forEach(function (el) { el.hidden = true; });
      status.textContent = '';
      var KURSNAME = { 'Kinder': 'Kindertraining' }; var at = chosen.at;
      document.getElementById('done-text').textContent = (KURSNAME[data.kurs] || data.kurs) + ' am ' + TAGE_LANG[at.getDay()] + ', ' + at.getDate() + '.' + (at.getMonth() + 1) + '., um ' + chosen.p.zeit + ' Uhr. Die Bestätigung mit Adresse und Mitbring-Liste ist an ' + data.email + ' unterwegs. Bis bald auf der Matte!';
      var d = document.getElementById('done'); d.style.display = 'block'; d.focus();
    }
    if (!N8N_WEBHOOK_URL) { done(); return; }
    btn.disabled = true; btn.textContent = 'Wird gesendet …';
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 10000);
    fetch(N8N_WEBHOOK_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { clearTimeout(timer); if (!r.ok) throw new Error(r.status); done(); })
      .catch(function () {
        clearTimeout(timer);
        if (!LIVE_HOST) { done(); return; }
        btn.disabled = false; btn.textContent = 'Probetraining anfragen →';
        status.textContent = 'Das hat gerade nicht geklappt. Versuch es gleich nochmal oder schreib uns auf Instagram (@p4paugsburg).';
      });
  });
})();


/* ---------- Nachricht-Feld nur bei Bedarf ---------- */
(function () {
  var b = document.getElementById('add-msg'), box = document.getElementById('msg-box'); if (!b || !box) return;
  b.addEventListener('click', function () { box.hidden = false; b.hidden = true; document.getElementById('f-msg').focus(); });
})();

/* ---------- Kopf: dunkel hinterlegen, sobald gescrollt ---------- */
(function () {
  var hd = document.getElementById('hd'); if (!hd) return;
  function u() { hd.classList.toggle('is-solid', scrollY > 30); }
  addEventListener('scroll', u, { passive: true }); u();
})();

/* ---------- Stundenplan: heute markieren ---------- */
(function () {
  var d = document.querySelector('.day[data-day="' + new Date().getDay() + '"]'); if (d) d.classList.add('is-today');
})();

/* ---------- Klebeband „Als Nächstes“ ---------- */
(function () {
  function nextUp() {
  var el = document.querySelector('[data-next]'); if (!el || !window.P4P_PLAN) return;
  var K = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'], now = new Date(), t = now.getDay(), mins = now.getHours() * 60 + now.getMinutes();
  function m(s) { var p = s.split(':'); return +p[0] * 60 + +p[1]; }
  for (var i = 0; i < 8; i++) {
    var d = (t + i) % 7;
    var hit = window.P4P_PLAN.filter(function (p) { return p.tag === d && (i > 0 || m(p.bis) > mins); })[0];
    if (hit) {
      var laeuft = i === 0 && m(hit.zeit) <= mins;
      el.textContent = (laeuft ? 'Gerade auf der Matte: ' : 'Als Nächstes: ') + (i === 0 ? 'heute ' : i === 1 ? 'morgen ' : K[d] + ' ') + hit.zeit + ' · ' + hit.kurs;
      return;
    }
  }
  }
  nextUp(); document.addEventListener('p4p:plan', nextUp);
})();

/* ---------- Mobiler Knopf: nur zeigen, wenn kein anderer Probetraining-Knopf sichtbar ist ---------- */
(function () {
  var sticky = document.querySelector('.sticky'); if (!sticky || !('IntersectionObserver' in window)) return;
  var form = document.getElementById('probetraining'), fv = false, inl = new Set();
  document.querySelectorAll('main a.tp, main .hero, main .ph, .ft').forEach(function (b) {
    new IntersectionObserver(function (e) { e[0].isIntersecting ? inl.add(b) : inl.delete(b); upd(); }).observe(b);
  });
  function nearEnd() { var d = document.documentElement; return (window.scrollY || d.scrollTop) + window.innerHeight >= d.scrollHeight - 260; }
  addEventListener('scroll', function () { upd(); }, { passive: true });
  function upd() { var s = !fv && !inl.size && !nearEnd(); sticky.classList.toggle('show', s); sticky.setAttribute('aria-hidden', String(!s)); sticky.querySelector('a').tabIndex = s ? 0 : -1; }
  if (form) new IntersectionObserver(function (e) { fv = e[0].isIntersecting; upd(); }, { rootMargin: '0px 0px -20% 0px' }).observe(form);
  upd();
})();

/* ---------- Logo beim Scrollen verkleinern ---------- */
(function () {
  var hd = document.getElementById('hd'); if (!hd) return;
  function upd() { hd.classList.toggle('is-scrolled', (window.scrollY || document.documentElement.scrollTop) > 60); }
  addEventListener('scroll', upd, { passive: true }); upd();
})();

/* BJJ-Gürtel um den Stundenplan: gefaltete Ecken, Nähte, gebundener Knoten */
(function () {
  var NS = 'http://www.w3.org/2000/svg', uid = 0;
  function el(n, a, kids) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); (kids || []).forEach(function (c) { e.appendChild(c); }); return e; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1]]; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1]]; }
  function mul(a, k) { return [a[0] * k, a[1] * k]; }
  function len(a) { return Math.hypot(a[0], a[1]); }
  function nrm(a) { var l = len(a); return [a[0] / l, a[1] / l]; }
  function lerp(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
  function pts(arr) { return arr.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '); }
  /* Ein Stück Gürtel: Viereck o0-o1 (Außenkante) / i1-i0 (Innenkante) */
  function band(g, defs, o0, o1, i1, i0, opt) {
    opt = opt || {}; var id = 'bfb' + (++uid);
    var w = len(sub(i0, o0)), bw0 = w * .45;
    var gr = el('linearGradient', { id: id + 'g', gradientUnits: 'userSpaceOnUse', x1: o0[0], y1: o0[1], x2: i0[0], y2: i0[1] });
    (opt.light ? [[0, '#2c2c2a'], [.18, '#1e1e1c'], [.5, '#262624'], [.85, '#1a1a18'], [1, '#0e0e0d']]
               : [[0, '#1c1c1a'], [.18, '#101010'], [.5, '#171716'], [.85, '#0d0d0c'], [1, '#050505']])
      .forEach(function (x) { gr.appendChild(el('stop', { offset: x[0], 'stop-color': x[1] })); });
    defs.appendChild(gr);
    var poly = pts([o0, o1, i1, i0]);
    defs.appendChild(el('clipPath', { id: id + 'c' }, [el('polygon', { points: poly })]));
    g.appendChild(el('polygon', { points: poly, fill: 'url(#' + id + 'g)' }));
    var st = el('g', { 'clip-path': 'url(#' + id + 'c)', fill: 'none' }); g.appendChild(st);
    var n = Math.max(4, Math.round(w / 3.2)), dir = nrm(sub(o1, o0)), ext = mul(dir, 400);
    for (var k = 1; k < n; k++) {
      var t = k / n, a = lerp(o0, i0, t), b = lerp(o1, i1, t);
      st.appendChild(el('line', { x1: a[0] - ext[0], y1: a[1] - ext[1], x2: b[0] + ext[0], y2: b[1] + ext[1], stroke: k % 2 ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.6)', 'stroke-width': k % 2 ? .7 : .6 }));
    }
    /* Kanten: oben Licht, unten Schatten */
    g.appendChild(el('line', { x1: o0[0], y1: o0[1], x2: o1[0], y2: o1[1], stroke: 'rgba(255,255,255,.16)', 'stroke-width': 1 }));
    g.appendChild(el('line', { x1: i0[0], y1: i0[1], x2: i1[0], y2: i1[1], stroke: 'rgba(0,0,0,.7)', 'stroke-width': 1 }));
    if (opt.rank) { /* Schwarzgurt-Balken: rot mit weißen Tapes */
      var r0 = opt.rank[0], r1 = opt.rank[1];
      var A = lerp(o0, o1, r0), B = lerp(o0, o1, r1), C = lerp(i0, i1, r1), D = lerp(i0, i1, r0);
      g.appendChild(el('polygon', { points: pts([A, B, C, D]), fill: '#a8121a' }));
      for (var s2 = 0; s2 < 4; s2++) {
        var t0 = r0 + (r1 - r0) * (.2 + s2 * .17), t1 = t0 + (r1 - r0) * .08;
        g.appendChild(el('polygon', { points: pts([lerp(o0, o1, t0), lerp(o0, o1, t1), lerp(i0, i1, t1), lerp(i0, i1, t0)]), fill: '#f1eee5' }));
      }
      g.appendChild(el('line', { x1: A[0], y1: A[1], x2: D[0], y2: D[1], stroke: 'rgba(0,0,0,.45)', 'stroke-width': 1 }));
    }
    if (opt.ends) { /* abgenähte Enden */
      [[.0, .035], [1, .965]].forEach(function (e) {
        var L0 = len(sub(o1, o0)), tt = Math.min(.5, bw0 / L0);
        var t = e[0] === 0 ? tt : 1 - tt;
        var a = lerp(o0, o1, t), b = lerp(i0, i1, t);
        g.appendChild(el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: 'rgba(255,255,255,.12)', 'stroke-width': .8, 'stroke-dasharray': '2 1.6' }));
      });
    }
    if (opt.crease) { /* Faltkante an der Ecke */
      var c = opt.crease;
      g.appendChild(el('line', { x1: c[0][0], y1: c[0][1], x2: c[1][0], y2: c[1][1], stroke: 'rgba(0,0,0,.8)', 'stroke-width': 2 }));
      g.appendChild(el('line', { x1: c[0][0] + 1, y1: c[0][1] + .5, x2: c[1][0] + 1, y2: c[1][1] + .5, stroke: 'rgba(255,255,255,.13)', 'stroke-width': 1 }));
    }
  }
  /* gerades Stück von p nach q, Breite w */
  function strip(g, defs, p, q, w, opt) {
    var d = nrm(sub(q, p)), nn = [-d[1], d[0]], h = mul(nn, w / 2);
    band(g, defs, sub(p, h), sub(q, h), add(q, h), add(p, h), opt);
  }
  function draw(bf) {
    var W = bf.clientWidth, H = bf.clientHeight; if (!W || !H) return;
    var vw = innerWidth, bw = vw < 700 ? 13 : vw < 1080 ? 19 : 24, ov = bw * .6;
    var old = bf.querySelector('.bfs'); if (old) old.remove();
    var defs = el('defs', {}), g = el('g', {});
    var fid = 'bff' + (++uid);
    /* feine Stoffstruktur + weicher Schatten unter jedem Stück */
    defs.appendChild(el('filter', { id: fid, x: '-10%', y: '-10%', width: '120%', height: '140%' }, [
      el('feTurbulence', { type: 'fractalNoise', baseFrequency: '.95', numOctaves: 2, seed: 7, result: 'n' }),
      el('feColorMatrix', { in: 'n', type: 'matrix', values: '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .55 -.12', result: 'nw' }),
      el('feComposite', { in: 'nw', in2: 'SourceGraphic', operator: 'in', result: 'tex' }),
      el('feDropShadow', { in: 'SourceGraphic', dx: 0, dy: bw * .18, stdDeviation: bw * .22, 'flood-color': '#000', 'flood-opacity': .32, result: 'sh' }),
      el('feMerge', {}, [el('feMergeNode', { in: 'sh' }), el('feMergeNode', { in: 'SourceGraphic' }), el('feMergeNode', { in: 'tex' })])
    ]));
    var svg = el('svg', { class: 'bfs', width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, 'aria-hidden': 'true', focusable: 'false' }, [defs, g]);
    function piece(p, q, w, opt) { var pg = el('g', { filter: 'url(#' + fid + ')' }); g.appendChild(pg); strip(pg, defs, p, q, w, opt); return pg; }
    var c = bw / 2;
    /* vier Stücke, leicht schief, an den Ecken übereinander gelegt */
    piece([c + 2, -ov], [c - 1, H + ov * .7], bw, { light: 1, ends: 1 });          /* links */
    piece([W - c - 1, -ov * .6], [W - c + 2, H + ov], bw, { light: 1, ends: 1 });  /* rechts */
    piece([-ov * .7, H - c + 2], [W + ov * .5, H - c - 3], bw, { ends: 1 });        /* unten */
    piece([-ov, c + 4], [W + ov * .8, c - 2], bw, { ends: 1 });                     /* oben */
    /* Knoten auf dem unteren Stück, Enden hängen nach unten raus */
    var s = bw / 24, kx = W - (vw < 700 ? 70 : vw < 1080 ? 120 : 170), K = [kx, H - c + 2 - 5 * kx / W];
    function P(x, y) { return [K[0] + x * s, K[1] + y * s]; }
    piece(P(-6, 8), P(-46, 112), bw, { light: 1, ends: 1 });
    piece(P(6, 8), P(40, 124), bw, { rank: [.52, .86], ends: 1 });
    var body = [P(-28, -24), P(27, -26), P(31, 21), P(-27, 26)];
    var bid = 'bfk' + (++uid), kgp = el('g', { filter: 'url(#' + fid + ')' }); g.appendChild(kgp);
    defs.appendChild(el('clipPath', { id: bid }, [el('polygon', { points: pts(body) })]));
    var bg = el('linearGradient', { id: bid + 'g', x1: 0, y1: 0, x2: 0, y2: 1 });
    [[0, '#33332f'], [.45, '#181817'], [1, '#090909']].forEach(function (x) { bg.appendChild(el('stop', { offset: x[0], 'stop-color': x[1] })); });
    defs.appendChild(bg);
    kgp.appendChild(el('polygon', { points: pts(body), fill: 'url(#' + bid + 'g)', stroke: '#030303', 'stroke-width': 1.4, 'stroke-linejoin': 'round' }));
    var kg = el('g', { 'clip-path': 'url(#' + bid + ')' }); kgp.appendChild(kg);
    strip(kg, defs, P(-44, -32), P(44, 32), bw * .8, { light: 1 });
    kgp.appendChild(el('polyline', { points: pts([P(-27, -23), P(25, -25)]), fill: 'none', stroke: 'rgba(255,255,255,.2)', 'stroke-width': 1 }));
    bf.appendChild(svg); bf.classList.add('bf--svg');
  }
  function all() { document.querySelectorAll('.bf').forEach(draw); }
  if (!document.querySelector('.bf')) return;
  all();
  if ('ResizeObserver' in window) { var ro = new ResizeObserver(function () { clearTimeout(ro.t); ro.t = setTimeout(all, 60); }); document.querySelectorAll('.bf').forEach(function (b) { ro.observe(b); }); }
  else addEventListener('resize', all);
})();
