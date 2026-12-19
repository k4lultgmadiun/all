(() => {
  'use strict';
  const API_URL = 'https://script.google.com/macros/s/AKfycbwZTlSkqEx4xMVNIv96optV7ZerR7fmrWg3aHtEuTRaJl6LPAQZZLBt6MQ29vVMriJj3g/exec';
  const SESSION_KEY = 'k3_madiun_user_session_v1';
  const $ = id => document.getElementById(id);
  const session = (() => { try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch(e) { return null; } })();
  function addMessage(text, who, meta) {
    const box = $('chatBox'); const el = document.createElement('div');
    el.className = who === 'user' ? 'user-msg' : 'assistant-msg';
    if (who !== 'user') { const b=document.createElement('b'); b.textContent='AI K3LK'; el.appendChild(b); }
    const p=document.createElement('p'); p.textContent=text; p.style.margin='5px 0 0'; el.appendChild(p);
    if(meta){const m=document.createElement('div');m.className='meta';m.textContent=meta;el.appendChild(m);}
    box.appendChild(el); box.scrollTop=box.scrollHeight; return el;
  }
  async function api(payload) {
    const response = await fetch(API_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(payload)});
    const raw=await response.text(); let data; try{data=JSON.parse(raw);}catch(e){throw new Error('Respons server bukan JSON valid.');}
    return data;
  }
  async function checkStatus(){
    if(!session || !session.token){$('statusBadge').textContent='Belum login';$('providerInfo').textContent='Silakan login melalui aplikasi utama.';$('sendBtn').disabled=true;return;}
    try{const r=await api({action:'ai_status',token:session.token});if(r.status!=='success')throw new Error(r.message||'Gagal membaca status.');
      $('statusBadge').textContent='Gateway terhubung';
      $('providerInfo').textContent='OpenAI: '+(r.openaiConfigured?'siap':'API Key belum diatur')+' · Gemini: '+(r.geminiConfigured?'siap':'API Key belum diatur')+' · Model: '+r.openaiModel+' / '+r.geminiModel;
      if(!r.openaiConfigured&&!r.geminiConfigured){$('sendBtn').disabled=true;addMessage('AI Gateway sudah terhubung, tetapi API Key OpenAI dan Gemini belum dipasang oleh administrator.','assistant');}
    }catch(e){$('statusBadge').textContent='Gateway belum siap';$('providerInfo').textContent=e.message;$('sendBtn').disabled=true;}
  }
  $('messageInput').addEventListener('input',()=>{$('charCount').textContent=$('messageInput').value.length+' / 12000';});
  $('chatForm').addEventListener('submit',async e=>{
    e.preventDefault();const message=$('messageInput').value.trim();if(!message||!session||!session.token)return;
    addMessage(message,'user');$('messageInput').value='';$('charCount').textContent='0 / 12000';$('sendBtn').disabled=true;$('sendBtn').textContent='Memproses…';
    const wait=addMessage('Sedang memproses permintaan…','assistant');wait.classList.add('typing');
    try{const r=await api({action:'ai_chat',token:session.token,message,task:$('taskSelect').value,provider:$('providerSelect').value});wait.remove();if(r.status==='unauthorized')throw new Error('Sesi login berakhir. Silakan login ulang.');if(r.status!=='success')throw new Error(r.message||'AI gagal memproses permintaan.');addMessage(r.answer,'assistant',r.provider.toUpperCase()+' · '+r.model+(r.fallback?' · fallback aktif':''));}
    catch(err){wait.remove();addMessage('Terjadi kendala: '+err.message,'assistant');}
    finally{$('sendBtn').disabled=false;$('sendBtn').textContent='Kirim pertanyaan ↗';$('messageInput').focus();}
  });
  checkStatus();
})();
