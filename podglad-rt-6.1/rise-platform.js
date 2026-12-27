/* ============================================================
   Rises — warstwa platformowa (web / Electron / Android)
   Wstrzykiwane przez tools/platform_patch.py (marker: rise-platform).

   Zawiera:
   1. wykrywanie środowiska,
   2. aktualizacje: APK tylko na Androidzie, na komputerze release Electrona,
      w przeglądarce odświeżenie strony,
   3. wybór dźwięku powiadomienia (10 dźwięków) i dzwonka połączenia,
   4. układ dwukolumnowy na szerokich ekranach.
   ============================================================ */
(function () {
  if (window.RISE_PLATFORM) return;

  var SB = 'https://zxmnhbkqhupoaaocwzhw.supabase.co';
  var KEY = 'sb_publishable_wZDLcF79U5_urQcXmUneOw_eykEZ5Sb';
  var DESKTOP_URL = 'https://rises-fedora.surge.sh/';
  var WEB_URL = 'https://rt-netscope.surge.sh/web/';

  var NOTIFY_SOUNDS = [
    ['dzwoneczki', 'Blask RT (domyślny)'],
    ['iskra', 'Iskra'],
    ['podwojne', 'Podwójne uderzenie'],
    ['kaskada', 'Kaskada'],
    ['gong', 'Gong'],
    ['krysztal', 'Kryształ'],
    ['cieply', 'Ciepły'],
    ['sygnal', 'Sygnał'],
    ['delikatny', 'Delikatny'],
    ['puls', 'Puls'],
    ['notify_luna', 'Luna'],
    ['notify_blysk', 'Błysk'],
    ['notify_echo', 'Echo'],
    ['notify_punkt', 'Punkt'],
    ['rt_krople', 'Krople'],
    ['rt_promyk', 'Promyk'],
    ['rt_aksamit', 'Aksamit'],
    ['rt_kometa', 'Kometa'],
    ['rt_moment', 'Moment'],
    ['rt_dzwiekowy_oblok', 'Obłok'],
    ['rt_srebrny_dzwiek', 'Srebrny dźwięk'],
    ['rt_blask_polnocy', 'Blask północy'],
    ['rt_powiew', 'Powiew'],
    ['rt_przebudzenie', 'Przebudzenie'],
    ['rt_znak', 'Znak'],
    ['rt_witaj', 'Witaj'],
    ['rt_poczta', 'Poczta']
  ];
  var RING_SOUNDS = [
    ['rise_ringtone', 'Horyzont RT'],
    ['rise_ringtone_b', 'Wybrzeże RT (domyślny)'],
    ['rise_ringtone_dzwon', 'Dzwon'],
    ['rise_ringtone_nokturn', 'Nokturn'],
    ['rise_ringtone_sygnal', 'Sygnał'],
    ['rise_ringtone_brzask', 'Brzask'],
    ['rise_ringtone_fala', 'Fala'],
    ['rise_ringtone_orbita', 'Orbita'],
    ['rise_ringtone_perla', 'Perła'],
    ['rise_ringtone_zorza', 'Zorza'],
    ['rise_ringtone_horyzont', 'Horyzont'],
    ['rise_ringtone_stroboskop', 'Stroboskop'],
    ['rise_ringtone_mrok', 'Mrok'],
    ['rt_mgla', 'Mgła'],
    ['rt_marimba', 'Marimba'],
    ['rt_groove', 'Groove'],
    ['rt_poranek', 'Poranek'],
    ['rt_clavi', 'Clavi'],
    ['rt_wedrowka', 'Wędrówka'],
    ['rt_piecnut', 'Pięć nut'],
    ['rt_schody', 'Schody'],
    ['rt_ambient_dl', 'Ambient'],
    ['rt_rejs_dl', 'Rejs'],
    ['rt_jade_dl', 'Jade'],
    ['rt_dlab_dl', 'Dlab'],
    ['rt_future_dl', 'Future'],
    ['rt_pixel_dl', 'Pixel'],
    ['rt_lodowy_szlak', 'Lodowy szlak'],
    ['rt_swit_rytm', 'Świt'],
    ['rt_swietliste_dzwony', 'Świetliste dzwony'],
    ['rt_przestrzen', 'Przestrzeń'],
    ['rt_spacer', 'Spacer'],
    ['rt_keikan', 'Keikan'],
    ['rt_loteria', 'Loteria'],
    ['rt_telefon', 'Dzwonię'],
    ['rt_witaj_znowu', 'Witaj znowu'],
    ['rt_niebo', 'Niebo']
  ];

  /* ---------- 1. środowisko ---------- */
  function detectPlatform() {
    var ua = navigator.userAgent || '';
    if (window.riseDesktop && window.riseDesktop.isDesktop) return 'desktop';
    if (window.risesDesktop && window.risesDesktop.isDesktop) return 'desktop';
    // tylko prawdziwa WebView aplikacji albo Capacitor; zwykła przeglądarka
    // na telefonie zostaje „web”
    if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) return 'android';
    if (/Android/i.test(ua) && /;\s*wv\)/i.test(ua)) return 'android';
    if (/RisesAndroid/i.test(ua)) return 'android';
    return 'web';
  }
  var PLATFORM = detectPlatform();

  /* ---------- 2. aktualizacje ---------- */
  function versionNum(v) {
    return String(v || '').replace(/^v/i, '').split('.').map(function (n) { return parseInt(n, 10) || 0; });
  }
  function compare(a, b) {
    var A = versionNum(a), B = versionNum(b);
    for (var i = 0; i < Math.max(A.length, B.length); i++) {
      var d = (A[i] || 0) - (B[i] || 0);
      if (d) return d > 0 ? 1 : -1;
    }
    return 0;
  }

  function rest(path) {
    var key = window.RISE_PLATFORM && window.RISE_PLATFORM.key ? window.RISE_PLATFORM.key : KEY;
    return fetch(SB + '/rest/v1/' + path, { headers: { apikey: key, Authorization: 'Bearer ' + key } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }

  // Android: APK. Desktop: wersja powłoki Electrona (nie APK!). Web: tylko odświeżenie.
  function latestRelease() {
    if (PLATFORM === 'desktop') {
      return rest('app_versions?select=*&platform=eq.desktop&order=created_at.desc&limit=1').then(function (rows) {
        return rows && rows[0] ? rows[0] : null;
      });
    }
    return rest('app_versions?select=*&download_url=like.*.apk&order=created_at.desc&limit=1').then(function (rows) {
      return rows && rows[0] ? rows[0] : null;
    });
  }

  function currentVersion() {
    var d = window.riseDesktop || window.risesDesktop;
    if (PLATFORM === 'desktop' && d && d.version) return 'v' + d.version;
    try {
      var m = (document.documentElement.innerHTML || '').match(/v\d+\.\d+\.\d+/);
      if (m) return m[0];
    } catch (e) {}
    return null;
  }

  function applyRelease(rel) {
    if (!rel || !rel.download_url) return;
    window.RISE_UPDATE = rel;
    var box = document.querySelector('.update-modal, [class*=update]');
    if (!box) return;
    var label = PLATFORM === 'desktop' ? 'Pobierz wersję na komputer' : 'Pobierz i zainstaluj';
    Array.prototype.forEach.call(box.querySelectorAll('button'), function (b) {
      if (/pobierz|instaluj|download/i.test(b.textContent || '')) b.textContent = '↓ ' + label;
    });
  }

  function fixUpdateUi() {
    // aktualizacje obsługuje teraz sam bundel (patch update_platform_patch.py);
    // tutaj nic nie podmieniamy, żeby nie nadpisywać jego decyzji.
    return;
  }

  function interceptInstall() {
    document.addEventListener('click', function (ev) {
      var t = ev.target;
      while (t && t !== document.body) {
        if (t.tagName === 'BUTTON' && /pobierz|instaluj|download/i.test(t.textContent || '')) {
          var modal = t.closest('.update-modal, [class*=update]');
          if (!modal || !window.RISE_UPDATE) return;
          ev.preventDefault();
          ev.stopPropagation();
          var url = window.RISE_UPDATE.download_url;
          if (PLATFORM === 'android') {
            try { window.open(url, '_system'); } catch (e) { location.href = url; }
          } else if (PLATFORM === 'desktop') {
            try { window.open(DESKTOP_URL, '_blank'); } catch (e) { location.href = DESKTOP_URL; }
          } else {
            // przeglądarka: nowa wersja jest już na serwerze — wystarczy odświeżyć
            if ('serviceWorker' in navigator) {
              navigator.serviceWorker.getRegistrations().then(function (rs) {
                rs.forEach(function (r) { r.update(); });
              }).catch(function () {});
            }
            location.reload();
          }
          return;
        }
        t = t.parentNode;
      }
    }, true);
  }

  /* ---------- 3. dźwięki ---------- */
  function chosenNotify() {
    var v = null;
    try { v = localStorage.getItem('rise-notify-sound'); } catch (e) {}
    return v || 'dzwoneczki';
  }
  function chosenRing() {
    var v = null;
    try { v = localStorage.getItem('rise-ring-sound'); } catch (e) {}
    return RING_SOUNDS.some(function (pair) { return pair[0] === v; }) ? v : 'rise_ringtone_b';
  }
  function soundUrl(name) {
    return 'assets/' + name + '.mp3';
  }

  var audio = null;
  var previewAudio = null;
  var previewButton = null;
  var previewSeq = 0;
  function stopPreview() {
    previewSeq++;
    var a = previewAudio; previewAudio = null;
    if (a) { try { a.pause(); a.currentTime = 0; } catch (e) {} }
    if (previewButton) { previewButton.textContent = '▶ Odsłuchaj'; previewButton.setAttribute('aria-pressed','false'); previewButton = null; }
  }
  function startPreview(name, button) {
    if (previewAudio && previewButton === button) { stopPreview(); return; }
    stopPreview();
    var seq = previewSeq;
    try {
      var a = new Audio(soundUrl(name)); previewAudio = a; previewButton = button;
      a.volume = 0.9; a.loop = false;
      button.textContent = '■ Zatrzymaj'; button.setAttribute('aria-pressed','true');
      a.onended = a.onerror = function () { if (previewAudio === a) stopPreview(); };
      var promise = a.play();
      if (promise && promise.catch) promise.catch(function () { if (seq === previewSeq && previewAudio === a) stopPreview(); });
    } catch (e) { stopPreview(); }
  }
  function playSound(name) {
    var d = window.riseDesktop || window.risesDesktop;
    if (PLATFORM === 'desktop' && d && d.playSound) {
      try { d.playSound(name); return; } catch (e) {}
    }
    try {
      if (audio) { audio.pause(); audio = null; }
      audio = new Audio(soundUrl(name));
      audio.volume = 0.9;
      var promise = audio.play(); if (promise && promise.catch) promise.catch(function () {});
    } catch (e) {}
  }

  function soundRow(title, note, list, storageKey, current) {
    var row = document.createElement('div');
    row.className = 'setting-row rise-sound-row';
    row.style.cssText = 'display:flex;align-items:center;gap:10px;flex-wrap:wrap';
    var label = document.createElement('div');
    label.style.cssText = 'flex:1 1 170px;min-width:150px';
    label.innerHTML = '<b>' + title + '</b><div style="font-size:12px;opacity:.65">' + note + '</div>';
    var sel = document.createElement('select');
    sel.className = 'rise-sound-select';
    sel.style.cssText = 'flex:0 1 210px;min-width:150px;padding:8px 10px;border-radius:10px;border:1px solid #e6c98a;background:#fff';
    list.forEach(function (pair) {
      var o = document.createElement('option');
      o.value = pair[0];
      o.textContent = pair[1];
      if (pair[0] === current) o.selected = true;
      sel.appendChild(o);
    });
    var prev = document.createElement('button');
    prev.type = 'button';
    prev.textContent = '▶ Odsłuchaj';
    prev.className = 'rise-sound-preview';
    prev.style.cssText = 'flex:0 0 auto;padding:8px 12px;border-radius:10px;border:1px solid #e6c98a;background:#fff8e6;cursor:pointer;font-weight:600';
    prev.setAttribute('aria-pressed','false');
    prev.onclick = function () { startPreview(sel.value, prev); };
    sel.onchange = function () {
      try { localStorage.setItem(storageKey, sel.value); } catch (e) {}
      stopPreview();
    };
    row.appendChild(label);
    row.appendChild(sel);
    row.appendChild(prev);
    return row;
  }

  function findSettingsTab() {
    return document.querySelector('.settings-tab') ||
      document.querySelector('[class*="settings"][class*="tab"]') ||
      null;
  }

  function mountSoundSettings() {
    var tab = findSettingsTab();
    if (!tab) { if (previewAudio) stopPreview(); return; }
    if (tab.querySelector('.rise-sound-block')) return;
    // kotwica: pierwszy nagłówek „SECURITY" albo dowolny <h3>, inaczej koniec
    var block = document.createElement('div');
    block.className = 'rise-sound-block';
    block.style.cssText = 'margin:18px 0 6px';
    var h = document.createElement('h3');
    h.textContent = '🔔 DŹWIĘKI';
    block.appendChild(h);
    block.appendChild(soundRow('Powiadomienie', PLATFORM === 'android' ? 'Dźwięk w aplikacji. W tle dźwiękiem systemowym zarządza Android.' : 'Dźwięk nowej wiadomości.', NOTIFY_SOUNDS, 'rise-notify-sound', chosenNotify()));
    block.appendChild(soundRow('Dzwonek połączenia', 'Dźwięk przychodzącego połączenia.', RING_SOUNDS, 'rise-ring-sound', chosenRing()));
    var credits = document.createElement('div'); credits.className = 'rise-sound-credits'; credits.style.cssText = 'font-size:12px;opacity:.75;margin:8px 0'; credits.textContent = 'Dźwięki: autorzy Freesound, CC0 i CC BY 4.0. '; var link = document.createElement('a'); link.href = 'RT-DZWIEKI-LICENCJE.txt'; link.textContent = 'Autorzy i licencje'; credits.appendChild(link); block.appendChild(credits);

    // Wstaw do przewijalnej listy PRZED stopką. Nie montuj jako rodzeństwa
    // .settings-content — flex-shrink ściskał wtedy kartę do samego nagłówka.
    var content = tab.querySelector('.settings-content');
    if (!content) return;
    var footer = content.querySelector('.settings-info');
    content.insertBefore(block, footer && footer.parentNode === content ? footer : null);
  }

  // Zarządzanie cyklicznym Premium: Stripe jest jedynym źródłem potwierdzenia.
  function mountPremiumCancellation() {
    var tab = findSettingsTab();
    if (!tab) return;
    var groups = tab.querySelectorAll('.settings-group');
    var group = Array.prototype.find.call(groups, function (g) {
      var h = g.querySelector('h3'); return h && /premium/i.test(h.textContent || '');
    });
    if (!group || group.querySelector('.rise-cancel-subscription')) return;
    var box = document.createElement('div'); box.className = 'rise-cancel-subscription';
    box.style.cssText = 'padding:12px;display:flex;flex-direction:column;gap:8px';
    var button = document.createElement('button'); button.type = 'button';
    button.textContent = 'Anuluj subskrypcję';
    button.style.cssText = 'width:100%;min-width:0;white-space:normal;cursor:pointer';
    var message = document.createElement('div'); message.setAttribute('role','status');
    message.style.cssText = 'font-size:13px;line-height:1.5;color:var(--text-secondary)';
    message.textContent = 'Sprawdź i anuluj cykliczną subskrypcję. Kody Premium są zakupem na określony czas.';
    async function request(action) {
      var sess=authSession(); if (!sess || !sess.access_token) throw new Error('login');
      var response=await fetch(SB_URL+'/functions/v1/cancel-premium', {method:'POST',headers:{'Content-Type':'application/json',apikey:SB_KEY,Authorization:'Bearer '+sess.access_token},body:JSON.stringify({action:action})});
      var data=await response.json().catch(function(){return {};});
      if (!response.ok) throw new Error(data.error || 'network'); return data;
    }
    function endText(d) { return d.ends_at ? ' Dostęp do: '+new Date(d.ends_at).toLocaleDateString('pl-PL')+'.' : ''; }
    button.onclick = async function () {
      button.disabled=true; message.textContent='Sprawdzanie subskrypcji…';
      try {
        var r=await request('status');
        if (r.status==='no_recurring_subscription') {
          message.textContent='Nie znaleziono cyklicznej subskrypcji Stripe powiązanej z tym kontem. Kod Premium nie wymaga anulowania. Jeśli płacisz cyklicznie, a tu jej nie widać, skontaktuj się z obsługą przed kolejną płatnością.';
        } else if (r.status==='cancel_scheduled') {
          message.textContent='Automatyczne odnowienie jest anulowane.'+endText(r);
        } else if (r.status==='active') {
          if (!confirm('Anulować automatyczne odnowienie Premium? Dostęp pozostanie aktywny do końca opłaconego okresu.')) { message.textContent='Nie wprowadzono zmian.'; return; }
          message.textContent='Anulowanie odnowienia…'; var c=await request('cancel');
          if (c.status==='cancel_scheduled') message.textContent='Automatyczne odnowienie anulowane.'+endText(c);
          else message.textContent='Nie potwierdzono anulowania. Sprawdź subskrypcję ponownie.';
        } else { message.textContent='Nie udało się potwierdzić stanu subskrypcji.'; }
      } catch (e) {
        message.textContent = e.message==='login' ? 'Zaloguj się ponownie, aby sprawdzić subskrypcję.' : e.message==='multiple_subscriptions' ? 'Na koncie znaleziono więcej niż jedną subskrypcję. Skontaktuj się z obsługą, aby je anulować.' : 'Nie udało się połączyć z operatorem płatności. Anulowanie nie zostało potwierdzone; spróbuj ponownie.';
      } finally { button.disabled=false; }
    };
    box.appendChild(button); box.appendChild(message); group.appendChild(box);
  }

  function scheduleMount() {
    if (mountSoundSettings._t) return;
    mountSoundSettings._t = setTimeout(function () {
      mountSoundSettings._t = null;
      try { mountSoundSettings(); mountPremiumCancellation(); } catch (e) {}
    }, 160);
  }

  /* ---------- 4. przełączanie dźwięku w powiadomieniach ---------- */
  // bundle odtwarza powiadomienia natywnie przez Cordovę (kanał „rise_notification”).
  // Na web/desktop gramy sami, żeby dźwięk był słyszalny.
  function hookNotifications() {
    if (PLATFORM === 'android') return;
    window.RISE_NOTIFY = function () { playSound(chosenNotify()); };
  }

  /* ============================================================
     POWIADOMIENIA (v2.83.0): „nowa wiadomość” i „nieodebrane połączenie”
     Realtime w tym projekcie działa dla tabeli `messages` w wersji
     „prywatnej” (RLS): subskrypcja postgres_changes na topicu
     `realtime:<schemat>:<tabela>:<filtr>` z `private: true` i tokenem
     użytkownika. Dlatego (v2.83.0) subskrybujemy JEDEN topic na odbiorcę:
         realtime:public:messages:receiver_id=eq.<moje id>
     Gdy serwer nie przyjmie subskrypcji, wracamy do topicu
     `realtime:messages` (starszy wariant). Pytamy też REST-em, czy nie ma
     nowych wiadomości — na wypadek zerwanego połączenia.
     ============================================================ */
  var SB_URL = 'https://zxmnhbkqhupoaaocwzhw.supabase.co';
  var SB_KEY = 'sb_publishable_wZDLcF79U5_urQcXmUneOw_eykEZ5Sb';
  var AUTH_KEY = 'sb-zxmnhbkqhupoaaocwzhw-auth-token';
  var notifyWS = null, notifyRef = 0, notifyHeart = null, notifyRetry = null, notifyJoined = false;
  var lastSeenId = 0;

  function authSession() {
    try {
      var o = JSON.parse(localStorage.getItem(AUTH_KEY) || 'null');
      if (!o) return null;
      if (o.access_token) return o;
      if (o.currentSession && o.currentSession.access_token) return o.currentSession;
      if (o.session && o.session.access_token) return o.session;
      return null;
    } catch (e) { return null; }
  }

  function systemNotify(title, body, tag) {
    try {
      if (!('Notification' in window)) return false;
      if (Notification.permission !== 'granted') return false;
      var n = new Notification(title, {
        body: body, tag: tag || 'rises', icon: 'icon-512.png',
        badge: 'favicon-48.png', silent: false
      });
      n.onclick = function () { try { window.focus(); } catch (e) {} n.close(); };
      return true;
    } catch (e) { return false; }
  }

  function missedCallNotice(fromName, kind) {
    var body = (fromName || 'Kontakt') + ' — ' + (kind === 'video' ? 'połączenie wideo' : 'połączenie głosowe');
    systemNotify('Nieodebrane połączenie', body, 'call-missed');
    playSound(chosenNotify());
  }
  window.RISE_MISSED_CALL = missedCallNotice;

  function handleRow(m) {
    var sess = authSession();
    var myId = sess && sess.user ? sess.user.id : null;
    if (!myId || !m) return;
    if (m.receiver_id && m.receiver_id !== myId) return;
    if (m.sender_id === myId) return;
    // wiadomości systemowe („📞 Nieodebrane połączenie”) mają własny powiadomienie niżej
    var numId = typeof m.id === 'number' ? m.id : 0;
    // ta sama wiadomość może przyjść i z Realtime, i z odpytywania REST
    if (numId && numId <= lastSeenId) return;
    if (numId) lastSeenId = numId;
    var text = String(m.text || '');
    var who = m.sender_name || 'Kontakt';
    if (m.type === 'call_missed') {
      missedCallNotice(who, /wideo/.test(text) ? 'video' : 'voice');
      return;
    }
    var isInvite = /Zapraszam do mojej transmisji/.test(text);
    var title = isInvite ? '🔴 Zaproszenie na LIVE' : 'Nowa wiadomość w RT';
    var body = isInvite ? 'Ktoś zaprasza Cię do transmisji — dotknij, aby dołączyć.'
                        : (m.sender_name ? m.sender_name + ': ' : '') +
                          (text.length > 120 ? text.slice(0, 120) + '…' : text);
    if (!body) body = 'Masz nową wiadomość.';
    // powiadomienie systemowe tylko gdy karta jest w tle (inaczej dublowałoby
    // widok czatu); dźwięk — zawsze, bo użytkownik zgłosił, że go nie słyszy
    if (document.visibilityState === 'hidden') systemNotify(title, body, 'msg-' + (numId || Date.now()));
    playSound(chosenNotify());
  }

  function restPoll() {
    var sess = authSession();
    if (!sess || !sess.access_token || !sess.user) return;
    var url = SB_URL + '/rest/v1/messages?select=id,sender_id,receiver_id,text,type' +
      '&receiver_id=eq.' + sess.user.id + '&order=id.desc&limit=3';
    fetch(url, { headers: { apikey: SB_KEY, Authorization: 'Bearer ' + sess.access_token } })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        if (!rows || !rows.length) return;
        // pierwsze odpytanie tylko zapamiętuje stan (bez powiadamiania o historii)
        if (!lastSeenId) {
          lastSeenId = Math.max.apply(null, rows.map(function (r) { return r.id || 0; }));
          return;
        }
        var todo = rows.slice().reverse().filter(function (r) { return (r.id || 0) > lastSeenId; });
        // imiona nadawców w jednym zapytaniu — powiadomienie „Kto: treść”
        var ids = todo.map(function (r) { return r.sender_id; }).filter(function (v, i, a) { return v && a.indexOf(v) === i; });
        if (!ids.length) return;
        fetch(SB_URL + '/rest/v1/profiles?id=in.(' + ids.join(',') + ')&select=id,username', {
          headers: { apikey: SB_KEY, Authorization: 'Bearer ' + sess.access_token }
        }).then(function (r) { return r.ok ? r.json() : []; }).then(function (ps) {
          var names = {};
          (ps || []).forEach(function (p) { names[p.id] = p.username || null; });
          todo.forEach(function (row) { row.sender_name = names[row.sender_id] || null; handleRow(row); });
        }).catch(function () { todo.forEach(handleRow); });
      }).catch(function () {});
  }

  function notifyConnect() {
    var sess = authSession();
    if (!sess || !sess.access_token) { scheduleNotify(3000); return; }
    if (notifyWS) return;
    var myId = sess.user ? sess.user.id : '';
    var topic = myId ? ('realtime:public:messages:receiver_id=eq.' + myId) : 'realtime:messages';
    var url = SB_URL.replace('https://', 'wss://') + '/realtime/v1/websocket?apikey=' + SB_KEY + '&vsn=1.0.0';
    try { notifyWS = new WebSocket(url); } catch (e) { notifyWS = null; return; }
    notifyJoined = false;
    notifyWS.onopen = function () {
      var join = {
        topic: topic, event: 'phx_join', ref: String(++notifyRef),
        payload: {
          config: {
            broadcast: { self: false },
            private: true,
            postgres_changes: [{ event: 'INSERT', schema: 'public', table: 'messages' }],
            access_token: sess.access_token
          }
        }
      };
      try { notifyWS.send(JSON.stringify(join)); } catch (e) {}
      clearInterval(notifyHeart);
      notifyHeart = setInterval(function () {
        try { notifyWS.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(++notifyRef) })); } catch (e) {}
      }, 25000);
    };
    notifyWS.onmessage = function (ev) {
      var d = null;
      try { d = JSON.parse(ev.data); } catch (e) { return; }
      if (d.event === 'phx_reply') {
        var st = d.payload && d.payload.status;
        if (st === 'ok') { notifyJoined = true; return; }
        // serwer nie zna tego topicu — wracamy do wariantu publicznego
        if (typeof topic !== 'string' || topic.indexOf('receiver_id') < 0) return;
        try { notifyWS.close(); } catch (e) {}
        notifyWS = null;
        notifyPublicFallback(sess);
        return;
      }
      if (d.event === 'postgres_changes') {
        var rec = d.payload && (d.payload.record || (d.payload.data && d.payload.data.record));
        if (rec) handleRow(rec);
      }
    };
    notifyWS.onclose = function () {
      clearInterval(notifyHeart);
      notifyWS = null; notifyJoined = false;
      scheduleNotify(5000);
    };
    notifyWS.onerror = function () { try { notifyWS.close(); } catch (e) {} };
  }

  /* starszy wariant topicu — gdy serwer nie przyjmuje filtra na odbiorcę */
  function notifyPublicFallback(sess) {
    var url = SB_URL.replace('https://', 'wss://') + '/realtime/v1/websocket?apikey=' + SB_KEY + '&vsn=1.0.0';
    try { notifyWS = new WebSocket(url); } catch (e) { notifyWS = null; return; }
    notifyWS.onopen = function () {
      try {
        notifyWS.send(JSON.stringify({
          topic: 'realtime:messages', event: 'phx_join', ref: String(++notifyRef),
          payload: { config: { broadcast: { self: false },
            postgres_changes: [{ event: 'INSERT', schema: 'public', table: 'messages' }],
            access_token: sess.access_token } }
        }));
      } catch (e) {}
      clearInterval(notifyHeart);
      notifyHeart = setInterval(function () {
        try { notifyWS.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(++notifyRef) })); } catch (e) {}
      }, 25000);
    };
    notifyWS.onmessage = function (ev) {
      var d = null;
      try { d = JSON.parse(ev.data); } catch (e) { return; }
      if (d.event === 'postgres_changes') {
        var rec = d.payload && (d.payload.record || (d.payload.data && d.payload.data.record));
        if (rec) handleRow(rec);
      }
    };
    notifyWS.onclose = function () { clearInterval(notifyHeart); notifyWS = null; scheduleNotify(5000); };
    notifyWS.onerror = function () { try { notifyWS.close(); } catch (e) {} };
  }

  function scheduleNotify(ms) {
    clearTimeout(notifyRetry);
    notifyRetry = setTimeout(function () { if (!notifyWS) notifyConnect(); }, ms || 5000);
  }

  function askNotificationPermission() {
    try {
      if (!('Notification' in window)) return;
      if (Notification.permission === 'default') Notification.requestPermission().catch(function () {});
    } catch (e) {}
  }

  /* ============================================================
     ROZMOWY (v2.84.0): ekran nie gaśnie, ponawianie połączenia,
     sprzątanie „zombie” dzwonka
     ============================================================ */
  var wakeLock = null, callBar = null;

  function callBarShow(txt, warn) {
    try {
      if (!callBar) {
        callBar = document.createElement('div');
        callBar.id = 'rise-call-bar';
        callBar.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);' +
          'top:calc(10px + env(safe-area-inset-top,0px));z-index:9999;max-width:92vw;' +
          'padding:9px 16px;border-radius:999px;font:600 13px/1.25 system-ui,sans-serif;' +
          'text-align:center;box-shadow:0 10px 26px rgba(0,0,0,.45);pointer-events:none;' +
          'transition:opacity .25s';
        document.body.appendChild(callBar);
      }
      callBar.style.background = warn ? 'rgba(120,40,10,.96)' : 'rgba(16,64,38,.96)';
      callBar.style.color = '#fff';
      callBar.textContent = txt;
      callBar.style.display = 'block';
    } catch (e) {}
  }
  function callBarHide() { try { if (callBar) callBar.style.display = 'none'; } catch (e) {} }

  // pasek stanu połączenia — sygnały z bundla (window.RISE_CALL_HOOK)
  window.RISE_CALL_HOOK = function (state) {
    if (state === 'connected') {
      callBarHide();
      clearIncomingFlag();
      keepScreen(true);
    } else if (state === 'disconnected' || state === 'failed') {
      keepScreen(true);
      callBarShow('📶 Słabe połączenie — ponawiam…', true);
    }
  };
  // bundle woła to po nieudanej próbie ICE restartu (tries = numer próby)
  window.RISE_CALL_RETRY = function (tries) {
    if (!tries) { callBarHide(); return; }
    callBarShow(tries <= 4 ? '📶 Słabe połączenie — ponawiam (' + tries + '/4)…'
                           : '📵 Nie mogę przywrócić połączenia — spróbuj ponownie', tries > 4);
  };

  /* ekran nie gaśnie, dopóki trwa rozmowa (audio/wideo ma srcObject) */
  function inCallNow() {
    try {
      var els = document.querySelectorAll('audio,video');
      for (var i = 0; i < els.length; i++) if (els[i].srcObject) return true;
    } catch (e) {}
    return false;
  }
  function keepScreen(on) {
    try {
      if (on && !wakeLock && navigator.wakeLock && navigator.wakeLock.request) {
        navigator.wakeLock.request('screen').then(function (l) {
          wakeLock = l;
          l.addEventListener('release', function () { wakeLock = null; });
        }).catch(function () {});
      } else if (!on && wakeLock) {
        try { wakeLock.release(); } catch (e) {}
        wakeLock = null;
      }
    } catch (e) {}
  }
  function syncCallState() {
    var on = inCallNow();
    keepScreen(on);
    if (!on) callBarHide();
  }

  /* „zombie” dzwonek: wpis w localStorage zostaje po ubiciu aplikacji i wtedy
     każde kolejne połączenie jest automatycznie odrzucane. Sprzątamy go. */
  function clearIncomingFlag() {
    try { localStorage.removeItem('rise-incoming-call'); } catch (e) {}
  }
  function cleanZombieIncoming() {
    var raw = null;
    try { raw = localStorage.getItem('rise-incoming-call'); } catch (e) {}
    if (!raw) return;
    var id = null;
    try { id = (JSON.parse(raw) || {}).callId; } catch (e) {}
    // jeśli w tej sesji nie odebrano i nie ma żadnego elementu rozmowy —
    // po 60 s wpis znika, żeby nie blokował kolejnych połączeń
    setTimeout(function () {
      var now = null;
      try { now = localStorage.getItem('rise-incoming-call'); } catch (e) {}
      if (!now) return;
      var sameId = false;
      try { sameId = (JSON.parse(now) || {}).callId === id; } catch (e) {}
      if (sameId && !inCallNow()) clearIncomingFlag();
    }, 60000);
  }

  /* Highlight follows the initial touch without intercepting gestures. */
  document.addEventListener('pointerdown', function (ev) {
    var card = ev.target.closest && ev.target.closest('.contact-item,.directory-item,.rm-track,.rm-player,.settings-group');
    if (!card || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var r = card.getBoundingClientRect(); if (!r.width || !r.height) return;
    card.style.setProperty('--glass-x', Math.max(0, Math.min(100, (ev.clientX-r.left)/r.width*100))+'%');
    card.style.setProperty('--glass-y', Math.max(0, Math.min(100, (ev.clientY-r.top)/r.height*100))+'%');
  }, {passive:true});

  /* ---------- start ---------- */
  document.documentElement.setAttribute('data-rise-platform', PLATFORM);
  document.documentElement.classList.add('rise-' + PLATFORM);

  window.RISE_PLATFORM = {
    platform: PLATFORM,
    playSound: playSound,
    notifySound: chosenNotify,
    ringSound: chosenRing,
    compare: compare,
    DESKTOP_URL: DESKTOP_URL,
    WEB_URL: WEB_URL,
    latestRelease: latestRelease
  };

  function boot() {
    hookNotifications();
    cleanZombieIncoming();
    setInterval(syncCallState, 2000);
    document.addEventListener('visibilitychange', function () { if (document.hidden) stopPreview(); syncCallState(); });
    window.addEventListener('pagehide', stopPreview);
    askNotificationPermission();
    setTimeout(notifyConnect, 4000);
    setTimeout(restPoll, 5000);
    setInterval(function () { if (!notifyWS) notifyConnect(); }, 30000);
    // Główne źródło powiadomień: lekkie odpytywanie REST (3 ostatnie wiadomości
    // adresowane do mnie). Realtime `postgres_changes` na `messages` w tym
    // projekcie bywa wyłączone po stronie serwera, a to działa zawsze.
    setInterval(restPoll, 5000);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') restPoll(); });
    window.addEventListener('online', function () { restPoll(); setTimeout(notifyConnect, 500); });
    interceptInstall();
    if (PLATFORM !== 'android') {
      latestRelease().then(function (rel) {
        if (rel) applyRelease(rel);
      });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scheduleMount);
    else scheduleMount();
    try {
      new MutationObserver(scheduleMount).observe(document.documentElement, { childList: true, subtree: true });
    } catch (e) {}
    setInterval(function () { fixUpdateUi(); mountSoundSettings(); }, 2500);
  }

  boot();
})();

