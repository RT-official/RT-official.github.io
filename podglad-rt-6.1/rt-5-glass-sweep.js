/* RT 5.6 — sweep szkła RTT na ekrany poboczne.
   PIN/blokada i część dialogów bundla nie mają klas, tylko style inline
   (płaski ciemny panel, szary input) — CSS ich nie łapie. Ten skrypt
   rozpoznaje je po kształcie (pełnoekranowa nakładka, karta z inputem/
   przyciskami, klawiatura PIN) i oznacza klasami rt5-glass-*, które
   rt-5-theme.css maluje szkłem RTT z !important (wygrywa ze style inline). */
(function () {
  'use strict';
  var SKIP = '.tab-bar,.contacts-list,.directory-list,.messages-list,#rt5-welcome,.rt5-more-menu,#rt5-code-view,#rt5-mode-switch,#rt6-logout-confirm';
  function insideSkip(el) { return el.closest && el.closest(SKIP); }
  function tag(el, cls) { if (el && el.classList && !el.classList.contains(cls)) el.classList.add(cls); }

  function tagControls(card) {
    if (!card || !card.querySelectorAll) return;
    card.querySelectorAll('button').forEach(function (b) {
      var s = (b.getAttribute('style') || '').toLowerCase();
      /* główny przycisk: zielony/emerald gradient bundla zostaje akcentem */
      if (/16,\s*185,\s*129|#10b981|#059669|emerald|0,\s*200,\s*120/.test(s)) tag(b, 'rt5-glass-primary');
      else tag(b, 'rt5-glass-btn');
    });
    card.querySelectorAll('input,textarea,select').forEach(function (i) { tag(i, 'rt5-glass-input'); });
  }

  function looksLikeCard(el) {
    if (!el || el.nodeType !== 1 || insideSkip(el)) return false;
    var s = (el.getAttribute && el.getAttribute('style')) || '';
    var hasControls = el.querySelector && el.querySelector('input,textarea,select,button');
    if (!hasControls) return false;
    /* karta bundla: inline background + borderRadius, albo maxWidth */
    return /border-radius\s*:/i.test(s) && /(background|max-width)\s*:/i.test(s);
  }

  function scan(root) {
    if (!root || root.nodeType !== 1) root = document.body;
    if (!root) return;
    var vw = window.innerWidth || 390, vh = window.innerHeight || 844;

    /* 1) Pełnoekranowe nakładki (PIN, blokada, dialogi inline) */
    var candidates = [];
    if (root !== document.body) candidates.push(root);
    root.querySelectorAll && root.querySelectorAll('div,section,form').forEach(function (el) { candidates.push(el); });
    candidates.forEach(function (el) {
      if (!el.style || insideSkip(el) || el.id === 'root') return;
      var pos = el.style.position;
      var cs = null;
      if (pos !== 'fixed' && pos !== 'absolute') {
        /* tylko elementy z inline style mogą być nakładką bundla — tanio odsiewamy resztę */
        if (!el.getAttribute('style')) return;
        try { cs = getComputedStyle(el); } catch (e) { return; }
        pos = cs.position;
        if (pos !== 'fixed' && pos !== 'absolute') return;
      }
      var r = el.getBoundingClientRect();
      if (r.width < vw * 0.72 || r.height < vh * 0.45) return;
      if (!el.querySelector('input,button,h1,h2,h3')) return;
      tag(el, 'rt5-glass-overlay');
      /* karta = bezpośrednie dziecko wyglądające jak panel, inaczej pierwsze dziecko-div */
      var card = null;
      for (var i = 0; i < el.children.length; i++) {
        if (looksLikeCard(el.children[i])) { card = el.children[i]; break; }
      }
      if (!card && el.children.length === 1 && el.children[0].tagName === 'DIV') card = el.children[0];
      if (card) { tag(card, 'rt5-glass-card'); tagControls(card); }
      else tagControls(el);
    });

    /* 2) Ekran PIN/blokady po tekście — nawet bez nakładki fixed */
    root.querySelectorAll && root.querySelectorAll('h1,h2,h3').forEach(function (h) {
      var t = (h.textContent || '').trim();
      if (!/^(Ustaw PIN|Powtórz PIN|Wpisz PIN|Podaj PIN|PIN|Blokada|Odblokuj)/i.test(t)) return;
      var card = h.parentElement;
      while (card && card !== document.body && !looksLikeCard(card)) card = card.parentElement;
      if (card && card !== document.body) {
        tag(card, 'rt5-glass-card'); tag(card, 'rt5-glass-pin'); tagControls(card);
        if (card.parentElement) tag(card.parentElement, 'rt5-glass-overlay');
      }
    });

    /* 3) Klawiatura PIN (przyciski 1..9,0,C,⌫) — szklane klawisze */
    root.querySelectorAll && root.querySelectorAll('button').forEach(function (b) {
      var t = (b.textContent || '').trim();
      if (/^[0-9C⌫]$/.test(t) && b.closest && b.closest('.rt5-glass-overlay,.rt5-glass-card')) {
        tag(b, 'rt5-glass-key');
      }
    });


    /* 5) Ekran Agenta RT (dawny RTcode): zakładki Rozmowa/Agent.
       Jedna aplikacja RT — oznaczamy cały ekran, zamieniamy branding
       RTcode na RT, dymki i pole pisania dostają szkło z CSS. */
    var tabs = [];
    root.querySelectorAll && root.querySelectorAll('button').forEach(function (b) {
      var t = (b.textContent || '').trim();
      if (t === 'Rozmowa' || t === 'Agent') tabs.push(b);
    });
    if (tabs.length >= 2) {
      var screen = tabs[0];
      while (screen && screen !== document.body) {
        var r2 = screen.getBoundingClientRect();
        if (r2.height > vh * 0.6 && r2.width > vw * 0.8) break;
        screen = screen.parentElement;
      }
      if (screen && screen !== document.body) {
        tag(screen, 'rt5-agent-screen');
        tabs.forEach(function (b) {
          tag(b, 'rt5-agent-tab');
          if (b.parentElement) tag(b.parentElement, 'rt5-agent-tabs');
          var anc = b.parentElement;
          while (anc && anc !== screen) { tag(anc, 'rt5-agent-head'); anc = anc.parentElement; }
        });
        screen.querySelectorAll('div').forEach(function (d) {
          var st = d.getAttribute('style') || '';
          if (/border-radius/i.test(st) && (d.innerText || '').trim().length > 30 &&
              !d.querySelector('input,textarea')) tag(d, 'rt5-agent-bubble');
        });
        screen.querySelectorAll('input,textarea').forEach(function (i) {
          tag(i, 'rt5-glass-input');
          var bar = i.parentElement;
          while (bar && bar !== screen && !(bar.querySelector && bar.querySelectorAll('button').length >= 2)) bar = bar.parentElement;
          if (bar && bar !== screen) { tag(bar, 'rt5-agent-inputbar'); tagControls(bar); }
        });
        screen.querySelectorAll('h1,h2,h3,strong,span').forEach(function (h) {
          if ((h.textContent || '').trim() === 'RTcode') h.textContent = 'RT';
        });
      }
    }

    /* 4) Znane klasy bundla/runtime: oznacz kontenery, by CSS objął też dzieci inline */
    var KNOWN = '.modal-overlay,.modal-content,.update-modal,.rs-community-modal,.rs-community-dialog,' +
      '.rs-sheet,.rs-sheet-box,.rs-csheet,.rs-menu,.rise-panel,.rise-panel-backdrop,.rise-toast,' +
      '.gif-picker-popup,.emoji-picker-popup,.auth-screen,.auth-content,[role="dialog"],dialog';
    root.querySelectorAll && root.querySelectorAll(KNOWN).forEach(function (el) {
      if (insideSkip(el)) return;
      tagControls(el);
    });
  }

  var scheduled = false;
  function schedule() {
    if (scheduled) return; scheduled = true;
    requestAnimationFrame(function () { scheduled = false; try { scan(document.body); } catch (e) {} });
  }
  function start() {
    schedule();
    try {
      new MutationObserver(function (muts) {
        for (var i = 0; i < muts.length; i++) if (muts[i].addedNodes.length) { schedule(); return; }
      }).observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
    setInterval(schedule, 1500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
