/* RT 6.1 — przełącznik RT | code + własny widok code (RTcode w RT).
   Naprawa 5.6: sync() co mutację nadpisywał kliknięcie code z powrotem na RT,
   a otwarcie zależało od notatnika na liście czatów. Teraz: tryb trzyma
   wyłącznie kliknięcie użytkownika, widok code jest niezależny od listy. */
(function () {
  'use strict';
  var SB = 'https://zxmnhbkqhupoaaocwzhw.supabase.co';
  var KEY = 'sb_publishable_wZDLcF79U5_urQcXmUneOw_eykEZ5Sb';
  var mode = 'rt'; /* jedyne źródło prawdy; zmienia tylko kliknięcie */
  var el = null, btnRT = null, btnCode = null, view = null;
  var model = 'flash'; /* parametr backendu Mey, bez UI wyboru trybu */
  var history = [];
  try { history = JSON.parse(localStorage.getItem('rise-notepad-chat')) || []; } catch (e) {}
  var busy = false;
  var chatMode='agent', source='mey', attachments=[], lang='pl';
  try{chatMode=localStorage.getItem('rt5-code-mode')==='chat'?'chat':'agent';source=localStorage.getItem('rt5-code-source')==='api'?'api':'mey';lang=localStorage.getItem('rt5-code-lang')||'pl';}catch(e){}
  var convs=[],activeConv=null,projects=[];
  try{convs=JSON.parse(localStorage.getItem('rt5-code-conversations'))||[];}catch(e){}
  try{projects=JSON.parse(localStorage.getItem('rt5-code-projects'))||[];}catch(e){}
  if(!convs.length){convs=[{id:'c'+Date.now(),title:history.length?'Rozmowa z notatnika':'Nowa rozmowa',updated:Date.now(),messages:history}];}
  activeConv=convs[0].id; history=convs[0].messages||[]; convs[0].messages=history;
  function saveConvs(){try{localStorage.setItem('rt5-code-conversations',JSON.stringify(convs.slice(0,50)));}catch(e){}}
  function saveProjects(){try{localStorage.setItem('rt5-code-projects',JSON.stringify(projects));}catch(e){}}
  function esc(x){return String(x==null?'':x).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}

  function textOf(n) { return ((n && n.textContent) || '').trim(); }
  function isAuthOrLock() {
    if (document.querySelector('.auth-screen, #rt5-welcome')) return true;
    var heads = document.querySelectorAll('h1,h2,h3');
    for (var i = 0; i < heads.length; i++) {
      if (/^(Ustaw PIN|Powtórz PIN|Wpisz PIN)/.test(textOf(heads[i]))) return true;
    }
    return false;
  }
  function session() {
    var keys = ['sb-zxmnhbkqhupoaaocwzhw-auth-token', 'rtcode-cloud-auth'];
    for (var i = 0; i < keys.length; i++) {
      try {
        var x = JSON.parse(localStorage.getItem(keys[i]) || 'null');
        x = x && x.access_token ? x : x && (x.currentSession || x.session);
        if (x && x.access_token) return x;
      } catch (e) {}
    }
    return null;
  }
  function saveHistory() {
    try { localStorage.setItem('rise-notepad-chat', JSON.stringify(history.slice(-100))); } catch (e) {}
    var c=convs.filter(function(x){return x.id===activeConv;})[0];
    if(c){c.messages=history;c.updated=Date.now();var u=history.filter(function(m){return m.role==='user';})[0];if(u)c.title=String(u.content||'Rozmowa').slice(0,48);}
    convs.sort(function(a,b){return b.updated-a.updated;}); saveConvs();
  }

  /* ---------- widok code ---------- */
  function buildView() {
    if (view) return view;
    view = document.createElement('section');
    view.id = 'rt5-code-view';
    view.setAttribute('aria-label', 'code — RTcode w RT');
    view.innerHTML =
      '<div class="rt5c-top">' +
        '<button type="button" class="rt5c-iconbtn" id="rt5c-burger" aria-label="Menu">☰</button>' +
        '<div class="rt5c-seg" role="group" aria-label="Tryb">' +
          '<button type="button" data-mode2="chat">Rozmowa</button>' +
          '<button type="button" data-mode2="agent">Agent</button>' +
        '</div>' +
        '<button type="button" class="rt5c-iconbtn" id="rt5c-newtop" aria-label="Nowa rozmowa">＋</button>' +
      '</div>' +
      '<div class="rt5c-hero" id="rt5c-hero">' +
        '<div class="rt5c-logo" aria-hidden="true">RT</div>' +
        '<h1>W czym mogę Ci pomóc?</h1>' +
        '<p>RTcode • Twoja przestrzeń do tworzenia</p>' +
      '</div>' +
      '<div class="rt5c-panel" id="rt5c-panel" hidden></div>' +
      '<div class="rt5c-msgs" id="rt5c-msgs"></div>' +
      '<div class="rt5c-cards" id="rt5c-cards">' +
        '<button type="button" data-card="project"><span>＋</span>Nowy projekt</button>' +
        '<button type="button" data-card="explain"><span>&lt;/&gt;</span>Wyjaśnij kod</button>' +
        '<button type="button" data-tool="pdf"><span>▤</span>Plik PDF</button>' +
        '<button type="button" data-tool="game"><span>✦</span>Kreator gier</button>' +
      '</div>' +
      '<div class="rt5c-star" id="rt5c-star" hidden>✦</div>' +
      '<div class="rt5c-atts" id="rt5c-atts"></div>' +
      '<form class="rt5c-form" id="rt5c-form">' +
        '<label class="rt5c-attach" title="Załącznik">＋<input type="file" id="rt5c-file" accept="image/*,.pdf,.txt,.md,.js,.html,.css,.json" multiple hidden></label>' +
        '<textarea id="rt5c-input" rows="1" placeholder="Napisz wiadomość…" aria-label="Wiadomość"></textarea>' +
        '<button type="button" class="rt5c-mic" id="rt5c-mic" aria-label="Asystent głosowy">🎙</button>' +
        '<button type="submit" class="rt5c-send" aria-label="Wyślij">→</button>' +
      '</form>' +
      '<div class="rt5c-drawer-wrap" id="rt5c-drawer-wrap" hidden>' +
        '<div class="rt5c-scrim" id="rt5c-scrim"></div>' +
        '<aside class="rt5c-drawer" aria-label="Menu RTcode">' +
          '<div class="rt5c-drawer-head"><span class="rt5c-logo sm">RT</span><b>RTcode</b>' +
          '<button type="button" class="rt5c-iconbtn" id="rt5c-bell" aria-label="Powiadomienia">🔔</button></div>' +
          '<nav class="rt5c-menu">' +
            '<button type="button" data-nav="rtid"><span>☁</span>RT ID</button>' +
            '<button type="button" data-nav="workspace"><span>💻</span>Połącz komputer</button>' +
            '<button type="button" data-nav="projects"><span>📁</span>Projekty</button>' +
            '<button type="button" data-nav="projects"><span>▤</span>Pliki</button>' +
            '<button type="button" data-nav="settings"><span>☆</span>Modele i klucze</button>' +
            '<button type="button" data-nav="more"><span>•••</span>Więcej</button>' +
            '<button type="button" data-nav="media"><span>✦</span>Media Studio</button>' +
          '</nav>' +
          '<div class="rt5c-recent-head"><span>OSTATNIE</span><button type="button" id="rt5c-recent-new" aria-label="Nowa rozmowa">＋</button></div>' +
          '<div class="rt5c-recent" id="rt5c-recent"></div>' +
          '<div class="rt5c-drawer-foot">' +
            '<span class="rt5c-avatar" id="rt5c-avatar">RT</span>' +
            '<button type="button" class="rt5c-iconbtn" data-nav="settings" aria-label="Ustawienia">⚙</button>' +
            '<button type="button" class="rt5c-iconbtn" data-nav="history" aria-label="Szukaj rozmów">🔍</button>' +
            '<button type="button" class="rt5c-newconv" id="rt5c-newconv">＋ Rozmowa</button>' +
          '</div>' +
        '</aside>' +
      '</div>';
    document.body.appendChild(view);
    view.querySelector('#rt5c-burger').addEventListener('click', openDrawer);
    view.querySelector('#rt5c-scrim').addEventListener('click', closeDrawer);
    view.querySelector('#rt5c-newtop').addEventListener('click', function(){nav('new');});
    view.querySelector('#rt5c-recent-new').addEventListener('click', function(){closeDrawer();nav('new');});
    view.querySelector('#rt5c-newconv').addEventListener('click', function(){closeDrawer();nav('new');});
    view.querySelector('#rt5c-bell').addEventListener('click', function(){closeDrawer();panel('<div class="rt5c-panel-head"><b>Powiadomienia</b><button type="button" data-x>×</button></div><p class="rt5c-note">Brak nowych powiadomień RTcode.</p>').querySelector('[data-x]').onclick=closePanel;});
    view.querySelector('#rt5c-mic').addEventListener('click', function(){tool('voice');});
    view.querySelectorAll('[data-card]').forEach(function(b){b.addEventListener('click',function(){
      if(b.dataset.card==='project'){nav('projects');}
      else{var i=view.querySelector('#rt5c-input');i.value='Wyjaśnij ten kod krok po kroku:\n\n';i.focus();}
    });});
    view.querySelectorAll('[data-tool]').forEach(function (b) {
      b.addEventListener('click', function () { tool(b.dataset.tool); });
    });
    view.querySelectorAll('[data-nav]').forEach(function(b){b.addEventListener('click',function(){closeDrawer();nav(b.dataset.nav);});});
    view.querySelectorAll('[data-mode2]').forEach(function(b){b.addEventListener('click',function(){chatMode=b.dataset.mode2;try{localStorage.setItem('rt5-code-mode',chatMode);}catch(e){}syncToggles();});});
    view.querySelector('#rt5c-file').addEventListener('change',function(ev){readFiles(ev.target.files);ev.target.value='';});
    syncToggles();
    view.querySelector('#rt5c-form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var input = view.querySelector('#rt5c-input');
      var text = input.value.trim();
      if (!text || busy) return;
      input.value = '';
      send(text);
    });
    renderAll();
    return view;
  }
  function openDrawer(){renderRecent();view.querySelector('#rt5c-drawer-wrap').hidden=false;document.body.classList.add('rt5c-drawer-open');}
  function closeDrawer(){var w=view&&view.querySelector('#rt5c-drawer-wrap');if(w)w.hidden=true;document.body.classList.remove('rt5c-drawer-open');}
  function renderRecent(){
    var box=view.querySelector('#rt5c-recent'); if(!box)return;
    box.innerHTML=convs.slice(0,12).map(function(c){
      return '<button type="button" class="rt5c-recent-item" data-open="'+c.id+'">'+esc(c.title||'Rozmowa')+'</button>';
    }).join('')||'<p class="rt5c-note">Brak rozmów.</p>';
    box.querySelectorAll('[data-open]').forEach(function(b){b.onclick=function(){
      var c=convs.filter(function(x){return x.id===b.dataset.open;})[0];
      if(c){activeConv=c.id;history=c.messages;closeDrawer();closePanel();renderAll();}
    };});
    var s=session(),av=view.querySelector('#rt5c-avatar');
    if(av)av.textContent=s&&s.user&&s.user.email?s.user.email.slice(0,2).toUpperCase():'RT';
  }
  function morePanel(){
    var p=panel('<div class="rt5c-panel-head"><b>Więcej</b><button type="button" data-x>×</button></div>'+
      '<div class="rt5c-tools">'+
      '<button type="button" data-src="mey">Mey</button><button type="button" data-src="api">Własne API</button>'+
      '<button type="button" data-tool="ideas">Pomysły</button><button type="button" data-tool="creator">Creator Agent</button>'+
      '<button type="button" data-tool="game">Kreator gier</button><button type="button" data-tool="pdf">Plik PDF</button>'+
      '<button type="button" data-tool="voice">🎙 Głos</button><button type="button" data-tool="clear">Wyczyść</button></div>'+
      '<p class="rt5c-note">Źródło modelu: Mey albo własne API z Modele i klucze.</p>');
    p.querySelector('[data-x]').onclick=closePanel;
    p.querySelectorAll('[data-tool]').forEach(function(b){b.onclick=function(){closePanel();tool(b.dataset.tool);};});
    p.querySelectorAll('[data-src]').forEach(function(b){b.onclick=function(){source=b.dataset.src;try{localStorage.setItem('rt5-code-source',source);}catch(e){}syncToggles();morePanel();};});
    syncToggles();
  }
  function mediaPanel(){
    var p=panel('<div class="rt5c-panel-head"><b>✦ Media Studio</b><button type="button" data-x>×</button></div>'+
      '<p class="rt5c-note">W tej wersji RT nie ma generowania obrazów ani wideo w bundlu aplikacji, więc Media Studio nie udaje działającej funkcji.</p>'+
      '<p class="rt5c-note">Możesz za to poprosić agenta o interfejs HTML, grę albo plik PDF — karty na ekranie startowym code.</p>');
    p.querySelector('[data-x]').onclick=closePanel;
  }
  function tool(name) {
    var input = view.querySelector('#rt5c-input');
    if (name === 'clear') { history = []; var cc=convs.filter(function(x){return x.id===activeConv;})[0]; if(cc)cc.messages=history; saveHistory(); renderAll(); return; }
    if (name === 'voice') { if(window.RTVoiceAssistant&&window.RTVoiceAssistant.open)window.RTVoiceAssistant.open(); else alert('Asystent głosowy niedostępny na tym urządzeniu.'); return; }
    var prompts = {
      ideas: 'Wymyśl 3 pomysły na post i napisz je konkretnie.',
      creator: 'Pomóż mi jako Creator Agent: zaproponuj tytuł i opis mojego następnego posta. Zapytaj, o czym jest materiał, jeśli nie wiesz.',
      game: 'Zrób małą grę HTML5 na telefon w jednym pliku HTML. Najpierw zapytaj, jaka gra, jeśli nie podałem tematu.',
      pdf: 'Utwórz plik PDF. Napisz gotową treść dokumentu (tytuł i treść), a aplikacja zrobi z niej PDF do pobrania. Temat: '
    };
    input.value = prompts[name] || '';
    input.focus();
  }

  function syncToggles(){if(!view)return;view.querySelectorAll('[data-mode2]').forEach(function(b){b.classList.toggle('active',b.dataset.mode2===chatMode);});view.querySelectorAll('[data-src]').forEach(function(b){b.classList.toggle('active',b.dataset.src===source);});}
  function readFiles(files){Array.prototype.forEach.call(files||[],function(f){if(f.size>8*1024*1024){alert('Plik za duży (maks. 8 MB): '+f.name);return;}var r=new FileReader();r.onload=function(){var kind=f.type.indexOf('image/')===0?'image':(f.type==='application/pdf'?'pdf':'document');attachments.push({name:f.name,type:f.type||'text/plain',kind:kind,data:String(r.result)});renderAtts();};r.readAsDataURL(f);});}
  function renderAtts(){var box=view&&view.querySelector('#rt5c-atts');if(!box)return;box.innerHTML='';attachments.forEach(function(a,i){var d=document.createElement('span');d.className='rt5c-att';d.textContent='📎 '+a.name+' ×';d.title='Usuń';d.addEventListener('click',function(){attachments.splice(i,1);renderAtts();});box.appendChild(d);});}
  function panel(html){var p=view.querySelector('#rt5c-panel');p.innerHTML=html;p.hidden=false;return p;}
  function closePanel(){var p=view.querySelector('#rt5c-panel');p.hidden=true;p.innerHTML='';}
  function nav(name){
    if(name==='new'){var c={id:'c'+Date.now(),title:'Nowa rozmowa',updated:Date.now(),messages:[]};convs.unshift(c);activeConv=c.id;history=c.messages;saveConvs();closePanel();renderAll();return;}
    if(name==='history')return historyPanel('');
    if(name==='projects')return projectsPanel();
    if(name==='workspace')return workspacePanel();
    if(name==='settings'||name==='rtid')return settingsPanel();
    if(name==='more')return morePanel();
    if(name==='media')return mediaPanel();
  }
  function historyPanel(q){
    var list=convs.filter(function(c){return !q||(c.title+' '+c.messages.map(function(m){return m.content||'';}).join(' ')).toLowerCase().indexOf(q.toLowerCase())>=0;});
    var p=panel('<div class="rt5c-panel-head"><b>Rozmowy</b><button type="button" data-x>×</button></div>'+
      '<input class="rt5c-search" placeholder="Szukaj rozmów…" value="'+esc(q)+'">'+
      (list.length?list.map(function(c){return '<div class="rt5c-row"><button type="button" class="rt5c-row-main" data-open="'+c.id+'"><b>'+esc(c.title)+'</b><small>'+new Date(c.updated).toLocaleString()+' · '+c.messages.length+' wiad.</small></button><button type="button" data-del="'+c.id+'" aria-label="Usuń">🗑</button></div>';}).join(''):'<p class="rt5c-note">Brak rozmów.</p>'));
    p.querySelector('[data-x]').onclick=closePanel;
    var inp=p.querySelector('.rt5c-search');inp.addEventListener('input',function(){historyPanel(inp.value);var n=view.querySelector('.rt5c-search');n.focus();n.setSelectionRange(n.value.length,n.value.length);});
    p.querySelectorAll('[data-open]').forEach(function(b){b.onclick=function(){var c=convs.filter(function(x){return x.id===b.dataset.open;})[0];if(c){activeConv=c.id;history=c.messages;closePanel();renderAll();}};});
    p.querySelectorAll('[data-del]').forEach(function(b){b.onclick=function(){convs=convs.filter(function(x){return x.id!==b.dataset.del;});if(!convs.length)convs=[{id:'c'+Date.now(),title:'Nowa rozmowa',updated:Date.now(),messages:[]}];activeConv=convs[0].id;history=convs[0].messages;saveConvs();historyPanel(q);renderAll();};});
  }
  function projectsPanel(){
    var arts=[];convs.forEach(function(c){c.messages.forEach(function(m){if(m.kind)arts.push(m);});});
    var p=panel('<div class="rt5c-panel-head"><b>Projekty i pliki</b><button type="button" data-x>×</button></div>'+
      '<div class="rt5c-row"><input class="rt5c-search" id="rt5c-proj-name" placeholder="Nazwa projektu"><button type="button" id="rt5c-proj-add">Dodaj</button></div>'+
      (projects.length?projects.map(function(pr,pi){return '<div class="rt5c-proj"><b>📁 '+esc(pr.name)+'</b>'+pr.files.map(function(f,fi){return '<div class="rt5c-row"><button type="button" class="rt5c-row-main" data-file="'+pi+':'+fi+'">'+esc(f.name)+'</button><button type="button" data-fdel="'+pi+':'+fi+'">🗑</button></div>';}).join('')+'<div class="rt5c-row"><input class="rt5c-search" placeholder="nowy-plik.txt" id="rt5c-fn-'+pi+'"><button type="button" data-fadd="'+pi+'">＋ plik</button></div></div>';}).join(''):'<p class="rt5c-note">Brak projektów lokalnych.</p>')+
      '<b>Artefakty z rozmów</b>'+(arts.length?arts.map(function(m,i){return '<div class="rt5c-row"><span>'+(m.kind==='html'?'🌐':'💻')+' artefakt .'+m.kind+'</span><button type="button" data-art="'+i+'">Pobierz</button></div>';}).join(''):'<p class="rt5c-note">Brak artefaktów kodu/HTML.</p>'));
    p.querySelector('[data-x]').onclick=closePanel;
    p.querySelector('#rt5c-proj-add').onclick=function(){var n=p.querySelector('#rt5c-proj-name').value.trim();if(!n)return;projects.push({name:n,files:[]});saveProjects();projectsPanel();};
    p.querySelectorAll('[data-fadd]').forEach(function(b){b.onclick=function(){var pi=+b.dataset.fadd;var n=p.querySelector('#rt5c-fn-'+pi).value.trim()||'plik.txt';projects[pi].files.push({name:n,content:''});saveProjects();projectsPanel();};});
    p.querySelectorAll('[data-fdel]').forEach(function(b){b.onclick=function(){var a=b.dataset.fdel.split(':');projects[+a[0]].files.splice(+a[1],1);saveProjects();projectsPanel();};});
    p.querySelectorAll('[data-art]').forEach(function(b){b.onclick=function(){var m=arts[+b.dataset.art];download(m.kind,m.code||'');};});
    p.querySelectorAll('[data-file]').forEach(function(b){b.onclick=function(){var a=b.dataset.file.split(':');filePanel(+a[0],+a[1]);};});
  }
  function filePanel(pi,fi){
    var f=projects[pi].files[fi];
    var p=panel('<div class="rt5c-panel-head"><b>'+esc(projects[pi].name)+' / '+esc(f.name)+'</b><button type="button" data-x>×</button></div>'+
      '<textarea class="rt5c-editor" id="rt5c-editor">'+esc(f.content)+'</textarea>'+
      '<div class="rt5c-row"><button type="button" id="rt5c-fsave">Zapisz ręcznie</button><button type="button" id="rt5c-fdl">Pobierz</button><button type="button" id="rt5c-fask">Zapytaj AI o plik</button></div><p class="rt5c-note" id="rt5c-fnote"></p>');
    p.querySelector('[data-x]').onclick=projectsPanel;
    p.querySelector('#rt5c-fsave').onclick=function(){f.content=p.querySelector('#rt5c-editor').value;saveProjects();p.querySelector('#rt5c-fnote').textContent='✓ Zapisano.';};
    p.querySelector('#rt5c-fdl').onclick=function(){downloadText(f.name,p.querySelector('#rt5c-editor').value);};
    p.querySelector('#rt5c-fask').onclick=function(){closePanel();var inp=view.querySelector('#rt5c-input');inp.value='Przeanalizuj plik '+f.name+' i zaproponuj poprawki:\n\n'+p.querySelector('#rt5c-editor').value.slice(0,6000);inp.focus();};
  }
  function downloadText(name,text){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/plain'}));a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(a.href);},4000);}
  function workspacePanel(){
    var p=panel('<div class="rt5c-panel-head"><b>RTcode Workspace</b><button type="button" data-x>×</button></div>'+
      '<p class="rt5c-note">Status: <b>niepołączono</b>. W tej wersji RT nie ma mechanizmu parowania z komputerem — Workspace to osobny program na komputer, a agent terminalowy i RTcode CLI działają poza telefonem.</p>'+
      '<p class="rt5c-note">Jak działa: na komputerze uruchamiasz program Workspace i wybierasz folder; telefon przegląda pliki, odczytuje je i ręcznie zapisuje istniejące pliki tekstowe. RTcode CLI: rozmowa z AI w terminalu i pobranie konfiguracji dostawcy po zalogowaniu do RT ID.</p>'+
      '<p class="rt5c-note">Ograniczenia: Workspace nie uruchamia poleceń powłoki, a AI nie edytuje automatycznie plików przez tego agenta. Samo parowanie CLI nie oznacza zdalnego sterowania komputerem.</p>'+
      '<p class="rt5c-note">Pliki lokalne na telefonie masz w zakładce Projekty.</p>');
    p.querySelector('[data-x]').onclick=closePanel;
  }
  function settingsPanel(){
    var s=session();
    var provs=(window.RT_PROVIDERS||[]).map(function(x){return '<option value="'+x.id+'">'+esc(x.name)+'</option>';}).join('');
    var p=panel('<div class="rt5c-panel-head"><b>Ustawienia code</b><button type="button" data-x>×</button></div>'+
      '<p class="rt5c-note">Konto RT ID: '+(s&&s.user?('zalogowano ('+esc(s.user.email||s.user.id)+')'):'niezalogowano — zaloguj się w RT')+'</p>'+
      '<label class="rt5c-lab">Dostawca AI<select id="rt5c-prov">'+provs+'</select></label>'+
      '<label class="rt5c-lab">Model<input id="rt5c-model" list="rt5c-models-list" autocomplete="off"><datalist id="rt5c-models-list"></datalist></label>'+
      '<label class="rt5c-lab">Klucz API<input id="rt5c-key" type="password" autocomplete="off" placeholder="Puste = zachowaj zapisany"></label>'+
      '<label class="rt5c-lab">Adres (Ollama / własny)<input id="rt5c-url" type="url" autocomplete="off"></label>'+
      '<p class="rt5c-note">Konfiguracja synchronizuje się przez RT ID. Klucz jest szyfrowany po stronie serwera, ale serwer technicznie może go odszyfrować. Korzystanie z API może być płatne.</p>'+
      '<div class="rt5c-row"><button type="button" id="rt5c-save">Zapisz i synchronizuj</button><button type="button" id="rt5c-refresh">Odśwież z RT ID</button></div>'+
      '<label class="rt5c-lab">Język interfejsu code<select id="rt5c-lang"><option value="pl">Polski</option><option value="en">English</option></select></label>'+
      '<label class="rt5c-lab">Wygląd<select id="rt5c-theme"><option value="dark">Ciemny</option><option value="light">Jasny</option></select></label>'+
      '<div class="rt5c-row"><button type="button" id="rt5c-update">Sprawdź aktualizacje</button><span class="rt5c-note">RT 6.1</span></div>'+
      '<p class="rt5c-note" id="rt5c-snote" role="status"></p>');
    p.querySelector('[data-x]').onclick=closePanel;
    var note=function(t){p.querySelector('#rt5c-snote').textContent=t;};
    var prov=p.querySelector('#rt5c-prov'),modelInp=p.querySelector('#rt5c-model');
    function fillModels(){var d=(window.RT_PROV||{})[prov.value];p.querySelector('#rt5c-models-list').innerHTML=((d&&d.models)||[]).map(function(m){return '<option value="'+esc(m)+'">';}).join('');if(d&&!modelInp.value)modelInp.value=d.defaultModel||'';}
    prov.addEventListener('change',function(){modelInp.value='';fillModels();});
    function load(){if(!window.RTSharedAI){note('Synchronizacja RT ID niedostępna.');fillModels();return;}note('Pobieram ustawienia z RT ID…');window.RTSharedAI.pull().then(function(pr){if(pr&&pr.active){prov.value=pr.active;var cfg=(pr.cfg||{})[pr.active]||{};modelInp.value=cfg.model||'';p.querySelector('#rt5c-url').value=cfg.url||'';note('Aktywny dostawca: '+pr.active+'.');}else note('Brak zapisanej konfiguracji dostawcy.');fillModels();}).catch(function(e){note(e.message);fillModels();});}
    load();
    p.querySelector('#rt5c-refresh').onclick=load;
    p.querySelector('#rt5c-save').onclick=function(){if(!window.RTSharedAI){note('Synchronizacja RT ID niedostępna.');return;}note('Zapisuję…');window.RTSharedAI.save(prov.value,p.querySelector('#rt5c-key').value,modelInp.value,p.querySelector('#rt5c-url').value).then(function(){note('✓ Zapisano i zsynchronizowano przez RT ID.');p.querySelector('#rt5c-key').value='';}).catch(function(e){note('⚠️ '+e.message);});};
    var langSel=p.querySelector('#rt5c-lang');langSel.value=lang;langSel.onchange=function(){lang=langSel.value;try{localStorage.setItem('rt5-code-lang',lang);}catch(e){}view.querySelector('#rt5c-input').placeholder=lang==='en'?'Write a message…':'Napisz wiadomość…';note(lang==='en'?'Language saved.':'Zapisano język.');};
    var themeSel=p.querySelector('#rt5c-theme');try{themeSel.value=localStorage.getItem('rt5-theme')==='light'?'light':'dark';}catch(e){}
    themeSel.onchange=function(){try{localStorage.setItem('rt5-theme',themeSel.value);}catch(e){}document.documentElement.setAttribute('data-rt5-theme',themeSel.value);note('Wygląd zmieniony od razu.');};
    p.querySelector('#rt5c-update').onclick=function(){note('Sprawdzam aktualizacje…');fetch(SB+'/rest/v1/app_versions?select=version,download_url&platform=eq.android&order=created_at.desc&limit=1',{headers:{apikey:KEY}}).then(function(r){return r.json();}).then(function(rows){var v=rows&&rows[0]&&rows[0].version;note(v&&v!=='6.1'?('Dostępna aktualizacja RT '+v+' — pobierzesz ją w aplikacji RT.'):('Masz najnowszą wersję RT 6.1.'));}).catch(function(){note('Nie udało się sprawdzić aktualizacji.');});};
  }
  function bubble(msg) {
    var d = document.createElement('div');
    d.className = 'rt5c-msg ' + (msg.role === 'user' ? 'me' : 'agent') + (msg.kind ? ' artifact' : '');
    if (msg.kind === 'code' || msg.kind === 'html') {
      var pre = document.createElement('pre');
      pre.textContent = msg.code || '';
      d.appendChild(pre);
      if (msg.out) {
        var out = document.createElement('p');
        out.className = 'rt5c-out';
        out.textContent = msg.out;
        d.appendChild(out);
      }
      var dl = document.createElement('button');
      dl.type = 'button'; dl.className = 'rt5c-dl';
      dl.textContent = '⬇ Pobierz plik .' + msg.kind;
      dl.addEventListener('click', function () { download(msg.kind, msg.code || ''); });
      d.appendChild(dl);
      return d;
    }
    var p = document.createElement('p');
    p.textContent = msg.content || '';
    d.appendChild(p);
    if (msg.role !== 'user' && (msg.content || '').length >= 80 && window.RT5AgentPDF) {
      var btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'rt5c-dl'; btn.textContent = '⬇ Pobierz PDF';
      btn.addEventListener('click', function () {
        var first = (msg.content || '').split('\n').map(function (s) { return s.replace(/\*\*/g, '').trim(); }).filter(Boolean)[0] || 'Dokument RT';
        window.RT5AgentPDF.downloadPDF(first.slice(0, 60), msg.content);
        btn.textContent = '✓ PDF utworzony';
      });
      d.appendChild(btn);
    }
    return d;
  }
  function renderAll() {
    var box = view && view.querySelector('#rt5c-msgs');
    if (!box) return;
    box.innerHTML = '';
    var hero=view.querySelector('#rt5c-hero'),cards=view.querySelector('#rt5c-cards');
    if(hero)hero.style.display=history.length?'none':'';
    if(cards)cards.style.display=history.length?'none':'';
    history.forEach(function (m) { box.appendChild(bubble(m)); });
    box.scrollTop = box.scrollHeight;
  }
  function download(ext, text) {
    var blob = new Blob([text], { type: ext === 'html' ? 'text/html' : 'text/javascript' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'mey-' + (ext === 'html' ? 'ui' : 'kod') + '-' + Date.now() + '.' + ext;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }

  /* ---------- agent: mey-chat + narzędzia jak w notatniku ---------- */
  function meyChat(messages, onDelta) {
    var s = session();
    if (!s) return Promise.reject(new Error('Brak sesji — zaloguj się ponownie.'));
    return fetch(SB + '/functions/v1/mey-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + s.access_token },
      body: JSON.stringify({ model: model, messages: messages })
    }).then(function (r) {
      if (!r.ok) {
        return r.json().catch(function () { return {}; }).then(function (e) {
          throw new Error(e.message || e.error || ('HTTP ' + r.status));
        });
      }
      var reader = r.body.getReader(), dec = new TextDecoder(), buf = '', full = '';
      function step() {
        return reader.read().then(function (res) {
          if (res.done) return full;
          buf += dec.decode(res.value, { stream: true });
          var parts = buf.split('\n\n'); buf = parts.pop();
          parts.forEach(function (part) {
            var t = part.trim();
            if (t.indexOf('data:') !== 0) return;
            var data = t.slice(5).trim();
            if (data === '[DONE]') return;
            try {
              var e = JSON.parse(data);
              if (e.error) throw new Error(String(e.error));
              if (e.delta) { full += e.delta; if (onDelta) onDelta(full); }
            } catch (err) { if (!(err instanceof SyntaxError)) throw err; }
          });
          return step();
        });
      }
      return step();
    });
  }
  function runJS(code) {
    return new Promise(function (resolve) {
      var src = 'const logs=[];const fmt=a=>{try{return typeof a==="string"?a:a instanceof Error?a.message:JSON.stringify(a)}catch(e){return String(a)}};' +
        'const fakeConsole={log:(...a)=>logs.push(a.map(fmt).join(" ")),info:(...a)=>logs.push(a.map(fmt).join(" ")),' +
        'warn:(...a)=>logs.push("[!] "+a.map(fmt).join(" ")),error:(...a)=>logs.push("[x] "+a.map(fmt).join(" "))};' +
        'try{const fn=new Function("console",\'"use strict";\\n\'+' + JSON.stringify(code) + ');const ret=fn(fakeConsole);' +
        'if(ret!==undefined)logs.push("⇒ "+fmt(ret));self.postMessage({done:true,out:logs.join("\\n")||"(kod wykonał się bez wyjścia)"});}' +
        'catch(e){self.postMessage({done:true,out:"Błąd: "+(e&&e.message?e.message:String(e))});}';
      var done = false, worker;
      function finish(out) { if (!done) { done = true; try { worker.terminate(); } catch (e) {} resolve(out); } }
      try { worker = new Worker(URL.createObjectURL(new Blob([src], { type: 'application/javascript' }))); }
      catch (e) { resolve('Błąd: sandbox niedostępny na tym urządzeniu.'); return; }
      worker.onmessage = function (e) { if (e.data && e.data.done) finish(e.data.out); };
      worker.onerror = function (e) { finish('Błąd: ' + (e.message || 'nieznany błąd JS')); };
      setTimeout(function () { finish('Błąd: przekroczono limit czasu (3 s).'); }, 3000);
    });
  }
  function searchTool(q) {
    var s = session();
    return fetch(SB + '/functions/v1/mey-tool', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + (s && s.access_token) },
      body: JSON.stringify({ action: 'search', q: q })
    }).then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (i) { if (!i.ok) throw new Error(i.error || 'search'); return i.results; });
  }
  function rememberTool(fact) {
    var s = session();
    if (!s || !s.user) return Promise.resolve(false);
    return fetch(SB + '/rest/v1/agent_memory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + s.access_token, Prefer: 'return=minimal' },
      body: JSON.stringify({ user_id: s.user.id, content: String(fact).trim().slice(0, 500) })
    }).then(function (r) { return r.ok; }).catch(function () { return false; });
  }
  function agentLoop(messages, onDelta, depth) {
    return meyChat(messages, onDelta).then(function (text) {
      if (!text.trim() && depth === 0) return meyChat(messages, onDelta);
      return text;
    }).then(function (text) {
      if (depth >= 4) return text;
      var m;
      if ((m = text.match(/\[\[TOOL:remember\|([^\]]+)\]\]/))) {
        return rememberTool(m[1]).then(function (ok) {
          return agentLoop(messages.concat([
            { role: 'assistant', content: text },
            { role: 'user', content: ok ? '[[MEM_OK]] Zapisano. Potwierdź krótko.' : '[[MEM_ERR]] Nie udało się zapisać. Powiedz o tym.' }
          ]), onDelta, depth + 1);
        });
      }
      if ((m = text.match(/\[\[TOOL:html\|([\s\S]+?)\]\]/))) {
        history.push({ id: 'ai-' + Date.now() + '-html', role: 'assistant', kind: 'html', code: m[1].trim() });
        saveHistory(); renderAll();
        return agentLoop(messages.concat([
          { role: 'assistant', content: text },
          { role: 'user', content: '[[HTML_RENDERED]] Interfejs jest u użytkownika. Potwierdź krótko, co powstało.' }
        ]), onDelta, depth + 1);
      }
      if ((m = text.match(/\[\[TOOL:js\|([\s\S]+?)\]\]/))) {
        var code = m[1].trim();
        return runJS(code).then(function (out) {
          history.push({ id: 'ai-' + Date.now() + '-code', role: 'assistant', kind: 'code', code: code, out: out });
          saveHistory(); renderAll();
          return agentLoop(messages.concat([
            { role: 'assistant', content: text },
            { role: 'user', content: '[[JS_RESULT]]\n' + String(out).slice(0, 3000) }
          ]), onDelta, depth + 1);
        });
      }
      if ((m = text.match(/\[\[TOOL:search\|([^\]]+)\]\]/))) {
        return searchTool(m[1].trim()).catch(function (e) {
          return 'Wyszukiwanie nie powiodło się (' + e.message + '). Odpowiedz z własnej wiedzy, zaznaczając to.';
        }).then(function (results) {
          return agentLoop(messages.concat([
            { role: 'assistant', content: text },
            { role: 'user', content: '[[RESULT]]\n' + results }
          ]), onDelta, depth + 1);
        });
      }
      return text;
    });
  }
  function send(text) {
    busy = true;
    var star=view.querySelector('#rt5c-star'); if(star)star.hidden=false;
    var atts=attachments.slice(); attachments=[]; renderAtts();
    history.push({ id: 'ai-' + Date.now() + '-u', role: 'user', content: text+(atts.length?'\n📎 '+atts.map(function(a){return a.name;}).join(', '):''), attachments:atts });
    var placeholder = { id: 'ai-' + Date.now() + '-s', role: 'assistant', content: '✦ Pracuję…' };
    history.push(placeholder);
    renderAll();
    var messages = history.filter(function (m) { return m !== placeholder; }).slice(-20).map(function (m) {
      if (m.kind === 'code') return { role: 'assistant', content: '[Wykonany wcześniej kod JS]\n' + m.code + '\n[Wynik]\n' + (m.out || '') };
      if (m.kind === 'html') return { role: 'assistant', content: '[Wygenerowany wcześniej interfejs HTML]\n' + String(m.code).slice(0, 4000) };
      return { role: m.role, content: m.content, attachments: m.attachments||[] };
    });
    var run;
    if(source==='api'){
      run=(window.RTSharedAI?window.RTSharedAI.pull():Promise.reject(new Error('Synchronizacja RT ID niedostępna.'))).then(function(pr){
        var id=pr&&pr.active,cfg=pr&&pr.cfg&&pr.cfg[id];
        if(!id||!cfg)throw new Error('Ustaw dostawcę API w Ustawieniach code.');
        if(!window.rtCall)throw new Error('Warstwa dostawców niedostępna.');
        var sys={role:'system',content:chatMode==='agent'?'Jesteś agentem RTcode. Wykonuj zadania do końca: wyjaśniaj kod, twórz projekty, poprawiaj błędy. Gdy proszą o dokument, pisz gotową treść.':'Jesteś asystentem RTcode. Odpowiadaj na pytania i wyjaśniaj kod.'};
        return window.rtCall(id,cfg,[sys].concat(messages));
      });
    }else if(chatMode==='chat'){
      run=meyChat(messages,function(full){placeholder.content=full;var box=view.querySelector('#rt5c-msgs');var nodes=box.querySelectorAll('.rt5c-msg.agent p');if(nodes.length)nodes[nodes.length-1].textContent=full;box.scrollTop=box.scrollHeight;});
    }else{
      run=agentLoop(messages, function (full) {
      placeholder.content = full;
      var box = view.querySelector('#rt5c-msgs');
      var nodes = box.querySelectorAll('.rt5c-msg.agent p');
      if (nodes.length) nodes[nodes.length - 1].textContent = full;
      box.scrollTop = box.scrollHeight;
    }, 0);
    }
    run.then(function (finalText) {
      placeholder.content = finalText || '⚠️ Brak odpowiedzi.';
    }).catch(function (e) {
      placeholder.content = '⚠️ ' + (e.message || 'Błąd połączenia z Mey AI.');
    }).then(function () {
      busy = false;
      var star2=view.querySelector('#rt5c-star'); if(star2)star2.hidden=true;
      saveHistory();
      renderAll();
    });
  }

  /* ---------- przełącznik ---------- */
  function build() {
    if (el) return;
    el = document.createElement('div');
    el.id = 'rt5-mode-switch';
    el.setAttribute('role', 'tablist');
    el.setAttribute('aria-label', 'RT albo code');
    el.innerHTML = '<span class="rt5-mode-indicator"></span>' +
      '<button type="button" class="rt5-mode-btn" data-mode="rt" role="tab">RT</button>' +
      '<button type="button" class="rt5-mode-btn" data-mode="code" role="tab">code</button>';
    document.body.appendChild(el);
    btnRT = el.querySelector('[data-mode="rt"]');
    btnCode = el.querySelector('[data-mode="code"]');
    btnRT.addEventListener('click', function () { setMode('rt'); });
    btnCode.addEventListener('click', function () { setMode('code'); });
    applyMode();
  }
  function setMode(next) {
    mode = next;
    applyMode();
  }
  function applyMode() {
    if (!el) return;
    var code = mode === 'code';
    el.classList.toggle('code', code);
    btnRT.classList.toggle('active', !code);
    btnCode.classList.toggle('active', code);
    btnRT.setAttribute('aria-selected', String(!code));
    btnCode.setAttribute('aria-selected', String(code));
    document.body.classList.toggle('rt5-code-mode', code);
    if (code) {
      buildView();
      view.classList.add('open');
      renderAll();
    } else if (view) {
      view.classList.remove('open');
    }
  }
  function sync() {
    build();
    /* tylko chowamy przełącznik na logowaniu/PIN/welcome — trybu NIE ruszamy */
    el.style.display = isAuthOrLock() ? 'none' : '';
    if (view && mode !== 'code') view.classList.remove('open');
    /* obrona: sweep szkła nie ma prawa malować widoku code jasnymi pigułkami */
    if (view) view.querySelectorAll('.rt5-glass-btn,.rt5-glass-primary,.rt5-glass-card,.rt5-glass-overlay,.rt5-glass-input,.rt5-agent-screen,.rt5-agent-bubble,.rt5-agent-head,.rt5-agent-tabs').forEach(function(n){n.classList.remove('rt5-glass-btn','rt5-glass-primary','rt5-glass-card','rt5-glass-overlay','rt5-glass-input','rt5-agent-screen','rt5-agent-bubble','rt5-agent-head','rt5-agent-tabs');});
  }
  function start() {
    sync();
    try {
      new MutationObserver(sync).observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
    setInterval(sync, 1500);
  }
  window.RT5ModeSwitch = { setMode: setMode, getMode: function () { return mode; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
