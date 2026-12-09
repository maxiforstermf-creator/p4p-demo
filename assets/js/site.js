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

/* ---------- Logo oben links: auf der Startseite sanft nach ganz oben statt neu laden ---------- */
(function () {
  var brand = document.querySelector('.brand'); if (!brand || !document.getElementById('h-hero')) return;
  brand.addEventListener('click', function (e) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return;
    e.preventDefault();
    var burger = document.querySelector('.burger');
    if (burger && burger.getAttribute('aria-expanded') === 'true') burger.click();
    var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' });
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  });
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

/* Bilder schon vorab dekodieren, damit beim Scrollen nichts nachlädt */
addEventListener('load', function () {
  [].forEach.call(document.images, function (im) { if (im.decode) im.decode().catch(function () {}); });
});

/* Hero-Slideshow pausieren, sobald sie aus dem Bild ist (spart Akku und Rechenleistung beim Scrollen) */
(function () {
  var h = document.querySelector('.hero'); if (!h || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(function (e) { h.classList.toggle('hero--off', !e[0].isIntersecting); }).observe(h);
})();

/* ---------- MMA-Käfig: Schriftzug im Zaun passend einpassen ---------- */
(function(){function fit(){document.querySelectorAll('.cage__t').forEach(function(t){var a=+t.getAttribute('data-avail');t.removeAttribute('textLength');var f=+t.getAttribute('font-size');for(var n=0;n<12&&t.getComputedTextLength()>a;n++){f*=0.95;t.setAttribute('font-size',f.toFixed(1));t.setAttribute('letter-spacing',(f*0.14).toFixed(1));}});}if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fit);fit();})();
