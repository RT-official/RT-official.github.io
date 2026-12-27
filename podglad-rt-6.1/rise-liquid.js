/* Rises: glass materials, moving navigation lens and touch navigation. */
(function(){
 'use strict';
 if(window.__riseLiquid) return; window.__riseLiquid=true;
 var NS='http://www.w3.org/2000/svg',bar=null,lens=null,watch=null,resize=null,raf=0,gesture=null;
 var glassKey='rises-glass-style';
 function svg(tag,attrs){var e=document.createElementNS(NS,tag);Object.keys(attrs).forEach(function(k){e.setAttribute(k,attrs[k]);});return e;}
 function installFilter(){
  if(document.getElementById('rise-liquid-filter-svg'))return;
  var el=svg('svg',{id:'rise-liquid-filter-svg',width:'0',height:'0','aria-hidden':'true'});
  el.style.cssText='position:absolute;overflow:hidden;pointer-events:none';
  var defs=svg('defs',{}),filter=svg('filter',{id:'rise-liquid-refract',x:'-10%',y:'-10%',width:'120%',height:'120%','color-interpolation-filters':'sRGB'});
  filter.appendChild(svg('feTurbulence',{type:'fractalNoise',baseFrequency:'.012 .045',numOctaves:'2',seed:'5',result:'water'}));
  filter.appendChild(svg('feDisplacementMap',{in:'SourceGraphic',in2:'water',scale:'5',xChannelSelector:'R',yChannelSelector:'G'}));
  defs.appendChild(filter);el.appendChild(defs);document.body.appendChild(el);
 }
 function glassMode(){try{var m=localStorage.getItem(glassKey);return ['liquid','frosted','none'].indexOf(m)>=0?m:'liquid';}catch(e){return 'liquid';}}
 function setGlassMode(mode,save){
  if(['liquid','frosted','none'].indexOf(mode)<0)mode='liquid';
  document.documentElement.setAttribute('data-rise-glass',mode);
  if(mode!=='frosted')shineEnd();
  if(save){try{localStorage.setItem(glassKey,mode);}catch(e){}}
  var select=document.getElementById('rises-glass-select');if(select&&select.value!==mode)select.value=mode;
 }
 setGlassMode(glassMode(),false);
 function mountGlassSettings(){
  var tab=document.querySelector('.settings-tab');if(!tab)return;
  var content=tab.querySelector('.settings-content');if(!content||content.querySelector('#rises-glass-settings'))return;
  var card=document.createElement('section');card.id='rises-glass-settings';card.className='settings-group rises-glass-settings';
  var title=document.createElement('h3');title.textContent='WYGLĄD SZKŁA';
  var hint=document.createElement('p');hint.textContent='Wybierz wygląd interfejsu. Ustawienie zapisuje się na tym urządzeniu.';hint.className='rises-glass-hint';
  var label=document.createElement('label');label.htmlFor='rises-glass-select';label.textContent='Styl interfejsu';
  var select=document.createElement('select');select.id='rises-glass-select';select.className='rises-glass-select';
  [['liquid','Liquid Glass (domyślnie)'],['frosted','Frosted Glass'],['none','Bez szkła']].forEach(function(pair){var o=document.createElement('option');o.value=pair[0];o.textContent=pair[1];select.appendChild(o);});
  select.value=glassMode();select.addEventListener('change',function(){setGlassMode(select.value,true);});
  var help=document.createElement('p');help.className='rises-glass-help';help.textContent='Między zakładkami możesz przesuwać palcem w lewo lub w prawo.';
  card.append(title,hint,label,select,help);content.insertBefore(card,content.firstChild);
 }
 function update(){
  raf=0;if(!bar||!lens||!bar.isConnected)return;
  if(gesture&&gesture.nav===bar&&gesture.locked)return;
  var active=bar.querySelector('.tab-item.active:not(.tab-plus)');
  if(!active){lens.style.opacity='0';return;}
  var outer=bar.getBoundingClientRect(),r=active.getBoundingClientRect();
  if(!r.width || !r.height)return;
  lens.style.width=r.width+'px';lens.style.height=r.height+'px';
  lens.style.transform='translate3d('+(r.left-outer.left-bar.clientLeft)+'px,'+(r.top-outer.top-bar.clientTop)+'px,0)';lens.style.opacity='1';
 }
 function schedule(){if(!raf)raf=requestAnimationFrame(update);}
 function mount(){
  var current=document.querySelector('.phone-container .tab-bar');
  if(current===bar&&lens&&lens.isConnected){schedule();return;}
  if(watch)watch.disconnect();if(resize)resize.disconnect();
  bar=current;lens=null;if(!bar)return;
  lens=document.createElement('div');lens.className='rise-liquid-lens';lens.setAttribute('aria-hidden','true');
  bar.prepend(lens);bar.classList.add('rise-liquid-ready');
  watch=new MutationObserver(schedule);watch.observe(bar,{subtree:true,attributes:true,attributeFilter:['class'],childList:true});
  if(window.ResizeObserver){resize=new ResizeObserver(schedule);resize.observe(bar);}schedule();
 }
 function horizontalControl(el,root){
  for(var n=el;n&&n!==root;n=n.parentElement){var style=getComputedStyle(n);if(/auto|scroll/.test(style.overflowX)&&n.scrollWidth>n.clientWidth+2)return true;}
  return false;
 }
 var swipeSuppressUntil=0,swipeSuppressTarget=null,swipeAnimationTimer=0;
 function clearDrag(g){
  if(!g||!g.screen)return;
  g.screen.classList.remove('rises-swiping');g.screen.style.removeProperty('--rises-drag-x');
  if(g.nav)g.nav.classList.remove('rises-nav-dragging');
 }
 function startSwipe(ev){
  if(gesture)clearDrag(gesture);gesture=null;if(ev.touches.length!==1)return;
  var el=ev.target;if(!(el instanceof Element))return;
  var screen=el.closest('.phone-screen');if(!screen||!screen.querySelector('.tab-bar'))return;
  // Editable fields, sliders, nested horizontal lists and modal views keep their own gestures.
  var nav=el.closest('.tab-bar');
  if(el.closest('input,textarea,select,[contenteditable="true"],[role="slider"],.rs-sheet,.modal-content,.rs-community-modal,.chat-window,.rs-progress,.rm-progress'))return;
  if(!nav&&horizontalControl(el,screen))return;
  var t=ev.touches[0];gesture={x:t.clientX,y:t.clientY,time:Date.now(),screen:screen,nav:nav,startTarget:el,locked:false,vertical:false};
 }
 function moveSwipe(ev){
  var g=gesture;if(!g||ev.touches.length!==1)return;
  var t=ev.touches[0],dx=t.clientX-g.x,dy=t.clientY-g.y;
  if(!g.locked&&!g.vertical&&Math.max(Math.abs(dx),Math.abs(dy))>7){
   if(Math.abs(dx)>Math.abs(dy)*1.35)g.locked=true;
   else if(Math.abs(dy)>Math.abs(dx)*1.1)g.vertical=true;
  }
  if(!g.locked||g.vertical)return;
  if(ev.cancelable)ev.preventDefault();
  if(g.nav){
   if(lens&&g.nav===bar){var nr=bar.getBoundingClientRect(),lr=lens.getBoundingClientRect();var nx=Math.max(0,Math.min(nr.width-lr.width,t.clientX-nr.left-lr.width/2));var active=bar.querySelector('.tab-item.active:not(.tab-plus)');var ny=active?active.getBoundingClientRect().top-nr.top-bar.clientTop:0;bar.classList.add('rises-nav-dragging');lens.style.transform='translate3d('+nx+'px,'+ny+'px,0)';}
   return;
  }
  if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
   g.screen.classList.add('rises-swiping');
   var drag=Math.max(-65,Math.min(65,dx*.28));g.screen.style.setProperty('--rises-drag-x',drag+'px');
  }
 }
 function endSwipe(ev){
  var g=gesture;gesture=null;if(!g)return;
  clearDrag(g);
  if(ev.changedTouches.length!==1||(!g.nav&&Date.now()-g.time>1300)||!g.screen.isConnected||g.vertical)return;
  if(document.querySelector('.rs-sheet,.rs-community-modal,.modal-content'))return;
  var t=ev.changedTouches[0],dx=t.clientX-g.x,dy=t.clientY-g.y;
  if(Math.abs(dx)<(g.nav?28:55)||Math.abs(dx)<Math.abs(dy)*1.5){schedule();return;}
  var nav=g.screen.querySelector('.tab-bar');if(!nav)return;
  var tabs=Array.prototype.filter.call(nav.querySelectorAll('.tab-item:not(.tab-plus)'),function(x){return x.offsetWidth>0&&x.offsetHeight>0;});
  var current=tabs.findIndex(function(x){return x.classList.contains('active');});if(current<0)return;
  var next=current+(dx<0?1:-1);
  if(g.nav){var best=Infinity;tabs.forEach(function(x,i){var r=x.getBoundingClientRect(),d=Math.abs(t.clientX-(r.left+r.width/2));if(d<best){best=d;next=i;}});}
  if(next<0||next>=tabs.length||next===current){schedule();swipeSuppressTarget=g.startTarget;swipeSuppressUntil=Date.now()+500;return;}
  g.screen.setAttribute('data-rises-swipe',next>current?'forward':'back');
  clearTimeout(swipeAnimationTimer);swipeAnimationTimer=setTimeout(function(){g.screen.removeAttribute('data-rises-swipe');},600);
  tabs[next].click();schedule();
  // Some WebViews synthesize a click after touchend even after a drag.
  swipeSuppressTarget=g.startTarget;swipeSuppressUntil=Date.now()+500;
 }
 function cancelSwipe(){clearDrag(gesture);gesture=null;schedule();}
 function suppressSwipeClick(e){if(e.isTrusted&&Date.now()<swipeSuppressUntil&&swipeSuppressTarget&&(e.target===swipeSuppressTarget||swipeSuppressTarget.contains(e.target))){e.preventDefault();e.stopImmediatePropagation();swipeSuppressUntil=0;swipeSuppressTarget=null;}}
 // Ephemeral touch highlight lives in a fixed, pointer-transparent overlay.
 var shine=null,shineTarget=null,shinePointer=null;
 function shineEnd(){
  shineTarget=null;shinePointer=null;
  if(shine)shine.classList.remove('is-visible');
 }
 function shinePosition(e){
  if(!shineTarget||!shineTarget.isConnected){shineEnd();return;}
  var r=shineTarget.getBoundingClientRect();if(!r.width||!r.height){shineEnd();return;}
  shine.style.left=r.left+'px';shine.style.top=r.top+'px';shine.style.width=r.width+'px';shine.style.height=r.height+'px';
  shine.style.borderRadius=getComputedStyle(shineTarget).borderRadius;
  shine.style.setProperty('--touch-x',Math.max(0,Math.min(100,100*(e.clientX-r.left)/r.width))+'%');
  shine.style.setProperty('--touch-y',Math.max(0,Math.min(100,100*(e.clientY-r.top)/r.height))+'%');
 }
 function shineStart(e){
  if(document.documentElement.getAttribute('data-rise-glass')!=='frosted'||!e.isPrimary)return;
  var el=e.target;if(!(el instanceof Element))return;
  var target=el.closest('.phone-container button,.phone-container select,.phone-container .contact-item,.phone-container .directory-item,.phone-container .rm-track,.phone-container .rm-player,.phone-container .setting-row,.phone-container .search-bar,.phone-container .rm-search');
  if(!target)return;
  if(!shine){shine=document.createElement('div');shine.className='rises-frost-touch-light';shine.setAttribute('aria-hidden','true');document.body.appendChild(shine);}
  shineTarget=target;shinePointer=e.pointerId;shinePosition(e);shine.classList.add('is-visible');
 }
 function shineMove(e){if(shineTarget&&e.pointerId===shinePointer)shinePosition(e);}
 function shineStop(e){if(e.pointerId===shinePointer)shineEnd();}
 function boot(){
  installFilter();mount();mountGlassSettings();
  var o=new MutationObserver(function(){if(!bar||!bar.isConnected)mount();mountGlassSettings();});o.observe(document.body,{childList:true,subtree:true});
  window.addEventListener('resize',schedule,{passive:true});window.addEventListener('orientationchange',schedule,{passive:true});
  document.addEventListener('pointerdown',shineStart,{passive:true,capture:true});document.addEventListener('pointermove',shineMove,{passive:true,capture:true});document.addEventListener('pointerup',shineStop,{passive:true,capture:true});document.addEventListener('pointercancel',shineStop,{passive:true,capture:true});
  window.addEventListener('blur',shineEnd);document.addEventListener('visibilitychange',function(){if(document.hidden)shineEnd();});
  document.addEventListener('touchstart',startSwipe,{passive:true,capture:true});document.addEventListener('touchmove',moveSwipe,{passive:false,capture:true});document.addEventListener('touchend',endSwipe,{passive:true,capture:true});document.addEventListener('touchcancel',cancelSwipe,{passive:true,capture:true});document.addEventListener('click',suppressSwipeClick,true);
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
