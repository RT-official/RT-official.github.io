/* RT — zgłoszenie wysyłane samodzielnie przez aplikację pocztową. */
(function(){
 'use strict';
 function mount(){
  var content=document.querySelector('.settings-tab .settings-content');
  if(!content||content.querySelector('#rt-support-section'))return;
  var card=document.createElement('section');card.id='rt-support-section';card.className='settings-group';
  var title=document.createElement('h3');title.textContent='POMOC I WSPARCIE';
  var note=document.createElement('p');note.textContent='Opisz problem w wiadomości e-mail. Zgłoszenie wyślesz samodzielnie ze swojej aplikacji pocztowej.';note.style.cssText='font-size:13px;line-height:1.45;margin:8px 0 12px;color:var(--text-secondary,#858b99)';
  var link=document.createElement('a');link.textContent='✉  Pomoc — zgłoś problem';link.href='mailto:rtnetscope@gmail.com?subject='+encodeURIComponent('RT — zgłoszenie problemu')+'&body='+encodeURIComponent('Cześć,\n\nOpis problemu:\n\n\nCo zrobiłem/am przed wystąpieniem problemu:\n\n\nWersja RT: 3.46.44\nModel telefonu (opcjonalnie):\n\nNie wpisuj hasła ani kodów logowania.');
  link.style.cssText='display:block;box-sizing:border-box;padding:13px 14px;border:1px solid var(--border-subtle,#777);border-radius:12px;color:var(--text-primary,inherit);background:var(--bg-input,transparent);text-decoration:none;font-weight:600';
  var address=document.createElement('p');address.textContent='Adres: rtnetscope@gmail.com';address.style.cssText='font-size:12px;line-height:1.4;margin:9px 0 0;color:var(--text-secondary,#858b99)';
  card.append(title,note,link,address);content.insertBefore(card,content.firstChild);
 }
 function boot(){mount();new MutationObserver(mount).observe(document.body,{childList:true,subtree:true});}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
