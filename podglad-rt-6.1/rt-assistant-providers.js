/* RTcode — real provider layer (BYOK).
 * Credentials live only on-device. Each provider is routed to its CORRECT endpoint:
 *  - Anthropic: /v1/messages + anthropic-dangerous-direct-browser-access
 *  - OpenAI / OpenRouter / Custom: OpenAI-compatible /chat/completions (Bearer)
 *  - Google Gemini: NATIVE generativelanguage endpoint with x-goog-api-key
 *        (new AQ. "Auth keys" are REJECTED on the OpenAI-compatible Bearer path)
 *  - Ollama: local /api/chat (no key)
 */
const RT_PROVIDERS = [
  { id:'anthropic', name:'Anthropic — Claude', badge:'A', color:'#d97757', login:true,
    keyHint:'sk-ant-…', defaultModel:'claude-sonnet-5-5',
    models:['claude-sonnet-5-5','claude-opus-5-5','claude-haiku-4-5'],
    validate:k=>/^sk-ant-/.test(k), warn:k=>/^sk-ant-/.test(k)?'':'Klucz Anthropic zwykle zaczyna się od „sk-ant-".' },

  { id:'xai', name:'xAI — Grok', badge:'X', color:'#202124',
    keyHint:'xAI API key', defaultModel:'grok-4', models:[],
    validate:k=>!!k },

  { id:'openai', name:'OpenAI', badge:'O', color:'#111114', login:true,
    keyHint:'sk-… / sk-proj-…', defaultModel:'gpt-4o',
    models:['gpt-4o','gpt-4o-mini','o4-mini'],
    validate:k=>/^sk-/.test(k), warn:k=>/^sk-/.test(k)?'':'Klucz OpenAI zaczyna się od „sk-".' },

  { id:'openrouter', name:'OpenRouter', badge:'R', color:'#2f6bff',
    keyHint:'sk-or-v1-…', defaultModel:'anthropic/claude-sonnet-5.5',
    models:['anthropic/claude-sonnet-5.5','openai/gpt-4o','google/gemini-3.8-flash','meta-llama/llama-3.3-70b-instruct'],
    validate:k=>/^sk-or-/.test(k), warn:k=>/^sk-or-/.test(k)?'':'Klucz OpenRouter zaczyna się od „sk-or-v1-".' },

  { id:'google', name:'Google — Gemini', badge:'G', color:'#1a73e8',
    keyHint:'AQ.… (nowy) lub AIza… (stary)', defaultModel:'gemini-3.8-flash',
    // supported as of Nov 2026 (2.5/2.0 are deprecated/retired)
    models:['gemini-3.8-flash','gemini-4-hydrogen','gemini-3.5-flash-lite','gemini-3.1-pro-preview'],
    // accept BOTH new Auth keys (AQ.) and legacy Standard keys (AIza) — key is opaque
    validate:k=>/^AQ\./.test(k)||/^AIza/.test(k),
    warn:k=>/^AIza/.test(k)?'Uwaga: stary klucz „AIza" będzie odrzucany od września 2026 — utwórz nowy „AQ." w AI Studio.':(/^AQ\./.test(k)?'':'Klucz Gemini zaczyna się od „AQ." (nowy) albo „AIza" (stary).') },

  { id:'ollama', name:'Ollama — local', badge:'◆', color:'#0b0b0c', local:true,
    urlHint:'http://localhost:11434', defaultModel:'llama3.2',
    models:['llama3.2','qwen2.5-coder','deepseek-r1'] },

  { id:'custom', name:'Custom endpoint', badge:'+', color:'#8a8a90', custom:true,
    urlHint:'https://api.example.com/v1', keyHint:'API key', defaultModel:'gpt-4o', models:[] },
];
const RT_PROV = Object.fromEntries(RT_PROVIDERS.map(p=>[p.id,p]));

async function _json(res){ try{ return await res.json(); }catch(e){ if(e&&e.name==='AbortError')throw e; return {}; } }
function _err(res, data){
  const m = (data && (data.error?.message || data.error || data.message)) || res.statusText;
  const e = new Error(`HTTP ${res.status}${m?` — ${m}`:''}`); e.status = res.status; return e;
}

function rtAttachmentParts(message, provider){
 const files=message.attachments||[]; if(!files.length)return message.content;
 if(message.role!=='user')throw Error('Obraz musi być załączony do wiadomości użytkownika.');
 if(provider==='anthropic')return [{type:'text',text:message.content},...files.map(f=>({type:f.kind==='pdf'?'document':'image',source:{type:'base64',media_type:f.type,data:f.data.split(',')[1]}}))];
 if(provider==='google')return [{text:message.content},...files.map(f=>({inline_data:{mime_type:f.type,data:f.data.split(',')[1]}}))];
 return [{type:'text',text:message.content},...files.map(f=>f.kind==='pdf'?({type:'file',file:{filename:f.name,file_data:f.data}}):({type:'image_url',image_url:{url:f.data}}))];
}
async function callAnthropic(cfg, messages, signal){
  const system = messages.filter(m=>m.role==='system').map(m=>m.content).join('\n') || undefined;
  const msgs = messages.filter(m=>m.role!=='system').map(m=>({role:m.role, content:rtAttachmentParts(m,'anthropic')}));
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method:'POST', signal,
    headers:{ 'content-type':'application/json', 'x-api-key':cfg.key,
      'anthropic-version':'2023-06-01', 'anthropic-dangerous-direct-browser-access':'true' },
    body:JSON.stringify({ model:cfg.model, max_tokens:1024, system, messages:msgs })
  });
  const data = await _json(res); if(!res.ok) throw _err(res,data);
  return (data.content||[]).filter(b=>b.type==='text').map(b=>b.text).join('');
}

