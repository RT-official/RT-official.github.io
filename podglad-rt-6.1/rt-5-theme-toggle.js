/* RT 5.0 — przełącznik motywu w ustawieniach RT.
   Działa od razu po stuknięciu, zapamiętany w localStorage. Żadnego przycisku na ekranie. */
(function(){
 'use strict';
 if(window.__rt5Theme) return; window.__rt5Theme=true;
 var KEY='rt5-theme';
 function current(){try{var v=localStorage.getItem(KEY);return v==='light'?'light':'dark';}catch(e){return 'dark';}}
 function apply(mode){
   document.documentElement.setAttribute('data-rt5-theme',mode);
   var sw=document.querySelector('.rt5-theme-switch input');
   if(sw) sw.checked=(mode==='dark');
 }
 apply(current());

 /* Arkusz motywu ma być OSTATNI w <head>: skrypty RT wstrzykują własne
    <style> w runtime i przy równej specyficzności wygrywa późniejszy. */
 function ensureLast(){
   var link=document.getElementById('rt5-theme-css');
   if(link&&document.head&&document.head.lastElementChild!==link){
     document.head.appendChild(link);
   }
 }
 ensureLast();
 if(document.head){
   new MutationObserver(function(){ensureLast();})
     .observe(document.head,{childList:true});
 }

 function buildRow(){
   var row=document.createElement('div');
   row.className='setting-row rt5-theme-row';
   var label=document.createElement('span');
   label.className='rt5-theme-label';
   label.textContent='Motyw ciemny';
   var sw=document.createElement('label');
   sw.className='rt5-theme-switch';
   sw.setAttribute('aria-label','Motyw ciemny');
   var input=document.createElement('input');
   input.type='checkbox';
   input.checked=(current()==='dark');
   var track=document.createElement('span');
   track.className='rt5-theme-track';
   input.addEventListener('change',function(){
     var next=input.checked?'dark':'light';
     apply(next); /* natychmiast, bez restartu */
     try{localStorage.setItem(KEY,next);}catch(e){}
   });
   sw.appendChild(input);
   sw.appendChild(track);
   row.appendChild(label);
   row.appendChild(sw);
   return row;
 }

 function inject(){
   var content=document.querySelector('.settings-content');
   if(!content) return;
   if(content.querySelector('.rt5-theme-row')) return;
   var row=buildRow();
   var section=content.querySelector('.settings-section, .settings-group');
   if(section) section.insertBefore(row,section.firstChild);
   else content.insertBefore(row,content.firstChild);
   if(!content.querySelector('.rt5-version-row')){
     var v=document.createElement('div');
     v.className='setting-row rt5-version-row';
     var vl=document.createElement('span'); vl.textContent='Wersja';
     var vv=document.createElement('span'); vv.className='rt5-version-value'; vv.textContent='RT 6.1';
     v.appendChild(vl); v.appendChild(vv);
     row.parentNode.insertBefore(v,row.nextSibling);
   }
 }

 var observer=new MutationObserver(function(){inject();});
 function start(){
   inject();
   observer.observe(document.body,{childList:true,subtree:true});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
