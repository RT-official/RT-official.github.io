(function(){
  var VERSION_CODE = 519;
  var KEY = 'rt5-welcome-version';
  var saved = null, hasPrior = false;
  try {
    saved = localStorage.getItem(KEY);
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (k && k !== KEY) { hasPrior = true; break; }
    }
  } catch (e) {}
  if (saved === String(VERSION_CODE)) return;
  var isUpdate = saved !== null || hasPrior;

  var css = document.createElement('style');
  css.textContent = [
    '#rt5-welcome{position:fixed;inset:0;z-index:2147483000;overflow-y:auto;-webkit-overflow-scrolling:touch;',
    'background:radial-gradient(120% 70% at 15% 0%,rgba(255,45,120,.55),transparent 60%),',
    'radial-gradient(110% 70% at 90% 20%,rgba(124,58,237,.6),transparent 60%),',
    'radial-gradient(120% 80% at 50% 110%,rgba(255,110,60,.45),transparent 60%),',
    'linear-gradient(160deg,#2a0a3a,#1b0530 55%,#12021f);color:#fff;',
    'font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;',
    'animation:rt5w-in .55s cubic-bezier(.2,1.4,.3,1) both}',
    '@keyframes rt5w-in{from{opacity:0;transform:scale(1.04);filter:blur(14px)}to{opacity:1;transform:scale(1);filter:blur(0)}}',
    '#rt5-welcome.out{transition:opacity .35s ease,transform .35s ease,filter .35s ease;opacity:0;transform:scale(.97);filter:blur(10px)}',
    '.rt5w-wrap{max-width:520px;margin:0 auto;padding:calc(28px + env(safe-area-inset-top)) 20px calc(28px + env(safe-area-inset-bottom))}',
    '.rt5w-hello{font-size:15px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:rgba(255,255,255,.75);margin:8px 4px 6px}',
    '.rt5w-title{font-size:42px;line-height:1.05;font-weight:800;margin:0 4px 10px}',
    '.rt5w-sub{font-size:17px;line-height:1.45;color:rgba(255,255,255,.85);margin:0 4px 22px}',
    '.rt5w-card{border-radius:32px;padding:20px 22px;margin:0 0 16px;color:#fff;',
    'background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.35);',
    'backdrop-filter:blur(14px) saturate(1.7);-webkit-backdrop-filter:blur(14px) saturate(1.7);',
    'box-shadow:0 18px 40px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.45);',
    'animation:rt5w-card .6s cubic-bezier(.2,1.35,.3,1) both}',
    '.rt5w-card:nth-child(2){animation-delay:.06s}.rt5w-card:nth-child(3){animation-delay:.12s}',
    '.rt5w-card:nth-child(4){animation-delay:.18s}.rt5w-card:nth-child(5){animation-delay:.24s}',
    '@keyframes rt5w-card{from{opacity:0;transform:translateY(26px) scale(.96)}to{opacity:1;transform:none}}',
    '.rt5w-card h3{margin:0 0 6px;font-size:21px;font-weight:800}',
    '.rt5w-card p{margin:0;font-size:15.5px;line-height:1.45;color:rgba(255,255,255,.92)}',
    '.rt5w-g1{background:linear-gradient(135deg,rgba(0,194,255,.85),rgba(0,230,160,.85))}',
    '.rt5w-g2{background:linear-gradient(135deg,rgba(255,110,0,.9),rgba(255,190,0,.9))}',
    '.rt5w-g3{background:linear-gradient(135deg,rgba(147,51,234,.9),rgba(255,45,85,.9))}',
    '.rt5w-g4{background:linear-gradient(135deg,rgba(0,180,90,.9),rgba(120,220,60,.9))}',
    '.rt5w-author{display:flex;align-items:center;gap:12px}',
    '.rt5w-ava{width:48px;height:48px;border-radius:50%;flex:0 0 48px;display:flex;align-items:center;justify-content:center;',
    'font-size:20px;font-weight:800;background:rgba(255,255,255,.22);border:1px solid rgba(255,255,255,.5)}',
    '.rt5w-btn{display:block;width:100%;border:0;cursor:pointer;margin-top:6px;padding:18px;border-radius:999px;',
    'font-size:18px;font-weight:800;color:#fff;background:linear-gradient(135deg,#ff2d46,#ff6e3c);',
    'box-shadow:0 14px 34px rgba(255,45,70,.45),inset 0 1px 0 rgba(255,255,255,.5)}',
    '.rt5w-btn:active{transform:scale(.97)}',

    '.rt5w-blob{position:absolute;border-radius:50%;filter:blur(50px);pointer-events:none;mix-blend-mode:screen}',
    '.rt5w-b1{width:300px;height:300px;left:-90px;top:-70px;background:radial-gradient(circle,rgba(255,45,120,.85),transparent 65%);animation:rt5w-drift1 11s ease-in-out infinite alternate}',
    '.rt5w-b2{width:340px;height:340px;right:-130px;top:16%;background:radial-gradient(circle,rgba(124,58,237,.9),transparent 65%);animation:rt5w-drift2 14s ease-in-out infinite alternate}',
    '.rt5w-b3{width:280px;height:280px;left:-70px;bottom:6%;background:radial-gradient(circle,rgba(0,200,255,.7),transparent 65%);animation:rt5w-drift3 12s ease-in-out infinite alternate}',
    '.rt5w-b4{width:260px;height:260px;right:-80px;bottom:-60px;background:radial-gradient(circle,rgba(255,140,0,.8),transparent 65%);animation:rt5w-drift1 16s ease-in-out infinite alternate-reverse}',
    '@keyframes rt5w-drift1{0%{transform:translate(0,0) scale(1);opacity:.95}45%{opacity:.45}100%{transform:translate(130px,180px) scale(1.35);opacity:.8}}',
    '@keyframes rt5w-drift2{0%{transform:translate(0,0) scale(1.2);opacity:.8}50%{opacity:.35}100%{transform:translate(-160px,140px) scale(.85);opacity:.95}}',
    '@keyframes rt5w-drift3{0%{transform:translate(0,0) scale(.9);opacity:.6}55%{opacity:1}100%{transform:translate(150px,-170px) scale(1.3);opacity:.5}}',
    '.rt5w-wrap{position:relative;z-index:1}',
    '.rt5w-reveal{animation:rt5w-reveal .9s cubic-bezier(.2,1.2,.3,1) both}',
    '@keyframes rt5w-reveal{from{opacity:0;transform:translateY(24px);filter:blur(12px)}to{opacity:1;transform:none;filter:blur(0)}}',
    '.rt5w-d1{animation-delay:.08s}.rt5w-d2{animation-delay:.2s}.rt5w-d3{animation-delay:.34s}',
    '.rt5w-btn{display:flex;align-items:center;justify-content:center;gap:12px;position:relative;overflow:hidden;',
    'background:linear-gradient(135deg,rgba(255,45,70,.55),rgba(255,110,60,.45));',
    'border:1px solid rgba(255,255,255,.65);',
    'backdrop-filter:url(#rt5w-liquid) blur(8px) saturate(1.9);-webkit-backdrop-filter:blur(8px) saturate(1.9);',
    'box-shadow:0 16px 38px rgba(255,45,70,.4),inset 0 1px 0 rgba(255,255,255,.75),inset 0 -12px 24px rgba(255,255,255,.14);',
    'transition:transform .18s cubic-bezier(.2,1.6,.3,1)}',
    '.rt5w-btn::after{content:"";position:absolute;inset:0;background:linear-gradient(115deg,transparent 30%,rgba(255,255,255,.5) 50%,transparent 70%);transform:translateX(-120%);animation:rt5w-shine 2.8s ease-in-out infinite}',
    '@keyframes rt5w-shine{0%,55%{transform:translateX(-120%)}90%,100%{transform:translateX(120%)}}',
    '.rt5w-btn:active{transform:scale(.95)}',
    '.rt5w-arrow{display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:50%;',
    'background:rgba(255,255,255,.25);border:1px solid rgba(255,255,255,.6);font-size:19px;line-height:1;',
    'animation:rt5w-arrow 1.6s ease-in-out infinite}',
    '@keyframes rt5w-arrow{0%,100%{transform:translateX(0)}50%{transform:translateX(5px)}}',
    '@media (prefers-reduced-motion:reduce){#rt5-welcome,.rt5w-card,.rt5w-blob,.rt5w-reveal,.rt5w-arrow,.rt5w-btn::after{animation:none}}'
  ].join('');
  document.head.appendChild(css);

  function card(cls, title, text) {
    return '<div class="rt5w-card ' + cls + '"><h3>' + title + '</h3><p>' + text + '</p></div>';
  }

  var html;
  if (!isUpdate) {
    html =
      '<div class="rt5w-blob rt5w-b1"></div><div class="rt5w-blob rt5w-b2"></div><div class="rt5w-blob rt5w-b3"></div><div class="rt5w-blob rt5w-b4"></div>' +
      '<div class="rt5w-wrap">' +
      '<p class="rt5w-hello rt5w-reveal">RT 6.1</p>' +
      '<h1 class="rt5w-title rt5w-reveal rt5w-d1">Hi, welcome to RT</h1>' +
      '<p class="rt5w-sub rt5w-reveal rt5w-d2">Miło cię widzieć. RT to rozmowy, kontakty i codzienne chwile w jednym miejscu — teraz w piątej generacji, ze szkłem Liquid Glass.</p>' +
      card('rt5w-g1', '💬 Czaty', 'Rozmawiaj ze znajomymi i grupami. Karty czatów są kolorowe i gradientowe, a lista ładnie rozsuwa się przy przewijaniu.') +
      card('rt5w-g2', '🫧 Liquid Glass', 'Dolna kapsuła nawigacji jest szklana — przeciągnij po niej palcem, a czerwony wskaźnik popłynie za nim jak szkło. Reszta zakładek czeka w menu Więcej.') +
      card('rt5w-g3', '🌗 Motyw ciemny i jasny', 'Przełącznik motywu znajdziesz w ustawieniach. Działa od razu, bez restartu aplikacji.') +
      card('rt5w-g4', '📝 AI w notatniku', 'Funkcje AI są ukryte w notatniku, przy trybie czat — główny interfejs zostaje czysty.') +
      '<button class="rt5w-btn" id="rt5w-start">Zaczynamy<span class="rt5w-arrow">→</span></button>' +
      '</div>';
  } else {
    html =
      '<div class="rt5w-blob rt5w-b1"></div><div class="rt5w-blob rt5w-b2"></div><div class="rt5w-blob rt5w-b3"></div><div class="rt5w-blob rt5w-b4"></div>' +
      '<div class="rt5w-wrap">' +
      '<p class="rt5w-hello rt5w-reveal">RT 6.1</p>' +
      '<h1 class="rt5w-title rt5w-reveal rt5w-d1">Hi to RT.<br>Welcome after update</h1>' +
      '<p class="rt5w-sub rt5w-reveal rt5w-d2">Aplikacja została zaktualizowana. Zobacz, co się zmieniło.</p>' +
      card('rt5w-g1', '🔐 Szkło także na PIN-ie', 'Ekran ustawiania PIN-u, blokada, dialogi i arkusze są teraz świetlistym szkłem RTT — bez starego płaskiego designu i szarych paneli.') +
      card('rt5w-g2', '🎨 Design RTT Liquid Glass', 'Świetlisty design piątej generacji: gradientowe karty czatów, szklana kapsuła z przeciąganym czerwonym wskaźnikiem i osobny okrągły plus.') +
      card('rt5w-g3', '🪟 Wszystkie ekrany poboczne', 'Formularze, alerty, menu i ustawienia bezpieczeństwa mają szklane karty, przyciski i pola jak reszta RT 5.') +
      card('rt5w-g4', '🎙 Tryb głosowy ze Stopem', 'Tryb głosowy zatrzymasz ponownym stuknięciem mikrofonu, przyciskiem Stop, przełącznikiem RT | code albo wstecz. Nasłuch i mowa naprawdę się kończą.') +
      '<button class="rt5w-btn" id="rt5w-start">Super, idę do RT<span class="rt5w-arrow">→</span></button>' +
      '</div>';
  }

  function show() {
    if (document.getElementById('rt5-welcome')) return;
    var el = document.createElement('div');
    el.id = 'rt5-welcome';
    el.innerHTML = '<svg width="0" height="0" style="position:absolute"><filter id="rt5w-liquid"><feTurbulence type="fractalNoise" baseFrequency="0.012 0.02" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="26"/></filter></svg>' + html;
    document.body.appendChild(el);
    document.getElementById('rt5w-start').addEventListener('click', function () {
      try { localStorage.setItem(KEY, String(VERSION_CODE)); } catch (e) {}
      el.classList.add('out');
      setTimeout(function () { el.remove(); }, 380);
    });
  }
  if (document.body) show();
  else document.addEventListener('DOMContentLoaded', show);
})();