/* Small video-call window within Rises. This is NOT Android system PiP. */
(function () {
  'use strict';
  function installStyles() {
    if (document.getElementById('rise-call-mini-css')) return;
    var style = document.createElement('style'); style.id = 'rise-call-mini-css';
    style.textContent = ''+
      '.call-overlayE2E.rise-call-mini{position:fixed!important;left:auto!important;top:auto!important;right:12px!important;bottom:78px!important;width:min(48vw,190px)!important;height:250px!important;max-height:45vh!important;padding:0!important;border-radius:18px!important;border:2px solid rgba(255,255,255,.5)!important;box-shadow:0 5px 28px #0009!important;overflow:hidden!important;z-index:10000!important;display:block!important}'+
      '.call-overlayE2E.rise-call-mini>.full-screen-video-bg{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;z-index:1!important}'+
      '.call-overlayE2E.rise-call-mini>.full-screen-video-bg video{width:100%!important;height:100%!important;object-fit:cover!important}'+
      '.call-overlayE2E.rise-call-mini>:not(.full-screen-video-bg):not(.rise-call-mini-bar){display:none!important}'+
      '.rise-call-mini-bar{position:absolute;z-index:99;top:10px;right:10px;display:flex;gap:6px}'+
      '.rise-call-mini-bar button{border:1px solid #ffffff80;border-radius:20px;background:#151b2ddd;color:#fff;font:600 13px system-ui;padding:8px 10px;cursor:pointer}'+
      '.rise-call-mini-bar button.rise-call-end-mini{background:#b71c1c}'+
      '.call-overlayE2E:not(.rise-call-mini) .rise-call-end-mini{display:none}';
    document.head.appendChild(style);
  }
  function attach() {
    var overlay=document.querySelector('.call-overlayE2E');
    if (!overlay || !overlay.querySelector('.full-screen-video-bg') || overlay.querySelector('.rise-call-mini-bar')) return;
    installStyles();
    var bar=document.createElement('div'); bar.className='rise-call-mini-bar';
    var toggle=document.createElement('button');toggle.type='button';toggle.className='rise-call-toggle-mini';toggle.textContent='Zmniejsz';
    toggle.setAttribute('aria-label','Zmniejsz rozmowę wideo w RT');
    toggle.onclick=function(ev){ev.stopPropagation();var small=overlay.classList.toggle('rise-call-mini');toggle.textContent=small?'Powiększ':'Zmniejsz';toggle.setAttribute('aria-label',small?'Powiększ rozmowę wideo':'Zmniejsz rozmowę wideo w RT');};
    var end=document.createElement('button');end.type='button';end.className='rise-call-end-mini';end.textContent='Zakończ';end.setAttribute('aria-label','Zakończ rozmowę');
    end.onclick=function(ev){ev.stopPropagation();var b=overlay.querySelector('button[title="End Call"]');if(b)b.click();};
    bar.appendChild(toggle);bar.appendChild(end);overlay.appendChild(bar);
  }
  var scheduled=false;function plan(){if(scheduled)return;scheduled=true;setTimeout(function(){scheduled=false;try{attach()}catch(_){}},100);}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',plan);else plan();
  try{new MutationObserver(plan).observe(document.documentElement,{childList:true,subtree:true})}catch(_){}
})();
