/* RT 5.5 — kapsuła Liquid Glass jak RTT Beta.
   Trzy przyciski: Czaty, Osoby, Więcej. Pozostałe zakładki w szklanym
   menu Więcej. Wskaźnik podąża za palcem, morfuje i sprężyście osiada. */
(function(){
 'use strict';
 if(window.__rt5Drag) return; window.__rt5Drag=true;
 var bar=null,ind=null,moreBtn=null,menu=null,drag=null,suppressClickUntil=0,menuOpen=false;

 function injectFilter(){
   if(document.getElementById('rt5-liquid'))return;
   var wrap=document.createElement('div');
   wrap.innerHTML='<svg width="0" height="0" style="position:absolute" aria-hidden="true">'
     +'<filter id="rt5-liquid">'
     +'<feTurbulence type="fractalNoise" baseFrequency="0.012 0.02" numOctaves="2" seed="7" result="noise"/>'
     +'<feDisplacementMap in="SourceGraphic" in2="noise" scale="26" xChannelSelector="R" yChannelSelector="G"/>'
     +'</filter></svg>';
   document.body.appendChild(wrap.firstChild);
 }
 function allTabs(){
   return bar?Array.prototype.slice.call(bar.querySelectorAll('.tab-item:not(.tab-plus):not(.rt5-more-btn)')):[];
 }
 function labelOf(t){
   var l=t.querySelector('.tab-label');
   return l?l.textContent.trim():'';
 }
 function keepTabs(){
   /* Na pasku dokładnie: Czaty, Osoby (+ Więcej i osobny plus).
      Reszta (Profil, Wideo, Muzyka, Gry, Opcje) tylko w menu Więcej.
      React przy przełączeniu zakładki przepisuje className i kasuje
      rt5-hidden-tab, więc ukrywanie wymuszamy przy każdej synchronizacji,
      inline !important, po etykiecie — nie po pozycji. */
   var keep=[];
   allTabs().forEach(function(t){
     var lab=labelOf(t).toLowerCase();
     if(/^(czaty|chats|wiadomo)/.test(lab)||/^(osoby|kontakty|contacts)/.test(lab)){
       keep.push(t);
       if(t.classList.contains('rt5-hidden-tab'))t.classList.remove('rt5-hidden-tab');
       ['display','position','width','margin','padding'].forEach(function(pr){t.style.removeProperty(pr);});
     }else{
       if(!t.classList.contains('rt5-hidden-tab'))t.classList.add('rt5-hidden-tab');
       if(t.style.display!=='none')t.style.setProperty('display','none','important');t.style.setProperty('position','absolute','important');t.style.setProperty('width','0','important');t.style.setProperty('margin','0','important');t.style.setProperty('padding','0','important');
     }
   });
   return keep.slice(0,2);
 }
 function visibleTabs(){
   if(!bar)return[];
   var first=keepTabs();
   return moreBtn?first.concat([moreBtn]):first;
 }
 function buildMenu(){
   if(menu)menu.remove();
   menu=document.createElement('div');
   menu.className='rt5-more-menu';
   menu.setAttribute('role','menu');
   var keep=keepTabs();
   allTabs().filter(function(t){return keep.indexOf(t)<0;}).forEach(function(t){
     var item=document.createElement('button');
     item.type='button';
     item.className='rt5-more-item'+(t.classList.contains('active')?' rt5-current':'');
     var icon=t.querySelector('.tab-icon');
     if(icon)item.appendChild(icon.cloneNode(true));
     var lab=document.createElement('span');
     lab.className='tab-label';
     lab.textContent=labelOf(t);
     item.appendChild(lab);
     item.addEventListener('click',function(ev){
       ev.preventDefault();ev.stopPropagation();
       closeMenu();
       t.click();
       setTimeout(function(){sync(true);},80);
     });
     menu.appendChild(item);
   });
   document.body.appendChild(menu);
 }
 function openMenu(){buildMenu();requestAnimationFrame(function(){menu.classList.add('rt5-open');});menuOpen=true;}
 function closeMenu(){if(menu)menu.classList.remove('rt5-open');menuOpen=false;}
 function toggleMenu(){menuOpen?closeMenu():openMenu();}


 function visibleEl(el){
   if(!el)return false;
   var r=el.getBoundingClientRect();
   if(r.width<10||r.height<10)return false;
   var st=getComputedStyle(el);
   return st.display!=='none'&&st.visibility!=='hidden';
 }
 function isMainScreen(){
   /* Kapsuła tylko na głównych ekranach zakładek (.tab-view w .screen-content:
      lista czatów, osoby, profil, wideo, muzyka, gry, opcje).
      Otwarta konwersacja/notatnik (.chat-window) i pełnoekranowe widoki
      podrzędne (panele, edytory, szczegóły) chowają kapsułę całkowicie. */
   if(visibleEl(document.querySelector('.phone-container .chat-window')))return false;
   if(!document.querySelector('.phone-container .screen-content .tab-view'))return false;
   var subs=document.querySelectorAll('.rise-panel,.cs-editor,.rt-ai-panel,.rtpay-panel,.rtv-panel,.rs-community-dialog,.rs-full');
   for(var i=0;i<subs.length;i++){
     if(!visibleEl(subs[i]))continue;
     var r=subs[i].getBoundingClientRect();
     if(r.width>window.innerWidth*.8&&r.height>window.innerHeight*.65)return false;
   }
   return true;
 }
 var subScreen=null;
 function applyScreen(){
   var sub=!isMainScreen();
   if(sub===subScreen)return sub;
   subScreen=sub;
   document.body.classList.toggle('rt5-subscreen',sub);
   if(sub)closeMenu();
   return sub;
 }
 function ensure(){
   var cur=document.querySelector('.phone-container .tab-bar');
   if(cur!==bar){
     bar=cur;ind=null;moreBtn=null;closeMenu();
     if(bar){
       injectFilter();
       ind=document.createElement('div');
       ind.className='rt5-indicator';
       ind.style.setProperty('background','linear-gradient(120deg,rgba(255,45,70,.92),rgba(255,110,60,.85))','important');
       ind.style.setProperty('border','1px solid rgba(255,255,255,.75)','important');
       ind.style.setProperty('box-shadow','inset 0 1px 0 rgba(255,255,255,.85),0 8px 22px rgba(255,45,70,.5)','important');
       bar.querySelectorAll('.rise-liquid-lens,.rt-motion-lens,[class*="lens"]').forEach(function(l){l.style.setProperty('display','none','important');});
       ind.setAttribute('aria-hidden','true');
       bar.prepend(ind);
       keepTabs();
       moreBtn=document.createElement('button');
       moreBtn.type='button';
       moreBtn.className='tab-item rt5-more-btn';
       moreBtn.innerHTML='<span class="tab-icon"><svg width="21" height="21" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="19" cy="12" r="2.2"/></svg></span><span class="tab-label">Więcej</span>';
       var plus=bar.querySelector('.tab-plus');
       if(plus)bar.insertBefore(moreBtn,plus);else bar.appendChild(moreBtn);
     }
   }
   if(bar){
     keepTabs();
     if(ind&&!bar.contains(ind))bar.prepend(ind);
     if(moreBtn&&!bar.contains(moreBtn)){
       var plus2=bar.querySelector('.tab-plus');
       if(plus2)bar.insertBefore(moreBtn,plus2);else bar.appendChild(moreBtn);
     }
     bar.querySelectorAll('.rise-liquid-lens,.rt-motion-lens,[class*="lens"]').forEach(function(l){l.style.setProperty('display','none','important');});
   }
   return bar&&ind;
 }
 function activeVisible(){
   var tabs=allTabs();
   var active=null;
   tabs.forEach(function(t){if(t.classList.contains('active'))active=t;});
   if(!active)return null;
   return keepTabs().indexOf(active)>=0?active:moreBtn;
 }
 function place(el,spring){
   if(!ensure()||!el)return;
   var b=bar.getBoundingClientRect(),r=el.getBoundingClientRect();
   ind.classList.toggle('rt5-spring',!!spring);
   var capW=b.width-70, iw=Math.min(r.width,capW-12);
   var ix=Math.max(6,Math.min(capW-6-iw,r.left-b.left-bar.clientLeft));
   ind.style.width=iw+'px';
   ind.style.transform='translate3d('+ix+'px,0,0) scale(1,1)';
   ind.style.opacity='1';
 }
 function sync(spring){
   if(drag)return;
   if(applyScreen())return;
   if(!ensure())return;
   var a=activeVisible();
   if(a)place(a,spring);else if(ind)ind.style.opacity='0';
 }
 function nearest(x){
   var best=null,bd=1e9;
   visibleTabs().forEach(function(t){
     var r=t.getBoundingClientRect(),d=Math.abs(x-(r.left+r.width/2));
     if(d<bd){bd=d;best=t;}
   });
   return best;
 }
 function clearHighlight(){
   visibleTabs().forEach(function(t){t.style.transform='';t.style.opacity='';});
 }
 function choose(t){
   if(!t)return;
   place(t,true);
   if(t===moreBtn){toggleMenu();}
   else{closeMenu();if(!t.classList.contains('active'))t.click();}
   suppressClickUntil=Date.now()+450;
   setTimeout(function(){sync(true);},80);
 }
 function onDown(e){
   if(applyScreen())return;
   if(!ensure())return;
   if(menuOpen&&menu&&!menu.contains(e.target)&&!bar.contains(e.target))closeMenu();
   if(!bar.contains(e.target))return;
   if(e.target.closest('.tab-plus'))return;
   if(!nearest(e.clientX))return;
   drag={id:e.pointerId,startX:e.clientX,lastX:e.clientX,lastT:performance.now(),velocity:0,moved:false};
   try{bar.setPointerCapture(e.pointerId);}catch(err){}
   e.preventDefault();e.stopPropagation();
 }
 function onMove(e){
   if(!drag||e.pointerId!==drag.id)return;
   e.preventDefault();e.stopPropagation();
   var now=performance.now(),dt=Math.max(1,now-drag.lastT);
   drag.velocity=(e.clientX-drag.lastX)/dt;
   drag.lastX=e.clientX;drag.lastT=now;
   if(Math.abs(e.clientX-drag.startX)>6)drag.moved=true;
   if(!drag.moved)return;
   var b=bar.getBoundingClientRect();
   var ts=visibleTabs();if(!ts.length)return;
   var w=ts[0].getBoundingClientRect().width;
   var capsuleRight=b.right-70;
   var cx=Math.max(b.left+7+w/2,Math.min(capsuleRight-7-w/2,e.clientX));
   var stretch=1+Math.min(.55,Math.abs(drag.velocity)*.45);
   var squash=1-Math.min(.22,Math.abs(drag.velocity)*.18);
   ind.classList.remove('rt5-spring');
   ind.style.width=w+'px';
   ind.style.transform='translate3d('+(cx-b.left-bar.clientLeft-w/2)+'px,0,0) scale('+stretch+','+squash+')';
   var near=nearest(e.clientX);
   ts.forEach(function(t){
     t.style.transform=(t===near)?'scale(1.12)':'scale(1)';
     t.style.opacity=(t===near)?'1':'.75';
   });
 }
 function onUp(e){
   if(!drag||e.pointerId!==drag.id)return;
   var vel=drag.velocity;drag=null;
   e.preventDefault();e.stopPropagation();
   clearHighlight();
   choose(nearest(e.clientX+vel*90));
 }
 function onCancel(e){
   if(drag&&e.pointerId===drag.id){drag=null;clearHighlight();sync(true);}
 }
 window.addEventListener('pointerdown',onDown,{capture:true,passive:false});
 window.addEventListener('pointermove',onMove,{capture:true,passive:false});
 window.addEventListener('pointerup',onUp,{capture:true,passive:false});
 window.addEventListener('pointercancel',onCancel,{capture:true,passive:true});
 window.addEventListener('click',function(e){
   if(Date.now()<suppressClickUntil&&bar&&bar.contains(e.target)&&!e.target.closest('.tab-plus')){
     e.preventDefault();e.stopPropagation();suppressClickUntil=0;
   }
 },{capture:true});
 new MutationObserver(function(){sync(true);}).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
 setInterval(function(){sync(false);},700);
 window.addEventListener('resize',function(){sync(false);},{passive:true});
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){sync(false);},{once:true});
 else sync(false);
})();
