/* RT 5.0 — animacja przewijania listy czatów.
   Karty wchodzą falą (fade + przesunięcie + lekkie skalowanie, stagger),
   a podczas szybkiego scrolla lekko się rozciągają/pochylają jak szkło
   i sprężyście wracają po zatrzymaniu. Tylko transform/opacity + rAF. */
(function(){
 'use strict';
 if(window.__rt5ScrollAnim) return; window.__rt5ScrollAnim=true;
 if(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

 var SEL='.phone-container .contacts-list .contact-item';
 var visible=new Set(), io=null, mo=null;
 var lastY=null,lastT=0,vel=0,raf=0,stopTimer=0,scrolling=false;

 function scrollerOf(el){
   var n=el;
   while(n&&n!==document.body){
     var s=getComputedStyle(n);
     if(/(auto|scroll)/.test(s.overflowY)&&n.scrollHeight>n.clientHeight+4) return n;
     n=n.parentElement;
   }
   return document.scrollingElement||document.documentElement;
 }
 function ensureIO(){
   var list=document.querySelector('.phone-container .contacts-list');
   if(!list) return null;
   if(io&&io.__list===list) return io;
   if(io) io.disconnect();
   var root=scrollerOf(list);
   io=new IntersectionObserver(function(entries){
     var batch=entries.filter(function(e){return e.isIntersecting;});
     batch.sort(function(a,b){return a.boundingClientRect.top-b.boundingClientRect.top;});
     batch.forEach(function(e,i){
       var el=e.target;
       visible.add(el);
       if(el.classList.contains('rt5-pre')){
         el.style.transitionDelay=Math.min(i*55,330)+'ms';
         /* wymuś reflow, żeby transition ruszyła od stanu początkowego */
         void el.offsetHeight;
         el.classList.add('rt5-in');
         setTimeout(function(){el.style.transitionDelay='';el.classList.remove('rt5-pre','rt5-in');},900+i*55);
       }
     });
     entries.forEach(function(e){if(!e.isIntersecting)visible.delete(e.target);});
   },{root:(root===document.scrollingElement||root===document.documentElement)?null:root,
      threshold:0.06,rootMargin:'0px 0px 12% 0px'});
   io.__list=list;
   return io;
 }
 function attach(){
   var list=document.querySelector('.phone-container .contacts-list');
   if(!list) return;
   var obs=ensureIO(); if(!obs) return;
   list.querySelectorAll('.contact-item:not([data-rt5-anim])').forEach(function(el){
     el.setAttribute('data-rt5-anim','1');
     var r=el.getBoundingClientRect();
     /* karty już widoczne przy otwarciu też wchodzą falą; te daleko pod
        ekranem dostają stan początkowy i animują się przy scrollu */
     el.classList.add('rt5-pre');
     obs.observe(el);
   });
 }
 function applyStretch(){
   raf=0;
   var v=Math.max(-2.2,Math.min(2.2,vel)); /* px/ms, clamp */
   var skew=(-v*1.15).toFixed(3);           /* pochylenie jak szkło */
   var sy=(1+Math.min(.045,Math.abs(v)*.02)).toFixed(4);
   var sx=(1-Math.min(.02,Math.abs(v)*.009)).toFixed(4);
   visible.forEach(function(el){
     if(el.classList.contains('rt5-pre')) return;
     el.classList.remove('rt5-settle');
     el.style.transform='skewY('+skew+'deg) scale('+sx+','+sy+')';
   });
 }
 function settle(){
   scrolling=false; vel=0; lastY=null;
   visible.forEach(function(el){
     if(el.classList.contains('rt5-pre')) return;
     el.classList.add('rt5-settle');
     el.style.transform='';
     setTimeout(function(){el.classList.remove('rt5-settle');},520);
   });
 }
 function onScroll(e){
   var t=e.target;
   var list=document.querySelector('.phone-container .contacts-list');
   if(!list) return;
   var sc=scrollerOf(list);
   if(t!==sc&&t!==document&&t!==document.documentElement&&t!==document.body) return;
   var y=(sc===document.scrollingElement||sc===document.documentElement)?window.scrollY:sc.scrollTop;
   var now=performance.now();
   if(lastY!==null&&now>lastT){
     var inst=(y-lastY)/(now-lastT);
     vel=vel*.55+inst*.45; /* wygładzanie prędkości */
   }
   lastY=y; lastT=now; scrolling=true;
   if(!raf) raf=requestAnimationFrame(applyStretch);
   clearTimeout(stopTimer);
   stopTimer=setTimeout(settle,90);
 }
 document.addEventListener('scroll',onScroll,{capture:true,passive:true});
 mo=new MutationObserver(function(){attach();});
 mo.observe(document.documentElement,{childList:true,subtree:true});
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',attach,{once:true});else attach();
})();
