/* =========================================================
   P4P Augsburg – Seitenskript
   ========================================================= */

/* Anfragen gehen an diesen n8n-Webhook. Leer = Vorschau (nur Danke-Meldung). */
var N8N_WEBHOOK_URL = '';

/* Google-Bewertungen: echte Bewertungen hier eintragen (oder später per n8n/Places API füllen).
   Solange die Liste leer ist, bleibt der Abschnitt unsichtbar. Keine erfundenen Bewertungen!
   Beispiel: { name: 'Vorname N.', sterne: 5, text: '…' } */
var REVIEWS = [];

/* ---------- Neue Seite immer oben öffnen (außer bei Sprungmarke wie #probetraining) ---------- */
(function () {
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  function toTop() {
    if (location.hash) return;
    window.scrollTo(0, 0); document.documentElement.scrollTop = 0; document.body.scrollTop = 0;
  }
  toTop();
  window.addEventListener('DOMContentLoaded', toTop);
  window.addEventListener('load', toTop);
  window.addEventListener('pageshow', function (e) { if (e.persisted) toTop(); });
})();

/* ---------- Fotos: fehlt ein Bild, Platzhalter zeigen ---------- */
document.querySelectorAll('.ph img').forEach(function (img) {
  function fail() { var f = img.parentElement; f.classList.add('failed'); if (img.alt) f.setAttribute('data-label', 'Foto folgt · ' + img.alt.replace(/ NAME$/, '')); }
  if (img.complete && img.naturalWidth === 0) fail();
  img.addEventListener('error', fail);
});

/* ---------- Hero-Video nur, wenn die Datei existiert ---------- */
(function () {
  var v = document.querySelector('.hero-video'); if (!v) return;
  if (window.matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  v.addEventListener('canplay', function () { v.classList.add('ready'); v.play().catch(function () {}); }, { once: true });
  v.addEventListener('error', function () { v.remove(); }, true);
  v.load();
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
    chosen = null;
    var k = kurs(), list = nextDates(k);
    slotsBox.innerHTML = '';
    if (!list.length) { slotsBox.innerHTML = '<p class="muted">Gerade keine Termine. Schreib uns kurz, wir finden einen.</p>'; return; }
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
  }

  // Kurs aus der Adresse übernehmen (z. B. index.html?kurs=MMA#probetraining)
  var m = location.search.match(/[?&]kurs=([^&]+)/);
  if (m) {
    var want = decodeURIComponent(m[1].replace(/\+/g, ' '));
    var r = form.querySelector('input[name="kurs"][value="' + want + '"]'); if (r) r.checked = true;
  }
  form.querySelectorAll('input[name="kurs"]').forEach(function (r) { r.addEventListener('change', renderSlots); });
  renderSlots();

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
    if (first) { first.focus(); return; }

    var data = {
      kurs: kurs(), termin: chosen.at.toISOString(), termin_text: label(chosen) + ' Uhr',
      name: val('f-name'), email: val('f-mail'), telefon: val('f-phone'),
      alter_kind: val('f-age'), nachricht: val('f-msg'), quelle: 'website'
    };
    var btn = document.getElementById('b-submit'), status = document.getElementById('form-status');
    function done() {
      form.querySelectorAll('.step, #b-submit, .fine').forEach(function (el) { el.hidden = true; });
      status.textContent = '';
      document.getElementById('done-text').textContent = data.kurs + ' am ' + data.termin_text + '. Wir bestätigen dir den Termin per E-Mail an ' + data.email + '.';
      var d = document.getElementById('done'); d.style.display = 'block'; d.focus();
    }
    if (!N8N_WEBHOOK_URL) { done(); return; }
    btn.disabled = true; btn.textContent = 'Wird gesendet …';
    fetch(N8N_WEBHOOK_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
      .then(function (r) { if (!r.ok) throw new Error(r.status); done(); })
      .catch(function () {
        btn.disabled = false; btn.textContent = 'Probetraining anfragen';
        status.textContent = 'Das hat gerade nicht geklappt. Versuch es gleich nochmal oder schreib uns auf Instagram: @p4paugsburg';
      });
  });
})();

