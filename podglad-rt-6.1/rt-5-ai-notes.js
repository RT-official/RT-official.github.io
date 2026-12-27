/* RT 5.0: funkcje AI tylko w notatniku (tryb czat/notatnik), ikonka AI
   ukryta na ekranach głównych. Pływający dymek AI pokazuje się wyłącznie,
   gdy otwarty jest notatnik albo aktywny tryb notatnika w rozmowie. */
(function(){
 'use strict';
 if(window.__rt5AiNotes) return; window.__rt5AiNotes=true;
 function notesOpen(){
   var heads=document.querySelectorAll('.chat-header, .chat-header-info, .tab-header');
   for(var i=0;i<heads.length;i++){
     var t=(heads[i].textContent||'').trim();
     if(t.indexOf('Notatnik')!==-1) return true;
   }
   var btns=document.querySelectorAll('button');
   for(var j=0;j<btns.length;j++){
     var b=btns[j], txt=(b.textContent||'').trim();
     if(txt.indexOf('Notatnik')!==-1){
       var st=b.getAttribute('style')||'';
       if(st.indexOf('16, 185, 129')!==-1||st.indexOf('16,185,129')!==-1) return true;
       if(b.getAttribute('aria-pressed')==='true') return true;
     }
   }
   return false;
 }
 function sync(){document.body.classList.toggle('rt5-notes-open',notesOpen());}
 var obs=new MutationObserver(function(){sync();});
 function start(){sync();obs.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['style','class']});}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
 setInterval(sync,1500);
})();
