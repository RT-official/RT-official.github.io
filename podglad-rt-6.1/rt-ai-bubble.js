/* Single entry point for RT AI tools. */
(function(){'use strict';if(window.RT_AI_BUBBLE)return;window.RT_AI_BUBBLE=true;
 var history=[],historyOwner=null,controller=null,root=document.createElement('div');root.id='rt-ai-floating';root.innerHTML='<button type="button" class="rt-ai-dot" aria-label="Otwórz asystenta AI" aria-expanded="false">✦</button><section class="rt-ai-panel" hidden><header class="rt-ai-header"><div class="rt-ai-heading"><strong>RT AI</strong><small>Twój asystent</small></div><div class="rt-ai-actions"><button type="button" class="rt-ai-hide" aria-label="Ukryj dymek">Ukryj</button><button type="button" class="rt-ai-close" aria-label="Zwiń">×</button></div></header><p class="rt-ai-note">Dostawca z ustawień API · RT ID</p><nav class="rt-ai-tools" aria-label="Narzędzia AI"><button type="button" data-tool="ideas">Pomysły</button><button type="button" data-tool="creator">Creator Agent</button><button type="button" data-tool="game">Kreator gier</button></nav><div class="rt-ai-messages" aria-live="polite"></div><div class="rt-ai-input"><textarea rows="2" placeholder="Napisz do AI" aria-label="Wiadomość do AI"></textarea><button type="button" class="rt-ai-send" aria-label="Wyślij">↑</button><button type="button" class="rt-ai-stop" aria-label="Zatrzymaj odpowiedź" hidden>■</button></div><p class="rt-ai-state" role="status"></p></section>';
 var css=document.createElement('style');css.textContent=`
#rt-ai-floating{position:fixed;z-index:2147481000;left:0;top:0;color:#182338;font:14px/1.35 system-ui,-apple-system,sans-serif}
#rt-ai-floating[hidden],#rt-ai-floating [hidden]{display:none!important}
#rt-ai-floating *{box-sizing:border-box}
#rt-ai-floating button{font:inherit;cursor:pointer;box-shadow:none;letter-spacing:normal;min-width:0}
#rt-ai-floating .rt-ai-dot{display:grid;place-items:center;width:46px;height:46px;padding:0;border-radius:50%;border:2px solid #fff;color:white;font-size:22px;line-height:1;touch-action:none;user-select:none;background:linear-gradient(135deg,#81bbef,#a67bea 42%,#f8ab8e 70%,#59c9b6);box-shadow:0 4px 16px #7e6ca85c}
#rt-ai-floating .rt-ai-panel{position:absolute;right:0;bottom:55px;display:flex;flex-direction:column;gap:0;width:min(340px,calc(100vw - 24px));height:min(460px,var(--rt-ai-available,65vh));max-height:var(--rt-ai-available,65vh);min-height:0;overflow:hidden;padding:14px;border:1px solid #d9d9e6;border-radius:20px;background:#fff;color:#182338;box-shadow:0 12px 36px #25244233}
#rt-ai-floating .rt-ai-header{display:flex;flex:0 0 auto;align-items:center;justify-content:space-between;gap:10px;min-height:36px;margin:0;padding:0;border:0;background:none}
#rt-ai-floating .rt-ai-heading{display:flex;flex-direction:column;min-width:0;line-height:1.2}
#rt-ai-floating .rt-ai-heading strong{font-size:16px;font-weight:750;letter-spacing:-.2px}
#rt-ai-floating .rt-ai-heading small{font-size:11px;color:#80899a;margin-top:3px}
#rt-ai-floating .rt-ai-actions{display:flex;align-items:center;gap:5px;flex:none}
#rt-ai-floating .rt-ai-hide{height:32px;padding:0 10px;border:0;border-radius:10px;background:#f1f1f8;color:#626a7d;font-size:12px;font-weight:600}
#rt-ai-floating .rt-ai-close{display:grid;place-items:center;width:32px;height:32px;padding:0;border:0;border-radius:10px;background:#f1f1f8;color:#626a7d;font-size:21px;line-height:1}
#rt-ai-floating .rt-ai-note{flex:0 0 auto;margin:10px 0 8px;padding:0;color:#7d8797;font-size:11px;line-height:1.3}
#rt-ai-floating .rt-ai-tools{display:flex;flex:0 0 auto;gap:6px;margin:0;padding:0 0 3px;overflow-x:auto;overscroll-behavior:contain;scrollbar-width:none}
#rt-ai-floating .rt-ai-tools::-webkit-scrollbar{display:none}
#rt-ai-floating .rt-ai-tools button{flex:none;min-height:32px;margin:0;padding:6px 10px;border-radius:10px;border:1px solid #e6e3f1;background:#f7f5fb;color:#55546d;font-size:12px;line-height:1.2;white-space:nowrap}
#rt-ai-floating .rt-ai-messages{flex:1 1 0;min-height:24px;height:auto;overflow:auto;overscroll-behavior:contain;margin:7px 0;white-space:pre-wrap;overflow-wrap:anywhere}
#rt-ai-floating .rt-ai-messages:empty:before{content:'Jak mogę Ci pomóc?';display:block;margin:15px 0;color:#a1a8b5;text-align:center;font-size:12px}
#rt-ai-floating .rt-ai-message{margin:6px 0;padding:9px 10px;border-radius:12px;background:#f2f0f9;color:#263047;font-size:13px;line-height:1.4}
#rt-ai-floating .rt-ai-input{display:flex;flex:0 0 auto;gap:8px;align-items:flex-end;margin:0;padding:0;min-width:0;background:none;border:0}
#rt-ai-floating .rt-ai-input textarea{display:block;flex:1 1 0;width:0;min-width:0;max-width:none;height:42px;min-height:42px;max-height:90px;margin:0;padding:10px 12px;resize:none;overflow:auto;outline:none;color:#182338;background:#f6f7fa;border:1px solid #e1e4ec;border-radius:12px;font:14px/20px system-ui,-apple-system,sans-serif;box-shadow:none}
#rt-ai-floating .rt-ai-input textarea:focus{border-color:#9a8bd6;box-shadow:0 0 0 2px #9a8bd62a}
#rt-ai-floating .rt-ai-send,#rt-ai-floating .rt-ai-stop{display:grid;place-items:center;flex:0 0 42px;width:42px;height:42px;margin:0;padding:0;border:0;border-radius:12px;color:white;background:#8069cb;font-size:16px;line-height:1}
#rt-ai-floating .rt-ai-state{flex:0 0 auto;margin:6px 0 0;color:#7d668d;font-size:11px;line-height:1.25}
#rt-ai-floating .rt-ai-state:empty{display:none}
#rt-ai-floating.rt-ai-compact .rt-ai-note,#rt-ai-floating.rt-ai-compact .rt-ai-heading small{display:none}
#rt-ai-floating.rt-ai-compact .rt-ai-tools{margin-top:7px}
`;document.head.appendChild(css);document.body.appendChild(root);
 var dot=root.querySelector('.rt-ai-dot'),panel=root.querySelector('.rt-ai-panel'),msg=root.querySelector('.rt-ai-messages'),input=root.querySelector('textarea'),send=root.querySelector('.rt-ai-send'),stop=root.querySelector('.rt-ai-stop'),status=root.querySelector('.rt-ai-state');
 // Pozycja zapisana jako proporcja zakresu ruchu, bez powiązania z rozmiarem ekranu.
 var posKey='rt-ai-bubble-position-v1',position=null,drag=null,suppressClick=false;
 try{var saved=JSON.parse(localStorage.getItem(posKey)||'null');if(saved&&Number.isFinite(saved.x)&&Number.isFinite(saved.y)&&saved.x>=0&&saved.x<=1&&saved.y>=0&&saved.y<=1)position=saved;}catch(_){}
 function bounds(){var v=window.visualViewport,w=v?v.width:window.innerWidth,h=v?v.height:window.innerHeight;return {left:(v?v.offsetLeft:0)+8,top:(v?v.offsetTop:0)+8,width:Math.max(0,w-dot.offsetWidth-16),height:Math.max(0,h-dot.offsetHeight-16),viewportWidth:w,viewportHeight:h};}
 function clamp(n,min,max){return Math.max(min,Math.min(max,n));}
 function layout(){
  var b=bounds(),p=position||{x:1,y:b.height?clamp((b.height-72)/b.height,0,1):1};
  var x=b.left+p.x*b.width,y=b.top+p.y*b.height;
  root.style.left=Math.round(x)+'px';root.style.top=Math.round(y)+'px';root.style.right='auto';root.style.bottom='auto';
  var above=y-b.top,below=b.top+b.height-y,placeBelow=above<180&&below>above;
  panel.style.bottom=placeBelow?'auto':'55px';panel.style.top=placeBelow?'55px':'auto';
  var panelWidth=Math.min(340,Math.max(0,b.viewportWidth-24)),left=clamp(x-panelWidth+dot.offsetWidth,b.left,b.left+Math.max(0,b.viewportWidth-panelWidth-16));
  panel.style.left=Math.round(left-x)+'px';panel.style.right='auto';
  root.style.setProperty('--rt-ai-available',Math.max(80,Math.floor((placeBelow?below:above)-12))+'px');root.classList.toggle('rt-ai-compact',b.viewportHeight<440);
 }
 function toggle(open){panel.hidden=!open;dot.setAttribute('aria-expanded',String(open));if(!open)input.blur();layout();}
 dot.addEventListener('pointerdown',function(e){if(!e.isPrimary||e.button!==0)return;var r=dot.getBoundingClientRect();drag={id:e.pointerId,startX:e.clientX,startY:e.clientY,left:r.left,top:r.top,moved:false};try{dot.setPointerCapture(e.pointerId)}catch(_){};});
 dot.addEventListener('pointermove',function(e){if(!drag||drag.id!==e.pointerId)return;var dx=e.clientX-drag.startX,dy=e.clientY-drag.startY;if(!drag.moved&&Math.hypot(dx,dy)<8)return;drag.moved=true;e.preventDefault();var b=bounds();position={x:b.width?clamp((drag.left+dx-b.left)/b.width,0,1):0,y:b.height?clamp((drag.top+dy-b.top)/b.height,0,1):0};layout();});
 function finishDrag(e,cancelled){if(!drag||drag.id!==e.pointerId)return;var moved=drag.moved;drag=null;if(moved){suppressClick=true;setTimeout(function(){suppressClick=false},700);if(!cancelled)try{localStorage.setItem(posKey,JSON.stringify(position))}catch(_){};}}
 dot.addEventListener('pointerup',function(e){finishDrag(e,false)});dot.addEventListener('pointercancel',function(e){finishDrag(e,true)});
 window.addEventListener('resize',layout);if(window.visualViewport){window.visualViewport.addEventListener('resize',layout);window.visualViewport.addEventListener('scroll',layout);}input.addEventListener('focus',layout);input.addEventListener('blur',layout);layout();
 function showBubble(){root.hidden=false;localStorage.removeItem('rt-ai-bubble-hidden');}if(localStorage.getItem('rt-ai-bubble-hidden')==='1')root.hidden=true;root.querySelector('.rt-ai-hide').onclick=function(){toggle(false);root.hidden=true;localStorage.setItem('rt-ai-bubble-hidden','1');};dot.onclick=function(e){if(suppressClick){e.preventDefault();suppressClick=false;return;}toggle(panel.hidden)};root.querySelector('.rt-ai-close').onclick=function(){toggle(false)};window.RTAIBubble={show:showBubble,open:function(note){showBubble();toggle(true);if(note)status.textContent=note;}};root.querySelector('.rt-ai-tools').onclick=function(e){var b=e.target.closest('[data-tool]');if(!b)return;var name=b.dataset.tool;toggle(false);if(name==='ideas'&&window.RISE_SOCIAL?.openIdeasAI)window.RISE_SOCIAL.openIdeasAI();else if(name==='creator'&&window.RISE_SOCIAL?.openCreatorAI)window.RISE_SOCIAL.openCreatorAI();else if(name==='game'){if(window.RT_GAME_CREATOR?.openAI)window.RT_GAME_CREATOR.openAI();else{toggle(true);status.textContent='Ładowanie kreatora gier…';var script=document.createElement('script');script.src='rise-games-creator.js';script.onload=function(){if(window.RT_GAME_CREATOR?.openAI){toggle(false);window.RT_GAME_CREATOR.openAI();}else status.textContent='Kreator gier niedostępny.';};script.onerror=function(){status.textContent='Nie udało się wczytać kreatora gier.';};document.head.appendChild(script);}}else {toggle(true);status.textContent='Ta funkcja nie jest jeszcze dostępna.';}};
 function line(who,text){var e=document.createElement('div');e.className='rt-ai-message';e.textContent=who+': '+text;msg.appendChild(e);msg.scrollTop=msg.scrollHeight;}
 stop.onclick=function(){if(controller)controller.abort()};
 send.onclick=async function(){var text=input.value.trim();if(!text||controller)return;try{await window.RTSharedAI.pull();var uid=window.RTSharedAI.getOwner?.();if(uid!==historyOwner){history=[];msg.replaceChildren();historyOwner=uid;}var profile=window.RTSharedAI.getProfile(),id=profile?.active,cfg=profile?.cfg?.[id];if(!id||!cfg){status.textContent='Najpierw ustaw dostawcę w Ustawieniach → API AI · RT ID.';return;}input.value='';line('Ty',text);controller=new AbortController();send.hidden=true;stop.hidden=false;status.textContent='AI przygotowuje odpowiedź…';var messages=[{role:'system',content:'Jesteś asystentem AI aplikacji RT. Odpowiadaj w języku użytkownika. Nie twierdź, że wykonałeś działania, których nie wykonano.'},...history.slice(-10),{role:'user',content:text}];var answer=await window.rtCall(id,cfg,messages,controller.signal);if(!answer)throw Error('empty');history.push({role:'user',content:text},{role:'assistant',content:answer});line('AI',answer);status.textContent='';}catch(e){status.textContent=e?.name==='AbortError'?'Odpowiedź zatrzymana.':'Nie udało się uzyskać odpowiedzi. Sprawdź dostawcę, model i połączenie.';}finally{controller=null;send.hidden=false;stop.hidden=true;}};
})();
