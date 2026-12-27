/* Rises — panel bezpieczeństwa (kody zapasowe, urządzenia, zatwierdzanie) */
(function () {
  "use strict";
  var SB = "https://zxmnhbkqhupoaaocwzhw.supabase.co";
  var KEY = "sb_publishable_wZDLcF79U5_urQcXmUneOw_eykEZ5Sb";
  var FN = SB + "/functions/v1/auth-recovery";
  var TOKEN_KEY = "sb-zxmnhbkqhupoaaocwzhw-auth-token";

  function session() {
    try {
      var raw = localStorage.getItem(TOKEN_KEY);
      if (!raw) return null;
      var o = JSON.parse(raw);
      return o && o.access_token ? o : null;
    } catch (e) { return null; }
  }
  function authHeaders(extra) {
    var s = session();
    var h = { apikey: KEY, "Content-Type": "application/json" };
    if (s) h.Authorization = "Bearer " + s.access_token;
    if (extra) for (var k in extra) h[k] = extra[k];
    return h;
  }
  function rpc(name, args) {
    return fetch(SB + "/rest/v1/rpc/" + name, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(args || {})
    }).then(function (r) {
      return r.text().then(function (t) {
        var d = null;
        try { d = JSON.parse(t); } catch (e) {}
        if (!r.ok) throw new Error((d && (d.message || d.error)) || "Błąd serwera (" + r.status + ")");
        return d;
      });
    });
  }

  /* ---------- pomocnicze UI ---------- */
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function toast(msg, kind) {
    var t = el("div", "rise-toast " + (kind || ""), msg);
    document.body.appendChild(t);
    setTimeout(function () { t.classList.add("show"); }, 10);
    setTimeout(function () {
      t.classList.remove("show");
      setTimeout(function () { t.remove(); }, 300);
    }, 3200);
  }
  var DEVICE_ID_KEY = "rise-device-id";
  function deviceId() {
    var d = localStorage.getItem(DEVICE_ID_KEY);
    if (!d) {
      d = "dev-" + Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem(DEVICE_ID_KEY, d);
    }
    return d;
  }
  function deviceName() {
    var ua = navigator.userAgent || "";
    if (/Android/i.test(ua)) return "Android";
    if (/iPhone|iPad/i.test(ua)) return "iPhone / iPad";
    return "Urządzenie";
  }

  /* ---------- szkielet panelu ---------- */
  var panel = null;
  function buildPanel() {
    if (panel) return panel;
    panel = el("div", "rise-panel-backdrop");
    panel.innerHTML =
      '<div class="rise-panel" role="dialog" aria-modal="true">' +
        '<div class="rise-panel-head">' +
          '<h3>Bezpieczeństwo</h3>' +
          '<button class="rise-x" aria-label="Zamknij">&times;</button>' +
        "</div>" +
        '<div class="rise-tabs">' +
          '<button data-tab="account" class="on">Konto</button>' +
          '<button data-tab="codes">Kody zapasowe</button>' +
          '<button data-tab="devices">Urządzenia</button>' +
          '<button data-tab="approve">Zatwierdź logowanie</button>' +
        "</div>" +
        '<div class="rise-body"></div>' +
      "</div>";
    document.body.appendChild(panel);
    panel.addEventListener("click", function (ev) {
      if (ev.target === panel) close();
    });
    panel.querySelector(".rise-x").addEventListener("click", close);
    panel.querySelectorAll(".rise-tabs button").forEach(function (b) {
      b.addEventListener("click", function () {
        panel.querySelectorAll(".rise-tabs button").forEach(function (x) { x.classList.remove("on"); });
        b.classList.add("on");
        render(b.dataset.tab);
      });
    });
    return panel;
  }
  function open(tab) {
    buildPanel().classList.add("open");
    var b = panel.querySelector('[data-tab="' + (tab || "account") + '"]');
    if (b) b.click();
  }
  function close() { if (panel) panel.classList.remove("open"); }

  var body = function () { return panel.querySelector(".rise-body"); };
  function setBody(html) { body().innerHTML = html; return body(); }

  /* ---------- 1. kody zapasowe ---------- */
  function renderCodes() {
    var s = session();
    if (!s) {
      setBody('<p class="rise-note">Zaloguj się, aby zarządzać kodami zapasowymi.</p>');
      return;
    }
    var b = setBody(
      '<p class="rise-note">Kody zapasowe pozwalają odzyskać konto, gdy zapomnisz hasła — <b>bez poczty i bez telefonu</b>. Każdy kod działa tylko raz.</p>' +
      '<div class="rise-counter">Sprawdzam…</div>' +
      '<button class="rise-btn gold" data-act="gen">Wygeneruj nowy zestaw 8 kodów</button>' +
      '<div class="rise-codes"></div>'
    );
    rpc("recovery_codes_left").then(function (n) {
      var c = b.querySelector(".rise-counter");
      if (c) c.textContent = "Pozostało ważnych kodów: " + (n == null ? 0 : n);
    }).catch(function (e) {
      var c = b.querySelector(".rise-counter");
      if (c) c.textContent = e.message;
    });

    b.querySelector('[data-act="gen"]').addEventListener("click", function () {
      var btn = this;
      if (!confirm("Nowy zestaw unieważni wszystkie poprzednie, niewykorzystane kody. Kontynuować?")) return;
      btn.disabled = true;
      btn.textContent = "Generuję…";
      rpc("generate_recovery_codes", { p_count: 8 }).then(function (rows) {
        var codes = (rows || []).map(function (r) { return r.code; });
        btn.disabled = false;
        btn.textContent = "Wygeneruj nowy zestaw 8 kodów";
        var wrap = b.querySelector(".rise-codes");
        wrap.innerHTML =
          '<div class="rise-warn">Zapisz te kody teraz. Nie pokażą się ponownie.</div>' +
          '<div class="rise-codegrid">' +
          codes.map(function (c) { return '<code>' + c + "</code>"; }).join("") +
          "</div>" +
          '<button class="rise-btn ghost" data-act="copy">Kopiuj wszystkie</button>';
        wrap.querySelector('[data-act="copy"]').addEventListener("click", function () {
          var txt = codes.join("\n");
          if (navigator.clipboard) {
            navigator.clipboard.writeText(txt).then(function () { toast("Skopiowane", "ok"); });
          } else {
            var ta = document.createElement("textarea");
            ta.value = txt; document.body.appendChild(ta); ta.select();
            document.execCommand("copy"); ta.remove(); toast("Skopiowane", "ok");
          }
        });
        var c = b.querySelector(".rise-counter");
        if (c) c.textContent = "Pozostało ważnych kodów: " + codes.length;
      }).catch(function (e) {
        btn.disabled = false;
        btn.textContent = "Wygeneruj nowy zestaw 8 kodów";
        toast(e.message, "err");
      });
    });
  }

  /* ---------- 2. urządzenia ---------- */
  function renderDevices() {
    if (!session()) {
      setBody('<p class="rise-note">Zaloguj się, aby zobaczyć swoje urządzenia.</p>');
      return;
    }
    var b = setBody('<p class="rise-note">To urządzenie:</p><div class="rise-devlist">Ładuję…</div>');
    rpc("recovery_codes_left").catch(function () {}); // rozgrzewka sesji
    fetch(SB + "/rest/v1/trusted_devices?select=device_id,device_name,platform,trusted,revoked_at,last_seen_at&order=last_seen_at.desc", {
      headers: authHeaders()
    }).then(function (r) { return r.json(); }).then(function (rows) {
      var me = deviceId();
      if (!rows.length) {
        b.querySelector(".rise-devlist").innerHTML =
          '<p class="rise-empty">Brak zaufanych urządzeń. Pojawią się tutaj, gdy zatwierdzisz logowanie z drugiego telefonu.</p>';
        return;
      }
      b.querySelector(".rise-devlist").innerHTML = rows.map(function (d) {
        var isMe = d.device_id === me;
        var off = d.revoked_at ? " odwołane" : "";
        return (
          '<div class="rise-dev' + (d.revoked_at ? " off" : "") + '">' +
            '<div><b>' + (d.device_name || "Urządzenie") + (isMe ? " (to urządzenie)" : "") + "</b>" +
            '<span>' + (d.platform || "") + (d.last_seen_at ? " · " + new Date(d.last_seen_at).toLocaleDateString("pl-PL") : "") + off + "</span></div>" +
            (d.revoked_at ? "" : '<button class="rise-btn tiny" data-dev="' + d.device_id + '">Oznacz jako niezaufane</button>') +
          "</div>"
        );
      }).join("");
      b.querySelectorAll("[data-dev]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var id = btn.dataset.dev;
          if (!confirm("Oznaczyć urządzenie jako niezaufane? Nie jest potwierdzone, że spowoduje to wylogowanie sesji.")) return;
          rpc("revoke_device", { p_device_id: id }).then(function () {
            toast("Urządzenie unieważnione", "ok");
            renderDevices();
          }).catch(function (e) { toast(e.message, "err"); });
        });
      });
    }).catch(function (e) {
      b.querySelector(".rise-devlist").innerHTML = '<p class="rise-empty">' + e.message + "</p>";
    });
  }

  /* ---------- 3. zatwierdzanie logowania ---------- */
  function renderApprove() {
    if (!session()) {
      setBody('<p class="rise-note">Zaloguj się tutaj, aby zatwierdzać logowania na innych urządzeniach.</p>');
      return;
    }
    var b = setBody(
      '<p class="rise-note">Gdy na innym telefonie pojawi się prośba o logowanie, wpisz tutaj kod z tamtego ekranu i zdecyduj.</p>' +
      '<label class="rise-label">Kod z drugiego urządzenia</label>' +
      '<input class="rise-input" id="rise-approve-code" placeholder="np. RISE-4821" autocomplete="off">' +
      '<div class="rise-actions">' +
        '<button class="rise-btn gold" data-act="find">Sprawdź kod</button>' +
      "</div>" +
      '<div class="rise-result"></div>'
    );
    b.querySelector('[data-act="find"]').addEventListener("click", function () {
      var code = (b.querySelector("#rise-approve-code").value || "").trim();
      if (!code) { toast("Wpisz kod", "err"); return; }
      var res = b.querySelector(".rise-result");
      res.innerHTML = "Sprawdzam…";
      rpc("device_approval_status", { p_code: code }).then(function (rows) {
        var row = rows && rows[0];
        if (!row) {
          res.innerHTML = '<p class="rise-empty">Nie znaleziono prośby o tym kodzie. Sprawdź, czy kod jest aktualny.</p>';
          return;
        }
        if (row.status !== "pending") {
          var map = { approved: "już zatwierdzone", denied: "odrzucone", expired: "wygasło", used: "wykorzystane" };
          res.innerHTML = '<p class="rise-empty">Ta prośba jest ' + (map[row.status] || row.status) + ".</p>";
          return;
        }
        res.innerHTML =
          '<div class="rise-confirm">' +
            "<b>Ktoś próbuje się zalogować na Twoje konto.</b>" +
            "<span>Jeśli to Ty — zatwierdź. Jeśli nie — odrzuć i zmień hasło.</span>" +
            '<label class="rise-check"><input type="checkbox" id="rise-trust" checked> Zaufaj temu urządzeniu na przyszłość</label>' +
            '<div class="rise-actions">' +
              '<button class="rise-btn gold" data-act="yes">Zatwierdź logowanie</button>' +
              '<button class="rise-btn ghost" data-act="no">Odrzuć</button>' +
            "</div>" +
          "</div>";
        var decide = function (ok) {
          var approvalId = null;
          rpc("device_approval_status", { p_code: code }).then(function () {
            // potrzebujemy id — bierzemy z tabeli
            // Dopasuj dokładnie wpisany kod; nie zatwierdzaj innej, nowszej prośby.
            var normalizedCode = code.toUpperCase().replace(/[- ]/g, "");
            return fetch(SB + "/rest/v1/login_approvals?select=id&status=eq.pending&code=eq." + encodeURIComponent(normalizedCode) + "&order=created_at.desc&limit=1", { headers: authHeaders() })
              .then(function (r) { if (!r.ok) throw new Error("Nie można sprawdzić prośby (" + r.status + ")"); return r.json(); })
              .then(function (rows2) {
                approvalId = rows2 && rows2[0] && rows2[0].id;
                if (!approvalId) throw new Error("Prośba wygasła");
                var trust = b.querySelector("#rise-trust");
                return rpc("device_approval_decide", {
                  p_approval_id: approvalId,
                  p_approve: ok,
                  p_trust_device: !!(trust && trust.checked)
                });
              });
          }).then(function (st) {
            if (st === "approved") toast("Prośba zatwierdzona", "ok");
            else if (st === "denied") toast("Prośba odrzucona", "ok");
            else toast("Status prośby: " + String(st), "err");
            res.innerHTML = '<p class="rise-empty">Gotowe: ' + st + ".</p>";
          }).catch(function (e) { toast(e.message, "err"); });
        };
        res.querySelector('[data-act="yes"]').addEventListener("click", function () { decide(true); });
        res.querySelector('[data-act="no"]').addEventListener("click", function () { decide(false); });
      }).catch(function (e) { res.innerHTML = '<p class="rise-empty">' + e.message + "</p>"; });
    });
  }

  /* ---------- 4. konto: e-mail po zalogowaniu + włączenie 2FA ---------- */
  function renderAccount() {
    if (!session()) {
      setBody('<p class="rise-note">Zaloguj się, aby zarządzać kontem.</p>');
      return;
    }
    var b = setBody('<p class="rise-note">Ładuję dane konta…</p>');
    rpc("my_account_info").then(function (rows) {
      var a = (rows && rows[0]) || {};
      var hasMail = !!a.has_real_email;
      var twofa = !!a.two_factor;
      var codes = a.codes_left || 0;
      b.innerHTML =
        '<div class="rise-card">' +
          '<div class="rise-kv"><span>Login</span><b>' + (a.login || "—") + "</b></div>" +
          '<div class="rise-kv"><span>Adres e-mail</span><b>' +
            (hasMail ? a.email : "nie ustawiono") + "</b></div>" +
          '<div class="rise-kv"><span>Kody zapasowe</span><b>' + codes + "</b></div>" +
          '<div class="rise-kv"><span>Weryfikacja dwuetapowa</span><b class="' +
            (twofa ? "on" : "off") + '">' + (twofa ? "włączona" : "wyłączona") + "</b></div>" +
        "</div>";

      // --- e-mail ---
      var mailBlock = el("div");
      mailBlock.innerHTML =
        '<label class="rise-label">' + (hasMail ? "Zmień adres e-mail" : "Ustaw adres e-mail") + "</label>" +
        '<input class="rise-input" id="acc-mail" type="email" autocapitalize="off" spellcheck="false" ' +
          'placeholder="ty@przyklad.pl" value="' + (hasMail ? a.email : "") + '">' +
        '<button class="rise-btn gold" data-act="mail">Zapisz adres</button>' +
        '<div id="acc-mail-msg"></div>' +
        '<p class="rise-hint">Adres służy do kontaktu i do odzyskania hasła kodem. ' +
        "Logowanie nadal działa po loginie.</p>";
      b.appendChild(mailBlock);

      mailBlock.querySelector('[data-act="mail"]').addEventListener("click", function () {
        var btn = this;
        var v = (b.querySelector("#acc-mail").value || "").trim().toLowerCase();
        var msg = b.querySelector("#acc-mail-msg");
        msg.innerHTML = "";
        if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v)) {
          msg.innerHTML = '<div class="rise-msg err">Podaj poprawny adres e-mail.</div>';
          return;
        }
        btn.disabled = true; btn.textContent = "Zapisuję…";
        fetch(SB + "/functions/v1/account-email", {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify({ email: v })
        })
          .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
          .then(function (res) {
            btn.disabled = false; btn.textContent = "Zapisz adres";
            if (res.d && res.d.ok) {
              msg.innerHTML = '<div class="rise-msg ok">Adres zapisany. Możesz go teraz używać do odzyskiwania hasła.</div>';
              setTimeout(renderAccount, 900);
            } else {
              msg.innerHTML = '<div class="rise-msg err">' +
                ((res.d && res.d.error) || "Nie udało się zapisać.") + "</div>";
            }
          })
          .catch(function () {
            btn.disabled = false; btn.textContent = "Zapisz adres";
            msg.innerHTML = '<div class="rise-msg err">Brak połączenia.</div>';
          });
      });

      // --- 2FA ---
      var tfaBlock = el("div");
      tfaBlock.innerHTML =
        '<div class="rise-sep"></div>' +
        '<label class="rise-label">Weryfikacja dwuetapowa</label>' +
        '<p class="rise-hint">Gdy włączysz, nowe urządzenie będzie musiało zostać zatwierdzone, ' +
        "zanim uzyska dostęp do konta. Wymaga to co najmniej jednego kodu zapasowego.</p>" +
        '<button class="rise-btn ' + (twofa ? "ghost" : "gold") + '" data-act="tfa">' +
          (twofa ? "Wyłącz weryfikację dwuetapową" : "Włącz weryfikację dwuetapową") + "</button>" +
        '<div id="acc-tfa-msg"></div>';
      b.appendChild(tfaBlock);

      tfaBlock.querySelector('[data-act="tfa"]').addEventListener("click", function () {
        var btn = this;
        var target = !twofa;
        if (target && codes === 0) {
          b.querySelector("#acc-tfa-msg").innerHTML =
            '<div class="rise-msg err">Najpierw wygeneruj kody zapasowe — inaczej zamkniesz się bez dostępu do konta.</div>';
          return;
        }
        btn.disabled = true;
        rpc("set_two_factor", { p_enabled: target }).then(function () {
          toast(target ? "Weryfikacja dwuetapowa włączona" : "Weryfikacja wyłączona", "ok");
          renderAccount();
        }).catch(function (e) {
          btn.disabled = false;
          b.querySelector("#acc-tfa-msg").innerHTML = '<div class="rise-msg err">' + e.message + "</div>";
        });
      });
    }).catch(function (e) {
      b.innerHTML = '<p class="rise-empty">' + e.message + "</p>";
    });
  }

  function render(tab) {
    if (tab === "codes") renderCodes();
    else if (tab === "devices") renderDevices();
    else if (tab === "account") renderAccount();
    else renderApprove();
  }

  /* ---------- wejście z Ustawień (zastępuje pływający przycisk) ---------- */
  // Przycisk 🛡️ zasłaniał dolną nawigację, więc panel otwiera się kartą
  // „Bezpieczeństwo konta" w grupie „Bezpieczeństwo i sesja" w Ustawieniach.
  var cardDone = false;

  function mountSettingsCard() {
    var row = document.querySelector(".setting-row");
    if (!row || !row.parentElement) return false;
    if (document.querySelector(".rise-sec-row")) { cardDone = true; return true; }

    var btn = el("button", "rise-sec-row");
    btn.innerHTML = '<span class="rise-sec-ico">🛡️</span>' +
                    '<span class="rise-sec-txt">Bezpieczeństwo konta</span>' +
                    '<span class="rise-sec-arr">›</span>';
    btn.addEventListener("click", function () { open("account"); });

    var wrap = el("div", "setting-row");
    wrap.style.cssText = "border-bottom:none;padding:6px 0;background:none";
    wrap.appendChild(btn);
    row.parentElement.insertBefore(wrap, row.parentElement.firstChild);
    cardDone = true;
    return true;
  }

  /* ---------- pływający przycisk ---------- */
  function mountFab() {
    if (document.querySelector(".rise-fab")) return;
    var fab = el("button", "rise-fab");
    fab.title = "Bezpieczeństwo konta";
    fab.setAttribute("aria-label", "Bezpieczeństwo konta");
    fab.innerHTML = "🛡️";
    fab.style.display = "none"; // v2.42.0: przycisk zasłaniał dolną nawigację — panel otwiera się z Ustawień
    fab.addEventListener("click", function () { open("account"); });
    document.body.appendChild(fab);
  }

  /* ---------- ekran „Nie pamiętam hasła" ---------- */
  var recoverOpen = false;

  function buildRecoverForm() {
    var w = el("div", "rise-recover-wrap");
    w.innerHTML =
      "<h4>Odzyskiwanie hasła</h4>" +
      '<p>Odzyskaj dostęp przez e-mail przypisany do RT ID.</p>' +
      '<div class="rise-field"><label>Adres e-mail</label><input id="rc-email" type="email" autocomplete="email" placeholder="twoj@email.pl"></div>' +
      '<div class="rise-actions"><button type="button" class="rise-btn gold" id="rc-email-send">Wyślij link e-mailem</button></div>' +
      '<p>W e-mailu przytrzymaj link „Reset password”, wybierz „Kopiuj adres linku” i wklej go poniżej. Nie otwieraj linku.</p>' +
      '<div class="rise-field"><label>Link lub kod z e-maila</label><input id="rc-email-code" autocomplete="off" placeholder="Wklej skopiowany link lub kod"></div>' +
      '<div class="rise-field"><label>Nowe hasło</label><input id="rc-email-pass" type="password" autocomplete="new-password" placeholder="min. 8 znaków"></div>' +
      '<div class="rise-actions"><button type="button" class="rise-btn gold" id="rc-email-reset">Ustaw nowe hasło</button></div>' +
      '<div id="rc-email-msg" role="status" aria-live="polite"></div><hr>' +
      '<h4>Masz kod zapasowy?</h4>' +
      "<p>Wpisz login lub adres e-mail i jeden z kodów zapasowych. Kod działa tylko raz.</p>" +
      '<div class="rise-field"><label>Login lub e-mail</label>' +
        '<input id="rc-login" autocomplete="username" placeholder="np. marta lub marta@przyklad.pl"></div>' +
      '<div class="rise-field"><label>Kod zapasowy</label>' +
        '<input id="rc-code" autocomplete="one-time-code" placeholder="XXXX-XXXX" ' +
        'style="letter-spacing:.12em;text-align:center;text-transform:uppercase"></div>' +
      '<div class="rise-field"><label>Nowe hasło</label>' +
        '<input id="rc-pass" type="password" autocomplete="new-password" placeholder="min. 8 znaków"></div>' +
      '<div class="rise-actions">' +
        '<button class="rise-btn gold" id="rc-go">Zmień hasło</button>' +
      "</div>" +
      '<button class="rise-recover-link" id="rc-back">Wróć do logowania</button>' +
      '<div id="rc-msg"></div>';

    function showEmail(msg, ok){var out=w.querySelector("#rc-email-msg");out.textContent=msg;out.className="rise-msg "+(ok?"ok":"err");}
    function checkedEmail(){var email=w.querySelector("#rc-email").value.trim();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new Error("Podaj poprawny adres e-mail przypisany do RT ID.");return email;}
    w.querySelector("#rc-email-send").addEventListener("click",async function(){
      var btn=this;try{var email=checkedEmail();btn.disabled=true;showEmail("Wysyłanie…",true);
        var r=await fetch(SB+"/auth/v1/recover",{method:"POST",headers:{apikey:KEY,"Content-Type":"application/json"},body:JSON.stringify({email:email})});
        if(!r.ok)throw new Error(r.status===429?"Zbyt wiele prób. Odczekaj chwilę.":"Nie udało się wysłać wiadomości. Spróbuj później.");
        showEmail("Jeśli konto ma ten adres, sprawdź skrzynkę i folder spam. Skopiuj link resetowania z wiadomości.",true);
      }catch(e){showEmail(e.message||"Nie udało się połączyć.",false)}finally{btn.disabled=false;}
    });
    w.querySelector("#rc-email-reset").addEventListener("click",async function(){
      var btn=this,access=null;try{var email=checkedEmail(),code=w.querySelector("#rc-email-code").value.trim(),pass=w.querySelector("#rc-email-pass").value;
        var verify={type:"recovery"};if(/^[0-9]{6,8}$/.test(code)){verify.email=email;verify.token=code;}else{var link;try{link=new URL(code)}catch(_){throw new Error("Wklej pełny link resetowania lub kod z e-maila.")};var hash=link.searchParams.get("token")||"";if(link.origin!==SB||link.pathname!=="/auth/v1/verify"||link.searchParams.get("type")!=="recovery"||!/^[a-f0-9]{56}$/i.test(hash))throw new Error("To nie jest prawidłowy link odzyskiwania RT ID.");verify.token_hash=hash;}if(pass.length<8)throw new Error("Nowe hasło musi mieć co najmniej 8 znaków.");btn.disabled=true;showEmail("Sprawdzam…",true);
        var vr=await fetch(SB+"/auth/v1/verify",{method:"POST",headers:{apikey:KEY,"Content-Type":"application/json"},body:JSON.stringify(verify)});
        if(!vr.ok)throw new Error("Link lub kod jest nieprawidłowy, wykorzystany albo wygasł. Poproś o nową wiadomość.");var v=await vr.json();access=v.access_token;if(!access||!v.user)throw new Error("Nie udało się potwierdzić sesji odzyskiwania.");if((v.user.email||"").toLowerCase()!==email.toLowerCase())throw new Error("Link dotyczy innego konta. Poproś o nowy link dla podanego adresu.");
        var ur=await fetch(SB+"/auth/v1/user",{method:"PUT",headers:{apikey:KEY,Authorization:"Bearer "+access,"Content-Type":"application/json"},body:JSON.stringify({password:pass})});
        if(!ur.ok)throw new Error("Nie udało się zmienić hasła. Poproś o nowy kod i spróbuj ponownie.");w.querySelector("#rc-email-code").value="";w.querySelector("#rc-email-pass").value="";showEmail("Hasło zmienione. Wróć do logowania i użyj nowego hasła.",true);
      }catch(e){showEmail(e.message||"Nie udało się połączyć.",false)}finally{if(access)fetch(SB+"/auth/v1/logout?scope=local",{method:"POST",headers:{apikey:KEY,Authorization:"Bearer "+access}}).catch(function(){});btn.disabled=false;}
    });

    w.querySelector("#rc-back").addEventListener("click", function () {
      recoverOpen = false;
      renderRecover();
    });

    w.querySelector("#rc-go").addEventListener("click", function () {
      var btn = this;
      var login = w.querySelector("#rc-login").value.trim();
      var code = w.querySelector("#rc-code").value.trim();
      var pass = w.querySelector("#rc-pass").value;
      var msg = w.querySelector("#rc-msg");
      msg.innerHTML = "";

      if (!login || !code) {
        msg.innerHTML = '<div class="rise-msg err">Uzupełnij login i kod.</div>';
        return;
      }
      if (pass.length < 8) {
        msg.innerHTML = '<div class="rise-msg err">Nowe hasło musi mieć co najmniej 8 znaków.</div>';
        return;
      }

      btn.disabled = true;
      btn.textContent = "Sprawdzam…";

      fetch(FN, {
        method: "POST",
        headers: { apikey: KEY, Authorization: "Bearer " + KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ login: login, code: code, new_password: pass })
      })
        .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
        .then(function (res) {
          btn.disabled = false;
          btn.textContent = "Zmień hasło";
          if (res.d && res.d.ok) {
            msg.innerHTML = '<div class="rise-msg ok">Hasło zmienione. Pozostało kodów: ' +
              res.d.codes_left + ". Zaloguj się nowym hasłem.</div>";
            w.querySelector("#rc-code").value = "";
            w.querySelector("#rc-pass").value = "";
          } else {
            msg.innerHTML = '<div class="rise-msg err">' +
              ((res.d && res.d.error) || "Nie udało się zmienić hasła.") + "</div>";
          }
        })
        .catch(function () {
          btn.disabled = false;
          btn.textContent = "Zmień hasło";
          msg.innerHTML = '<div class="rise-msg err">Brak połączenia. Spróbuj ponownie.</div>';
        });
    });

    return w;
  }

  function renderRecover() {
    var form = document.querySelector(".auth-form");
    if (!form) return;
    var host = form.parentNode;
    var existing = host.querySelector(".rise-recover-wrap");

    var link = host.querySelector(":scope > button.rise-recover-link");
    if (recoverOpen) {
      form.style.display = "none";
      if (link) link.style.display = "none";   // nie pokazuj linku, gdy formularz jest otwarty
      if (!existing) host.insertBefore(buildRecoverForm(), form.nextSibling);
      else existing.style.display = "";
    } else {
      form.style.display = "";
      if (existing) existing.style.display = "none";
      if (link) link.style.display = "";
      if (!host.querySelector(":scope > button.rise-recover-link")) {
        var btn = el("button", "rise-recover-link", "Nie pamiętam hasła");
        btn.addEventListener("click", function () {
          recoverOpen = true;
          renderRecover();
        });
        form.parentNode.insertBefore(btn, form.nextSibling);
      }
    }
  }

  // obserwuj pojawianie się ekranu logowania
  var mo = new MutationObserver(function () {
    var currentForm = document.querySelector(".auth-form");
    if (currentForm && renderRecover._current !== currentForm) {
      renderRecover._current = currentForm;
      recoverOpen = false;
      renderRecover();
    }
    if (document.querySelector(".settings-tab") && !cardDone) mountSettingsCard();
  });
  mo.observe(document.documentElement, { childList: true, subtree: true });

  // czekamy, aż aplikacja wstanie
  var tries = 0;
  var iv = setInterval(function () {
    tries++;
    if (document.querySelector(".phone-container, .auth-screen, .splash-screen") || tries > 40) {
      // mountFab(); // v2.42.0: wyłączone — patrz komentarz w mountFab
      // karta bezpieczeństwa w Ustawieniach — próbujemy od razu i po wejściu w zakładkę
      mountSettingsCard();
      if (document.querySelector(".auth-form")) {
        renderRecover._current = document.querySelector(".auth-form");
        renderRecover();
      }
      clearInterval(iv);
    }
  }, 250);

  /* ---------- synchronizacja między urządzeniami ---------- */
  // Nasłuchuje zmian w bazie i odświeża dane, gdy inne urządzenie coś zmieni.
  // Wykorzystuje wbudowany klient Supabase aplikacji (window: nie wymaga kluczy).
  var syncState = { version: 0, timer: null, client: null };

  function syncTick() {
    var s = session();
    if (!s) return;
    fetch(SB + "/rest/v1/rpc/profiles_since", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ p_version: syncState.version })
    })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        if (!Array.isArray(rows) || rows.length === 0) return;
        var maxV = syncState.version;
        rows.forEach(function (row) {
          if (row.sync_version > maxV) maxV = row.sync_version;
        });
        if (maxV > syncState.version) {
          var first = syncState.version === 0;
          syncState.version = maxV;
          if (!first) {
            // inne urządzenie zmieniło dane — odśwież widok bez przeładowania
            try {
              window.dispatchEvent(new CustomEvent("rise:sync", { detail: { rows: rows } }));
            } catch (e) {}
            // Zdarzenie nie dowodzi, że wszystkie dane zostały zsynchronizowane.
          }
        }
      })
      .catch(function () {});
  }

  function startSync() {
    if (syncState.timer) return;
    syncTick();
    syncState.timer = setInterval(syncTick, 15000);
    // dodatkowo natychmiast po powrocie do aplikacji
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) syncTick();
    });
  }

  function stopSync() {
    if (syncState.timer) { clearInterval(syncState.timer); syncState.timer = null; }
    syncState.version = 0;
  }

  // start/stop w zależności od tego, czy jest sesja
  var syncWatch = setInterval(function () {
    if (session()) startSync();
    else stopSync();
  }, 3000);

  window.RiseSecurity = {
    open: open,
    close: close,
    showRecover: function () { recoverOpen = true; renderRecover(); },
    syncNow: syncTick,
    syncVersion: function () { return syncState.version; }
  };
})();