async function callOpenAICompat(id, cfg, messages, signal){
  const base = id==='xai' ? 'https://api.x.ai/v1'
            : id==='openai' ? 'https://api.openai.com/v1'
            : id==='openrouter' ? 'https://openrouter.ai/api/v1'
            : (cfg.url||'').replace(/\/+$/,'');
  const headers = { 'content-type':'application/json', 'Authorization':`Bearer ${cfg.key}` };
  if(id==='openrouter'){ headers['HTTP-Referer']='https://rtcode.app'; headers['X-Title']='RTcode'; }
  const res = await fetch(base+'/chat/completions', {
    method:'POST', headers, signal,
    body:JSON.stringify({ model:cfg.model, messages:messages.map(m=>({role:m.role,content:rtAttachmentParts(m,id)})) })
  });
  const data = await _json(res); if(!res.ok) throw _err(res,data);
  return data.choices?.[0]?.message?.content || '';
}

async function callGoogle(cfg, messages, signal){
  const sys = messages.filter(m=>m.role==='system').map(m=>m.content).join('\n');
  const contents = messages.filter(m=>m.role!=='system').map(m=>({
    role: m.role==='assistant' ? 'model' : 'user', parts: m.attachments?.length ? rtAttachmentParts(m,'google') : [{text:m.content}] }));
  const body = { contents };
  if(sys) body.systemInstruction = { parts:[{text:sys}] };
  // x-goog-api-key header works for BOTH AQ. and AIza keys (native endpoint)
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${cfg.model}:generateContent`;
  const res = await fetch(url, {
    method:'POST', signal, headers:{ 'content-type':'application/json', 'x-goog-api-key':cfg.key },
    body:JSON.stringify(body)
  });
  const data = await _json(res); if(!res.ok) throw _err(res,data);
  return (data.candidates?.[0]?.content?.parts||[]).map(p=>p.text).join('');
}

async function callOllama(cfg, messages, signal){
  const base = (cfg.url||'http://localhost:11434').replace(/\/+$/,'');
  const res = await fetch(base+'/api/chat', {
    method:'POST', signal, headers:{'content-type':'application/json'},
    body:JSON.stringify({ model:cfg.model, messages:messages.map(m=>({role:m.role,content:m.content})), stream:false })
  });
  const data = await _json(res); if(!res.ok) throw _err(res,data);
  return data.message?.content || '';
}

async function callOpenAIResponses(cfg,messages,signal){
  const input=messages.map(m=>m.attachments?.length?({role:m.role,content:[{type:'input_text',text:m.content},...m.attachments.map(f=>f.kind==='image'?{type:'input_image',image_url:f.data}:{type:'input_file',filename:f.name,file_data:f.data})]}):({role:m.role,content:m.content}));
  const res=await fetch('https://api.openai.com/v1/responses',{method:'POST',signal,headers:{'content-type':'application/json','Authorization':`Bearer ${cfg.key}`},body:JSON.stringify({model:cfg.model,input})});
  const data=await _json(res);if(!res.ok)throw _err(res,data);
  return (data.output||[]).flatMap(item=>(item.content||[]).filter(part=>part.type==='output_text').map(part=>part.text)).join('');
}
async function rtCall(id, cfg, messages, signal){
  if(id==='openai' && messages.some(m=>(m.attachments||[]).some(f=>f.kind==='document'))) return callOpenAIResponses(cfg,messages,signal);
  if(id==='anthropic') return callAnthropic(cfg, messages, signal);
  if(id==='google')    return callGoogle(cfg, messages, signal);
  if(id==='ollama')    return callOllama(cfg, messages, signal);
  return callOpenAICompat(id, cfg, messages, signal); // openai, openrouter, custom
}

window.RT_PROVIDERS = RT_PROVIDERS;
window.RT_PROV = RT_PROV;
window.rtCall = rtCall;

// A model listing proves account access only, not tool, voice, phone or device capabilities.
async function rtCheckModelAccess(id,cfg){
  if(id!=='xai') return {status:'unknown',message:'Automatyczne sprawdzanie tego dostawcy nie jest jeszcze obsługiwane.'};
  if(!cfg || !cfg.key || !cfg.model) return {status:'unknown',message:'Najpierw podaj klucz i model xAI.'};
  const res=await fetch('https://api.x.ai/v1/models',{headers:{'Authorization':'Bearer '+cfg.key}});
  const data=await _json(res); if(!res.ok) throw _err(res,data);
  if(!Array.isArray(data.data)) return {status:'unknown',message:'API nie zwróciło rozpoznanej listy modeli.'};
  const found=data.data.some(m=>m && m.id===cfg.model);
  return {status:found?'available':'not_listed',message:found?'Model widoczny dla tego klucza. Nie potwierdza to funkcji agentowych ani Live.':'Model nie występuje na liście dostępnej dla tego klucza; sprawdź nazwę i dostęp.'};
}
window.rtCheckModelAccess=rtCheckModelAccess;
