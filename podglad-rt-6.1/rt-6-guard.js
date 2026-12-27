/* RT 6.0 — ostrzeżenie przy PIN + potwierdzenie wylogowania.
   PIN: na ekranie ustawiania PIN dokłada wyraźne ostrzeżenie w szkle RTT.
   Wyloguj: przechwytuje kliknięcia wszystkich przycisków wylogowania
   (capture, przed handlerami bundla) i pyta „Czy na pewno…?”. */
(function () {
  'use strict';
  var CSS = [
    '.rt6-pin-warn{margin:14px 0 4px;padding:14px 16px;border-radius:22px;color:#fff;',
    'background:linear-gradient(140deg,rgba(255,45,90,.8),rgba(150,60,255,.72));',
    'border:1px solid rgba(255,255,255,.65);box-shadow:inset 0 1px 0 rgba(255,255,255,.65),0 14px 32px rgba(255,45,90,.35);',
    '-webkit-backdrop-filter:blur(14px) saturate(1.8);backdrop-filter:blur(14px) saturate(1.8);',
    'font:600 15px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-align:left}',
    '.rt6-pin-warn b{display:block;font-size:16.5px;margin-bottom:3px}',
    '#rt6-logout-confirm{position:fixed;inset:0;z-index:2147483001;display:flex;align-items:center;justify-content:center;',
    'padding:22px;box-sizing:border-box;background:rgba(8,0,24,.62);',
    '-webkit-backdrop-filter:blur(8px) saturate(1.6);backdrop-filter:blur(8px) saturate(1.6);',
    'font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}',
    '#rt6-logout-confirm .rt6-card{width:100%;max-width:380px;box-sizing:border-box;padding:26px 22px 20px;',
    'border-radius:34px;color:#fff;text-align:center;',
    'background:radial-gradient(120% 80% at 15% 0%,rgba(255,45,120,.45),transparent 55%),',
    'linear-gradient(160deg,rgba(90,25,140,.92),rgba(24,3,48,.96));',
    'border:1px solid rgba(255,255,255,.6);',
    'box-shadow:inset 0 1px 0 rgba(255,255,255,.65),0 24px 60px rgba(5,0,20,.55);',
    '-webkit-backdrop-filter:blur(20px) saturate(1.8);backdrop-filter:blur(20px) saturate(1.8);',
    'animation:rt6-in .4s cubic-bezier(.2,1.4,.3,1) both}',
    '@keyframes rt6-in{from{opacity:0;transform:scale(.94) translateY(14px);filter:blur(10px)}to{opacity:1;transform:none;filter:blur(0)}}',
    '#rt6-logout-confirm h2{margin:0 0 10px;font-size:22px;font-weight:850;line-height:1.2}',
    '#rt6-logout-confirm p{margin:0 0 20px;font-size:15px;line-height:1.5;color:rgba(255,255,255,.88)}',
    '#rt6-logout-confirm .rt6-row{display:flex;gap:10px}',
    '#rt6-logout-confirm button{flex:1;height:54px;border-radius:999px;cursor:pointer;',
    'font-size:16px;font-weight:850;color:#fff;border:1px solid rgba(255,255,255,.6)}',
    '#rt6-logout-confirm .rt6-cancel{background:rgba(255,255,255,.14);',
    'box-shadow:inset 0 1px 0 rgba(255,255,255,.55)}',
    '#rt6-logout-confirm .rt6-ok{background:linear-gradient(120deg,rgba(255,45,70,.95),rgba(255,110,60,.9));',
    'box-shadow:inset 0 1px 0 rgba(255,255,255,.75),0 12px 28px rgba(255,45,70,.45)}',
    '#rt6-logout-confirm button:active{transform:scale(.96)}'
  ].join('');
  var style = document.createElement('style');
  style.id = 'rt6-guard-css';
  style.textContent = CSS;
  (document.head || document.documentElement).appendChild(style);

  /* ---------- ostrzeżenie przy ustawianiu PIN ---------- */
  function pinWarning() {
    var heads = document.querySelectorAll('h1,h2,h3');
    for (var i = 0; i < heads.length; i++) {
      var t = (heads[i].textContent || '').trim();
      if (!/^(Ustaw PIN|Powtórz PIN|Utwórz PIN|Nowy PIN)/i.test(t)) continue;
      var card = heads[i].parentElement;
      if (!card || card.querySelector('.rt6-pin-warn')) continue;
      var warn = document.createElement('div');
      warn.className = 'rt6-pin-warn';
      warn.setAttribute('role', 'alert');
      warn.innerHTML = '<b>⚠️ Zapamiętaj PIN</b>Bez niego nie wejdziesz do aplikacji. ' +
        'Nie zapisuj go w miejscu, do którego mają dostęp inni.';
      /* po podtytule ekranu PIN, przed polem wpisywania */
      var input = card.querySelector('input');
      var anchor = input;
      while (anchor && anchor.parentElement !== card) anchor = anchor.parentElement;
      if (anchor) card.insertBefore(warn, anchor);
      else heads[i].after(warn);
    }
  }

  /* ---------- potwierdzenie wylogowania ---------- */
  var LOGOUT = /^(wyloguj( się)?|log ?out|logout|sign ?out)$/i;
  function logoutButton(target) {
    var el = target && target.closest ? target.closest('button,a,[role="button"]') : null;
    if (!el || el.closest('#rt6-logout-confirm')) return null;
    var label = (el.getAttribute('aria-label') || el.textContent || '')
      .replace(/\s+/g, ' ').trim();
    /* etykieta może mieć ikonę przed tekstem — bierzemy też ostatni człon */
    var tail = label.replace(/^[^A-Za-zĄąĆćĘęŁłŃńÓóŚśŹźŻż]+/, '');
    return (LOGOUT.test(label) || LOGOUT.test(tail)) ? el : null;
  }
  function askLogout(btn) {
    if (document.getElementById('rt6-logout-confirm')) return;
    var wrap = document.createElement('div');
    wrap.id = 'rt6-logout-confirm';
    wrap.setAttribute('role', 'alertdialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.innerHTML = '<div class="rt6-card">' +
      '<h2>Czy na pewno chcesz się wylogować?</h2>' +
      '<p>Po wylogowaniu będziesz musiał zalogować się ponownie, żeby wrócić do RT.</p>' +
      '<div class="rt6-row">' +
      '<button type="button" class="rt6-cancel">Anuluj</button>' +
      '<button type="button" class="rt6-ok">Wyloguj</button>' +
      '</div></div>';
    document.body.appendChild(wrap);
    function close() { wrap.remove(); }
    wrap.querySelector('.rt6-cancel').addEventListener('click', close);
    wrap.addEventListener('click', function (ev) { if (ev.target === wrap) close(); });
    wrap.querySelector('.rt6-ok').addEventListener('click', function () {
      close();
      btn.dataset.rt6Confirmed = '1';
      btn.click();
      setTimeout(function () { delete btn.dataset.rt6Confirmed; }, 0);
    });
    wrap.querySelector('.rt6-cancel').focus();
  }
  document.addEventListener('click', function (ev) {
    var btn = logoutButton(ev.target);
    if (!btn || btn.dataset.rt6Confirmed) return;
    ev.preventDefault();
    ev.stopPropagation();
    ev.stopImmediatePropagation();
    askLogout(btn);
  }, true);

  function start() {
    pinWarning();
    try {
      new MutationObserver(pinWarning).observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
    setInterval(pinWarning, 1500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
