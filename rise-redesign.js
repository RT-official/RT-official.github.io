/* ============================================================
   Rises — interfejs 2.86: ikony z jednego zestawu (inline SVG)
   Wstrzykiwane przez tools/redesign.py (marker: rise-redesign).
   Emoji w pasku zakładek i w złotym plusie zastępujemy ikonami
   kreskowymi 24×24, zgodnymi z tokenami z theme_redesign.css.
   ============================================================ */
(function () {
  if (window.RISE_UI) return;
  var EMPTY = '<svg viewBox="0 0 24 24" aria-hidden="true"></svg>';
  function svg(body) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" ' +
      'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + body + '</svg>';
  }
  var ICONS = {
    // rozmowy
    chats: svg('<path d="M20 12a7.5 7.5 0 0 1-10.9 6.7L4.5 20l1.3-4.1A7.5 7.5 0 1 1 20 12Z"/>'),
    // osoby
    people: svg('<circle cx="9" cy="9" r="3.2"/><path d="M3.6 19c.5-3 2.7-4.7 5.4-4.7S13.9 16 14.4 19"/>' +
      '<path d="M16 8.2a3 3 0 0 1 0 5.6"/><path d="M17.6 14.6c1.7.6 2.7 2.1 3 4.4"/>'),
    // profil
    profile: svg('<circle cx="12" cy="8.5" r="3.4"/><path d="M5 19.5c.6-3.4 3.4-5.4 7-5.4s6.4 2 7 5.4"/>'),
    // wideo
    video: svg('<rect x="3" y="6" width="12.5" height="12" rx="3"/><path d="M15.5 11.2l4.2-2.3c.5-.3 1 .1 1 .7v4.8c0 .6-.5 1-1 .7l-4.2-2.3Z"/>'),
    // muzyka
    // 2.89.0: JEDNA ósemka (podwójna nuta z ogonkami czytała się jak „dwie
    // kreski i kropki”). Chorągiewka + łeb + kropka, jak w ikonie Spotify.
    music: svg('<path d="M10.4 17.6V6.1l7.3-1.7v9.4"/><ellipse cx="8" cy="17.9" rx="2.6" ry="2.2"/>' +
      '<ellipse cx="15.3" cy="16.2" rx="2.4" ry="2"/>'),
    // ustawienia
    settings: svg('<circle cx="12" cy="12" r="3"/><path d="M12 3.2v2.1M12 18.7v2.1M4.6 7.9l1.8 1M17.6 15.1l1.8 1' +
      'M4.6 16.1l1.8-1M17.6 8.9l1.8-1"/>'),
    // plus
    plus: svg('<path d="M12 6.5v11M6.5 12h11"/>'),
    // dodatkowe (2.86.1): emoji w nagłówkach Ustawień i akcjach
    shield: svg('<path d="M12 3.5 5 6.3v5.1c0 4 2.9 7.4 7 8.6 4.1-1.2 7-4.6 7-8.6V6.3Z"/><path d="m9.2 11.8 2 2 3.6-3.7"/>'),
    unlock: svg('<rect x="5" y="10.5" width="14" height="9.5" rx="2.6"/><path d="M8.4 10.5V8a3.6 3.6 0 0 1 6.9-1.3"/>'),
    lock: svg('<rect x="5" y="10.5" width="14" height="9.5" rx="2.6"/><path d="M8.4 10.5V8a3.6 3.6 0 0 1 7.2 0v2.5"/>'),
    palette: svg('<path d="M12 3.5a8.5 8.5 0 0 0 0 17c1.5 0 2-1 2-2s.8-1.6 1.8-1.5l1.4.1c1.6.1 2.8-1.2 2.6-2.8A8.6 8.6 0 0 0 12 3.5Z"/><circle cx="8.6" cy="10" r="1.1"/><circle cx="12" cy="7.8" r="1.1"/><circle cx="15.4" cy="10" r="1.1"/>'),
    robot: svg('<rect x="4" y="8" width="16" height="11" rx="3.4"/><path d="M12 4.2V8"/><circle cx="12" cy="3.4" r="1.1"/><path d="M9.2 12.6v1.6M14.8 12.6v1.6"/>'),
    broom: svg('<path d="m14.5 4.5 5 5"/><path d="M17 7 9.5 14.5"/><path d="M9.2 14.2c-2 2-4.2 3.2-5.7 3.8-.5.2-.6 1-.1 1.3 1.7 1 5.2 2.2 7.3.1l1.2-1.2c1.5-1.5 1.5-2.6 0-4-1.4-1.4-2.4-1.5-3.7 0Z"/>'),
    search: svg('<circle cx="11" cy="11" r="6.3"/><path d="m15.6 15.6 4 4"/>'),
    back: svg('<path d="M14.5 5.5 8 12l6.5 6.5"/>'),
    note: svg('<path d="M6 3.8h8.6L19 8.2V20a.9.9 0 0 1-.9.9H6A.9.9 0 0 1 5.1 20V4.7A.9.9 0 0 1 6 3.8Z"/><path d="M14.2 4v4.4h4.4"/><path d="M8.2 12.6h6.6M8.2 16.2h4.6"/>'),
    chat: svg('<path d="M20 11.6a6.9 6.9 0 0 1-9.9 6.2L5.4 19.2l1.3-3.9A6.9 6.9 0 1 1 20 11.6Z"/><circle cx="9.2" cy="11.6" r=".9"/><circle cx="12" cy="11.6" r=".9"/><circle cx="14.8" cy="11.6" r=".9"/>'),
    image: svg('<rect x="3.4" y="4.6" width="17.2" height="14.8" rx="3.2"/><circle cx="9" cy="10" r="1.6"/><path d="m4.4 17.4 4.3-4 3.1 2.9 3.3-3.1 4.3 4.2"/>'),
    voice: svg('<rect x="9.2" y="3.4" width="5.6" height="10.4" rx="2.8"/><path d="M6 11.4a6 6 0 0 0 12 0M12 17.6v3"/>'),
    film: svg('<rect x="3.4" y="6.4" width="17.2" height="12.6" rx="2.6"/><path d="M3.4 10.2h17.2M8.2 6.4 6.6 3.9M13.6 6.4l-1.6-2.5"/><path d="M10.6 12.6v4.4l4-2.2Z"/>'),
    live: svg('<circle cx="12" cy="12" r="6.6"/><circle cx="12" cy="12" r="2.6"/>'),
    person: svg('<circle cx="12" cy="8.4" r="3.4"/><path d="M5.4 19.4c.7-3.3 3.4-5.2 6.6-5.2s5.9 1.9 6.6 5.2"/>'),
    spark: svg('<path d="M12 3.6l1.8 4.6 4.6 1.8-4.6 1.8L12 16.4l-1.8-4.6L5.6 10l4.6-1.8Z"/><path d="M18.4 15.2l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8Z"/>'),
    bell: svg('<path d="M6.6 16.2V11a5.4 5.4 0 0 1 10.8 0v5.2l1.4 1.6H5.2Z"/><path d="M10 19.6a2.2 2.2 0 0 0 4 0"/>'),
    phone: svg('<rect x="7" y="2.6" width="10" height="18.8" rx="2.6"/><path d="M10.6 5.6h2.8"/>'),
    globe: svg('<circle cx="12" cy="12" r="8.2"/><path d="M3.8 12h16.4M12 3.8c2.2 2.3 3.3 5 3.3 8.2S14.2 17.9 12 20.2C9.8 17.9 8.7 15.2 8.7 12S9.8 6.1 12 3.8Z"/>'),
    refresh: svg('<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20.4 4.4v4.4H16"/>'),
    chart: svg('<path d="M4 20V4"/><path d="M4 20h16"/><path d="M7.6 16V11M11.6 16V7.6M15.6 16v-3.2M19.6 16V9.2"/>'),
    tools: svg('<path d="M14.6 4.6a4 4 0 0 0 5.3 5.3L10 19.8a2.5 2.5 0 0 1-3.6-3.6Z"/>'),
    box: svg('<path d="M3.8 8.2 12 4l8.2 4.2L12 12.4Z"/><path d="M3.8 8.2v7.6L12 20l8.2-4.2V8.2"/><path d="M12 12.4V20"/>'),
    alert: svg('<path d="M12 4.4 21 19.6H3Z"/><path d="M12 9.8v4.2"/><circle cx="12" cy="16.8" r=".9"/>'),
    card: svg('<rect x="3" y="6" width="18" height="12" rx="2.6"/><path d="M3 10.2h18"/>'),
    signal: svg('<path d="M4 18v-3.4M9.3 18v-6.2M14.6 18V8.4M20 18V5.6"/>'),
    play: svg('<path d="M8.5 5.6 19 12 8.5 18.4Z"/>'),
    stop: svg('<rect x="6.5" y="6.5" width="11" height="11" rx="2.2"/>'),
    pause: svg('<path d="M9 5.8v12.4M15 5.8v12.4"/>'),
    headphones: svg('<path d="M4.5 15.5v-2.2a7.5 7.5 0 0 1 15 0v2.2"/><rect x="3.2" y="14" width="4.2" height="6.2" rx="2.1"/><rect x="16.6" y="14" width="4.2" height="6.2" rx="2.1"/>'),
    star: svg('<path d="m12 4.6 2.3 4.8 5.2.7-3.8 3.6.9 5.2-4.6-2.5-4.6 2.5.9-5.2L4.5 10l5.2-.7Z"/>'),
    battery: svg('<rect x="3" y="8" width="15" height="8" rx="2.2"/><path d="M20.2 11v2"/><rect x="5" y="10" width="9" height="4" rx="1"/>')
  };
  // kolejność etykiet w dolnym pasku → nazwa ikony
  var BY_LABEL = [
    [/^(chats|czaty|wiadomości)/i, 'chats'],
    [/^(osoby|kontakty|contacts)/i, 'people'],
    [/^(profile|profil)/i, 'profile'],
    [/^(wideo|video)/i, 'video'],
    [/^(muzyka|music)/i, 'music'],
    [/^(opcje|ustawienia|settings)/i, 'settings']
  ];
  function iconFor(label) {
    for (var i = 0; i < BY_LABEL.length; i++) if (BY_LABEL[i][0].test(label)) return ICONS[BY_LABEL[i][1]];
    return null;
  }
  function patchTabs() {
    var bars = document.querySelectorAll('.tab-bar');
    for (var b = 0; b < bars.length; b++) {
      var items = bars[b].querySelectorAll('.tab-item');
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        if (it.getAttribute('data-rz-icon') === '1') continue;
        var iconEl = it.querySelector('.tab-icon');
        var labelEl = it.querySelector('.tab-label');
        var label = labelEl ? labelEl.textContent.trim() : '';
        // złoty plus
        var plus = it.querySelector('.tab-plus-circle');
        if (plus) {
          if (!plus.querySelector('svg')) plus.innerHTML = ICONS.plus;
          it.setAttribute('data-rz-icon', '1');
          continue;
        }
        var icon = iconFor(label);
        if (!icon || !iconEl) continue;
        iconEl.innerHTML = icon;
        it.setAttribute('data-rz-icon', '1');
      }
    }
  }
  // akcje w nagłówku listy czatów (👥 i +) też dostają ikony z zestawu
  function patchHeaderButtons() {
    var heads = document.querySelectorAll('.logo-header, .tab-header');
    for (var h = 0; h < heads.length; h++) {
      var btns = heads[h].querySelectorAll('button');
      for (var i = 0; i < btns.length; i++) {
        var b = btns[i];
        if (b.getAttribute('data-rz-icon') === '1' || b.querySelector('svg')) continue;
        var t = (b.textContent || '').trim();
        if (t === '👥') { b.innerHTML = ICONS.people; b.setAttribute('data-rz-icon', '1'); b.setAttribute('aria-label', 'Osoby'); }
        else if (t === '+' || t === '＋') { b.innerHTML = ICONS.plus; b.setAttribute('data-rz-icon', '1'); b.setAttribute('aria-label', 'Nowa rozmowa'); }
      }
    }
  }
  // ---------- 2.86.1: koniec z emoji w nagłówkach i akcjach ----------------
  // Zamieniamy wyłącznie samodzielne emoji-ikony (🛡️, 🔒, 🎨, 🤖, 🧹, 📶, 🔋,
  // 🔍, 💳). Emoji w treści wiadomości i w nazwach motywów zostają, bo tam
  // pełnią rolę ilustracji, nie ikony interfejsu.
  var EMOJI_MAP = {
    '\u{1F6E1}\u{FE0F}': 'shield', '\u{1F6E1}': 'shield',
    '\u{1F512}': 'lock', '\u{1F513}': 'lock',
    '\u{1F513}\uFE0F': 'unlock',
    '\u{1F3A8}': 'palette',
    '\u{1F916}': 'robot',
    '\u{1F9F9}': 'broom',
    '\u{1F50D}': 'search',
    '\u{1F4F6}': 'signal',
    '\u{1F50B}': 'battery',
    '\u{1F4B3}': 'card',
    '\u25B6\uFE0F': 'play', '\u25B6': 'play',
    '\u23F9\uFE0F': 'stop', '\u23F9': 'stop', '\u25A0': 'stop', '\u2B1B': 'stop',
    '\u23F8\uFE0F': 'pause', '\u23F8': 'pause',
    '\u{1F3A7}': 'headphones',
    '\u21A9\uFE0F': 'back', '\u2190': 'back',
    '\u{1F4DD}': 'note', '\u{1F4AC}': 'chat', '\u{1F4F7}': 'image', '\u{1F4F8}': 'image',
    '\u{1F3A4}': 'voice', '\u{1F3A5}': 'video',
    '\u{1F3AC}': 'film', '\u{1F534}': 'live', '\u{1F535}': 'live',
    '\u2728': 'spark',
    '\u{1F600}': 'person', '\u{1F4BC}': 'box', '\u{1F3AE}': 'spark', '\u{1F3B5}': 'music',
    '\u{1F634}': 'person', '\u{1F355}': 'box', '\u2708': 'globe', '\u{1F3C0}': 'live',
    '\u2615': 'box', '\u{1F4BB}': 'phone',
    '\u{1F514}': 'bell', '\u{1F4F1}': 'phone', '\u{1F310}': 'globe', '\u{1F504}': 'refresh',
    '\u{1F4CA}': 'chart', '\u{1F6E0}': 'tools', '\u{1F4B0}': 'card', '\u{1F4E6}': 'box',
    '\u{1F6A8}': 'alert', '\u26A0': 'alert',
    '\u{1F464}': 'person', '\u{1F465}': 'people',
    '\u2B50': 'star', '\u2606': 'star', '\u2605': 'star',
    '\u2699\uFE0F': 'settings'
  };
  var EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]\u{FE0F}?/gu;
  var KEEP = /^(theme|motyw|rm-|tab-|chat-)/i;
  function iconNode(name) {
    var svg = ICONS[name];
    if (!svg) return null;
    var span = document.createElement('span');
    span.className = 'rz-ico';
    span.setAttribute('aria-hidden', 'true');
    span.innerHTML = svg;
    return span;
  }
  function patchEmoji() {
    var roots = document.querySelectorAll('.settings-tab, .settings-content, .logo-header, .search-bar, .status-bar, .rise-sound-block, .rs-admin-box, .rm-root, .rise-music-tab, .rs-feed, .rs-row, .rs-live, .chat-header, .chat-input-bar, .input-field-wrapper, .chat-view, .rs-live-head, .desktop-chat-placeholder, .contacts-list, .empty-state, .rs-sheet-box, .rs-sheet, .profile-tab, .contacts-tab, .directory-list, .profile-content');
    for (var r = 0; r < roots.length; r++) {
      var walker = document.createTreeWalker(roots[r], NodeFilter.SHOW_TEXT, null);
      var nodes = [], n;
      while ((n = walker.nextNode())) {
        if (!n.nodeValue || !EMOJI_RE.test(n.nodeValue)) continue;
        EMOJI_RE.lastIndex = 0;
        var host = n.parentElement;
        if (!host || host.closest('.rz-ico') || host.getAttribute('data-rz-keep') === '1') continue;
        // statusy profilu i treść użytkownika zostają emoji (to treść, nie ikona UI)
        if (host.closest('.status-option, .status-picker, .profile-status, .msg-bubble, .message-bubble')) continue;
        // nie ruszamy treści wiadomości ani pól edycyjnych
        if (host.closest('.msg-bubble, .message-bubble, input, textarea, [contenteditable="true"], .contact-name, .last-message, .rs-caption, .contact-details, .chat-header-info h3, .rs-author b, .directory-info h4, .chat-empty')) continue;
        nodes.push(n);
      }
      for (var i = 0; i < nodes.length; i++) {
        var node = nodes[i], hostEl = node.parentElement;
        var txt = node.nodeValue;
        var lead = txt.match(EMOJI_RE);
        if (!lead || lead.length !== 1) continue;
        var rest = txt.replace(EMOJI_RE, '').trim();
        var name = EMOJI_MAP[lead[0]] || EMOJI_MAP[lead[0].replace(/\u{FE0F}/u, '')];
        if (!name) continue;
        var ic = iconNode(name);
        if (!ic) continue;
        // emoji było całą treścią → podmieniamy na ikonę;
        // było prefiksem nagłówka → ikona + tekst obok
        if (!rest) { hostEl.replaceChild(ic, node); }
        else {
          node.nodeValue = ' ' + rest;
          hostEl.insertBefore(ic, node);
        }
        hostEl.setAttribute('data-rz-keep', '0');
      }
    }
  }
  // plakietki nadawane inline przez aplikację (np. „E2E ENCRYPTED” w zieleni)
  // sprowadzamy do neutralnej pigułki systemu
  function patchPills() {
    var el = document.querySelectorAll('span, div, b');
    for (var i = 0; i < el.length; i++) {
      var e = el[i];
      if (e.getAttribute('data-rz-pill') === '1') continue;
      var t = (e.textContent || '').trim();
      if (!/^E2E ?ENCRYPTED/i.test(t) || t.length > 24) continue;
      if (e.children.length > 1) continue;
      e.setAttribute('data-rz-pill', '1');
      e.classList.add('rz-pill');
    }
  }
  // pasek statusu telefonu: emoji → ikony SVG (sygnał, Wi-Fi, bateria)
  function patchStatusBar() {
    var bar = document.querySelector('.status-bar');
    if (!bar || bar.getAttribute('data-rz-status') === '1') return;
    var icons = bar.querySelectorAll('.status-signal, .status-wifi, .status-battery');
    for (var i = 0; i < icons.length; i++) {
      var el = icons[i], t = (el.textContent || '').trim(), name = null;
      if (/^[0-9]{1,3}%/.test(t)) name = 'battery';
      else if (/\u{1F4F6}/u.test(t)) name = 'signal';
      else if (/\u{1F4F6}|\u{1F4E1}/u.test(t)) name = 'signal';
      else if (/\u{1F310}|\u{1F4E1}|\bWIFI\b/i.test(t)) name = 'globe';
      else if (/[0-9]{1,3}%|\u{1F50B}/u.test(t)) name = 'battery';
      if (!name) continue;
      var ic = iconNode(name);
      if (!ic) continue;
      var pct = (t.match(/([0-9]{1,3})%/) || [])[1];
      el.innerHTML = '';
      el.appendChild(ic);
      if (pct) { var sp = document.createElement('span'); sp.textContent = pct + '%'; sp.className = 'rz-pct'; el.appendChild(sp); }
      el.setAttribute('data-rz-icon', '1');
    }
    bar.setAttribute('data-rz-status', '1');
  }
  // 2.87.0: spójny język interfejsu — kilka miejsc ma jeszcze angielskie
  // teksty z bundla; podmieniamy je na polskie odpowiedniki (idempotentnie).
  var PL = [
    [/^Search chats\.\.\.$/i, 'Szukaj rozmów…'],
    [/^Search\.\.\.$/i, 'Szukaj…'],
    [/^Type a secure message.*$/i, 'Napisz wiadomość…'],
    [/^Type a message.*$/i, 'Napisz wiadomość…'],
    [/^No messages yet\. Say hello!$/i, 'Brak wiadomości — napisz pierwszą.'],
    [/^No messages yet$/i, 'Brak wiadomości'],
    [/^SECURITY & SESSION$/i, 'BEZPIECZEŃSTWO I SESJA'],
    [/^APPEARANCE$/i, 'WYGLĄD'],
    [/^AI$/i, 'AI'],
    [/^App Lock$/i, 'Blokada aplikacji'],
    [/^App Icon$/i, 'Ikona aplikacji'],
    [/^Language & Translation$/i, 'Język i tłumaczenia'],
    [/^App Updates$/i, 'Aktualizacje'],
    [/^Active Theme$/i, 'Aktywny motyw'],
    [/^Status konta$/i, 'Status konta'],
    [/^Chats$/i, 'Czaty'],
    [/^Contacts$/i, 'Osoby'],
    [/^Profile$/i, 'Profil'],
    [/^Settings$/i, 'Ustawienia'],
    [/^Search contacts\.\.\.$/i, 'Szukaj osób…'],
    [/^My Contacts$/i, 'MOJE KONTAKTY'],
    [/^No contacts added yet\..*$/i, 'Brak kontaktów — wyszukaj poniżej, aby dodać.'],
    [/^Log out$/i, 'Wyloguj się'],
    [/^LOG OUT$/i, 'WYLOGUJ SIĘ'],
    [/^Delete Account$/i, 'Usuń konto'],
    [/^DELETE ACCOUNT$/i, 'USUŃ KONTO'],
    [/^Active Account$/i, 'Aktywne konto'],
    [/^Auto-Wipe Messages$/i, 'Automatyczne czyszczenie'],
    [/^Purge received messages from server instantly$/i, 'Usuwa odebrane wiadomości z serwera'],
    [/^E2E Chat Encryption$/i, 'Szyfrowanie end-to-end'],
    [/^E2E ENCRYPTED$/i, 'SZYFROWANIE E2E'],
    [/^Chat$/i, 'Czat'],
    [/^Log In$/i, 'Zaloguj się'],
    [/^Sign Up$/i, 'Załóż konto'],
    [/^Forgot password\?$/i, 'Nie pamiętam hasła'],
    [/^Change Photo[\s\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]*$/iu, 'Zmień zdjęcie'],
    [/^FULL NAME$/i, 'IMIĘ I NAZWISKO'],
    [/^STATUS$/i, 'STATUS'],
    [/^BIO$/i, 'OPIS'],
    [/^EMAIL$/i, 'E-MAIL'],
    [/^Hey there! I am using Rise Messenger\.$/i, 'Cześć! Korzystam z Rises.'],
    [/^Proud teammate of Rise\.$/i, 'Członek zespołu Rises.'],
    [/^Save$/i, 'Zapisz'],
    [/^Cancel$/i, 'Anuluj'],
    [/^Edit$/i, 'Edytuj'],
    [/^Delete$/i, 'Usuń'],
    [/^Send$/i, 'Wyślij']
  ];
  function translate(node) {
    var v = node.nodeValue;
    if (!v) return;
    var s = v.trim();
    if (!s) return;
    for (var i = 0; i < PL.length; i++) {
      if (PL[i][0].test(s)) {
        var lead = v.slice(0, v.indexOf(s));
        var tail = v.slice(v.indexOf(s) + s.length);
        node.nodeValue = lead + s.replace(PL[i][0], PL[i][1]) + tail;
        return;
      }
    }
  }
  function patchText() {
    var host = document.querySelector('.phone-screen') || document.body;
    var w = document.createTreeWalker(host, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) {
      var p = n.parentElement;
      if (!p || p.closest('input, textarea, [contenteditable="true"], .msg-bubble, .message-bubble, script, style')) continue;
      translate(n);
    }
    var inputs = document.querySelectorAll('input[placeholder], textarea[placeholder]');
    for (var i = 0; i < inputs.length; i++) {
      var el = inputs[i], ph = el.getAttribute('placeholder') || '';
      for (var k = 0; k < PL.length; k++) if (PL[k][0].test(ph)) { el.setAttribute('placeholder', ph.replace(PL[k][0], PL[k][1])); break; }
    }
  }
  function run() {
    try { patchTabs(); patchHeaderButtons(); patchEmoji(); patchPills(); patchStatusBar(); patchText(); } catch (e) {}
  }
  window.RISE_UI = { icons: ICONS, refresh: run };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
  try {
    new MutationObserver(function () { run(); })
      .observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) {}
  setInterval(run, 1500);
})();
