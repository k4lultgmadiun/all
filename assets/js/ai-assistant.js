(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  let session = null;
  function addMessage(text, who, meta) {
    const box=$('chatBox'), el=document.createElement('div');
    el.className=who==='user'?'ai-user-msg':'ai-assistant-msg';
    if(who!=='user'){const b=document.createElement('b');b.textContent='AI K3LK';el.appendChild(b);}
    const p=document.createElement('p');p.textContent=text;p.style.margin='5px 0 0';el.appendChild(p);
    if(meta){const m=document.createElement('div');m.className='ai-meta';m.textContent=meta;el.appendChild(m);}
    box.appendChild(el);box.scrollTop=box.scrollHeight;return el;
  }
  async function api(payload){if(typeof callApi==='function')return await callApi(payload);throw new Error('Modul app.js portal belum termuat.');}
  async function checkStatus(){
    if(!session||!session.token){$('statusBadge').textContent='Belum login';$('providerInfo').textContent='Silakan login melalui aplikasi utama.';$('sendBtn').disabled=true;return;}
    try{const r=await api({action:'ai_status'});if(!r||r.status!=='success')throw new Error(r?.message||'Gagal membaca status gateway.');
      $('statusBadge').textContent='Gateway terhubung';$('providerInfo').textContent='OpenAI: '+(r.openaiConfigured?'siap':'API Key belum diatur')+' · Gemini: '+(r.geminiConfigured?'siap':'API Key belum diatur')+' · Model: '+(r.openaiModel||'-')+' / '+(r.geminiModel||'-');
      if(!r.openaiConfigured&&!r.geminiConfigured){$('sendBtn').disabled=true;addMessage('AI Gateway terhubung, tetapi API Key OpenAI dan Gemini belum dikonfigurasi.','assistant');}
    }catch(e){$('statusBadge').textContent='Gateway belum siap';$('providerInfo').textContent=e.message;$('sendBtn').disabled=true;}
  }
  document.addEventListener('DOMContentLoaded',()=>{if(typeof initPage!=='function'){$('statusBadge').textContent='Aplikasi belum siap';$('providerInfo').textContent='app.js tidak ditemukan. Pastikan halaman ini berada satu folder dengan halaman portal.';$('sendBtn').disabled=true;return;}initPage('ai-assistant',user=>{session=user;checkStatus();});});
  $('messageInput').addEventListener('input',()=>$('charCount').textContent=$('messageInput').value.length+' / 12000');
  $('chatForm').addEventListener('submit',async e=>{e.preventDefault();const message=$('messageInput').value.trim();if(!message||!session||!session.token)return;addMessage(message,'user');$('messageInput').value='';$('charCount').textContent='0 / 12000';$('sendBtn').disabled=true;$('sendBtn').textContent='Memproses…';const wait=addMessage('Sedang memproses permintaan…','assistant');wait.classList.add('ai-typing');try{const r=await api({action:'ai_chat',message,task:$('taskSelect').value,provider:$('providerSelect').value});wait.remove();if(r?.status==='unauthorized')throw new Error('Sesi login berakhir. Silakan login ulang.');if(r?.status!=='success')throw new Error(r?.message||'AI gagal memproses permintaan.');addMessage(r.answer,'assistant',(r.provider||'').toUpperCase()+' · '+(r.model||'-')+(r.fallback?' · fallback aktif':''));}catch(err){wait.remove();addMessage('Terjadi kendala: '+err.message,'assistant');}finally{$('sendBtn').disabled=false;$('sendBtn').textContent='Kirim pertanyaan ↗';$('messageInput').focus();}});
})();
