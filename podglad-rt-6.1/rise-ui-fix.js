/* Rises — opiekun interfejsu (v3.43.1).
 *
 * v3.43.1: przestał przeszkadzać w przewijaniu. Nie rusza niczego, co leży
 * w liście przewijanej palcem, nie dosuwa widoku, gdy palec jest na ekranie,
 * i nie robi tego na okrągło — tylko gdy naprawdę coś wystaje.
 *
 *
 * Powód: ekran zakładania konta miał DWIE karty wyboru („Osobiste" i „Biznesowe")
 * w jednym rzędzie bez zawijania. Na telefonie druga karta wychodziła za prawą
 * krawędź — była w kodzie, ale nie było jak jej dotknąć. Użytkownik słusznie
 * zapytał „jak niby mam założyć konto biznesowe?", a odpowiedź brzmiała:
 * nie da się, bo przycisk jest poza ekranem.
 *
 * Ten moduł nie zmienia logiki aplikacji. Pilnuje tylko, żeby nic nie było
 * ukryte za krawędzią ekranu i żeby każdy przycisk dał się dotknąć:
 *  - wszystkie rzędy elementów mogą się zawijać,
 *  - żaden element nie jest węższy niż minimalna szerokość czytelna dla palca,
 *  - jeśli coś jednak wystaje, dosuwamy to w widok.
 *
 * Uruchamia się przy starcie i po każdej zmianie ekranu. Nie pokazuje nic
 * od siebie — nie ma własnego interfejsu.
 */
(function (root) {
  'use strict';

  var MIN_TAP = 40;          // px — poniżej tego palec nie trafi
  var checked = 0;
  var fixed = 0;
  var touching = false;      // palec na ekranie — nic nie ruszamy
  var SCROLLING = '.contacts-list,.messages-list,.settings-content,.profile-content,.tab-view,.rs-clist,.rs-live-list,.rm-body,.modal-list,.directory-list';

  function insideScroller(n) {
    var p = n;
    while (p && p.nodeType === 1) {
      if (p.matches && p.matches(SCROLLING)) return true;
      p = p.parentNode;
    }
    return false;
  }

  function doc() { return root.document; }

  /* Elementy, które mogą być rzędem przycisków/kart: mają display:flex i kilkoro dzieci. */
  function rowCandidates() {
    var d = doc();
    if (!d || !d.querySelectorAll) return [];
    var out = [];
    var nodes = d.querySelectorAll('div,section,nav,ul');
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.children && n.children.length >= 2 && n.children.length <= 6) out.push(n);
    }
    return out;
  }

  function styleOf(n) {
    try { return root.getComputedStyle ? root.getComputedStyle(n) : null; } catch (e) { return null; }
  }

  /* 1. Rzędy, które wystają poza ekran, dostają zawijanie. */
  function fixOverflowRows() {
    var rows = rowCandidates();
    var w = root.innerWidth || 360;
    for (var i = 0; i < rows.length; i++) {
      var n = rows[i];
      var s = styleOf(n);
      if (!s) continue;
      if (s.display !== 'flex') continue;
      if (s.flexWrap === 'wrap' || s.flexWrap === 'wrap-reverse') continue;
      if (s.flexDirection && s.flexDirection.indexOf('column') === 0) continue;

      checked++;
      // szerokość treści większa niż ekran = coś jest poza krawędzią
      var need = n.scrollWidth || 0;
      if (need > w - 8 && !insideScroller(n)) {
        n.style.flexWrap = 'wrap';
        fixed++;
      }
    }
  }

  /* 2. Przyciski mniejsze niż palec — powiększamy do dotykalnych. */
  function fixTinyTargets() {
    var d = doc();
    if (!d || !d.querySelectorAll) return;
    var nodes = d.querySelectorAll('button,[role="button"]');
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      var r = null;
      try { r = n.getBoundingClientRect(); } catch (e) { r = null; }
      if (!r || !r.height) continue;
      if (r.height < MIN_TAP || r.width < MIN_TAP) {
        n.style.minHeight = MIN_TAP + 'px';
        n.style.minWidth = MIN_TAP + 'px';
        fixed++;
      }
    }
  }

  /* 3. Cokolwiek wystaje w prawo — dosuwamy w widok (bez ruszania układu). */
  function pullIntoView() {
    var d = doc();
    if (!d || !d.querySelectorAll) return;
    var w = root.innerWidth || 360;
    var nodes = d.querySelectorAll('button,a,input,textarea,select');
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      var r = null;
      try { r = n.getBoundingClientRect(); } catch (e) { r = null; }
      if (!r || !r.width) continue;
      if (insideScroller(n)) continue;      /* w liście palec rządzi — nie skaczemy */
      if (r.right > w + 2 && r.width < w * 1.6) {
        try { n.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) {}
        fixed++;
        break;   // jedno na raz, żeby nie skakać po ekranie
      }
    }
  }

  function sweep() {
    if (touching) return;                   /* palec na ekranie: nie dotykamy układu */
    try { fixOverflowRows(); } catch (e) {}
    try { fixTinyTargets(); } catch (e) {}
    try { pullIntoView(); } catch (e) {}
  }

  var timer = null;
  function scheduleSweep() {
    if (timer) return;
    timer = setTimeout(function () {
      timer = null;
      sweep();
    }, 700);
  }

  function boot() {
    var d = doc();
    if (!d || !d.body) { setTimeout(boot, 300); return; }
    sweep();
    // ekran zmienia się bez przeładowania — pilnujemy zmian w drzewie
    try {
      var mo = new root.MutationObserver(function () { scheduleSweep(); });
      mo.observe(d.body, { childList: true, subtree: true });
    } catch (e) {
      setInterval(sweep, 2000);
    }
    if (d.addEventListener) {
      d.addEventListener('click', function () { setTimeout(sweep, 250); }, true);
      d.addEventListener('touchstart', function () { touching = true; }, { passive: true, capture: true });
      d.addEventListener('touchend', function () { touching = false; scheduleSweep(); }, { passive: true, capture: true });
      d.addEventListener('touchcancel', function () { touching = false; }, { passive: true, capture: true });
    }
  }

  root.RISE_UI_FIX = {
    boot: boot,
    sweep: sweep,
    stats: function () { return { checked: checked, fixed: fixed }; }
  };

  if (root.document && root.document.readyState === 'loading') {
    root.document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(typeof window !== 'undefined' ? window : globalThis);