/* ---------- Bewertungen (nur wenn echte vorhanden) ---------- */
(function () {
  var sec = document.getElementById('bewertungen'); if (!sec || !REVIEWS.length) return;
  var box = document.getElementById('reviews');
  REVIEWS.slice(0, 3).forEach(function (r) {
    var el = document.createElement('figure'); el.className = 'review';
    var stars = document.createElement('div'); stars.className = 'stars';
    stars.setAttribute('aria-label', r.sterne + ' von 5 Sternen'); stars.textContent = '★★★★★'.slice(0, r.sterne);
    var q = document.createElement('blockquote'); q.textContent = r.text;
    var c = document.createElement('figcaption'); c.textContent = r.name;
    el.appendChild(stars); el.appendChild(q); el.appendChild(c); box.appendChild(el);
  });
  sec.hidden = false;
})();

/* ---------- Menü (Handy/Tablet) ---------- */
(function () {
  var btn = document.querySelector('.menu-btn'), menu = document.getElementById('menu'); if (!btn || !menu) return;
  function set(open) {
    btn.setAttribute('aria-expanded', String(open)); btn.setAttribute('aria-label', open ? 'Menü schließen' : 'Menü öffnen');
    menu.hidden = !open; document.body.style.overflow = open ? 'hidden' : '';
  }
  btn.addEventListener('click', function () { set(btn.getAttribute('aria-expanded') !== 'true'); });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) set(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') set(false); });
})();

/* ---------- Mobiler Button: nach dem Hero zeigen, beim Formular ausblenden ---------- */
(function () {
  var sticky = document.querySelector('.sticky'); if (!sticky || !('IntersectionObserver' in window)) return;
  var hero = document.querySelector('.hero, .page-hero'), form = document.getElementById('probetraining');
  var heroVisible = true, formVisible = false;
  function upd() { sticky.classList.toggle('show', !heroVisible && !formVisible); }
  if (hero) new IntersectionObserver(function (e) { heroVisible = e[0].isIntersecting; upd(); }).observe(hero);
  if (form) new IntersectionObserver(function (e) { formVisible = e[0].isIntersecting; upd(); }, { rootMargin: '0px 0px -20% 0px' }).observe(form);
  if (!hero) { heroVisible = false; upd(); }
})();

/* ---------- Stundenplan: Tages-Tabs auf dem Handy, heute vorausgewählt ---------- */
(function () {
  var tabs = document.querySelector('.day-tabs'), week = document.querySelector('#stundenplan .week'); if (!tabs || !week) return;
  document.documentElement.classList.add('js');
  var days = week.querySelectorAll('.day'), KURZ = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  var today = new Date().getDay(), start = null;
  days.forEach(function (d, i) {
    var n = +d.getAttribute('data-day'), b = document.createElement('button');
    b.type = 'button'; b.setAttribute('role', 'tab'); b.textContent = KURZ[n]; b.id = 'tab-' + n;
    d.setAttribute('aria-labelledby', b.id);
    b.addEventListener('click', function () { show(i); });
    tabs.appendChild(b);
    if (start === null && n >= today && today !== 0) start = i;
  });
  function show(i) {
    days.forEach(function (d, j) { d.classList.toggle('on', i === j); });
    tabs.querySelectorAll('button').forEach(function (b, j) { b.setAttribute('aria-selected', String(i === j)); });
  }
  show(start === null ? 0 : start);
})();

/* ---------- Nachricht-Feld nur bei Bedarf ---------- */
(function () {
  var b = document.getElementById('add-msg'), box = document.getElementById('msg-box'); if (!b || !box) return;
  b.addEventListener('click', function () { box.hidden = false; b.hidden = true; document.getElementById('f-msg').focus(); });
})();
