
(() => {
  'use strict';

  const $ = id => document.getElementById(id);

  let session = null;
  let currentChatId = null;
  let selectedImageData = '';
  let selectedImageName = '';
  let gatewayReady = false;
  let sending = false;

  // =========================================================
  // PESAN CHAT
  // =========================================================

  function addMessage(text, who, meta, imageUrl) {
    const box = $('chatBox');
    const el = document.createElement('div');

    el.className = who === 'user'
      ? 'ai-user-msg'
      : 'ai-assistant-msg';

    if (who !== 'user') {
      const b = document.createElement('b');
      b.textContent = 'AI K3LK';
      el.appendChild(b);
    }

    if (imageUrl) {
      const img = document.createElement('img');
      img.src = imageUrl;
      img.alt = 'Lampiran gambar';
      img.style.maxWidth = '220px';
      img.style.maxHeight = '180px';
      img.style.display = 'block';
      img.style.marginTop = '8px';
      img.style.borderRadius = '10px';
      el.appendChild(img);
    }

    if (text) {
      const p = document.createElement('p');
      p.textContent = text;
      p.style.margin = '5px 0 0';
      el.appendChild(p);
    }

    if (meta) {
      const m = document.createElement('div');
      m.className = 'ai-meta';
      m.textContent = meta;
      el.appendChild(m);
    }

    box.appendChild(el);
    box.scrollTop = box.scrollHeight;

    return el;
  }

  // =========================================================
  // KONEKSI API
  // =========================================================

  async function api(payload) {
    if (typeof callApi !== 'function') {
      throw new Error('Modul app.js portal belum termuat.');
    }

    return await callApi(payload);
  }

  // =========================================================
  // STATUS GATEWAY
  // =========================================================

  async function checkStatus() {
    if (!session || !session.token) {
      gatewayReady = false;
      $('statusBadge').textContent = 'Belum login';
      $('providerInfo').textContent =
        'Silakan login melalui aplikasi utama.';
      updateSendButton();
      return;
    }

    try {
      const r = await api({ action: 'ai_status' });

      if (!r || r.status !== 'success') {
        throw new Error(r?.message || 'Gagal membaca status gateway.');
      }

      gatewayReady = !!(r.openaiConfigured || r.geminiConfigured);

      $('statusBadge').textContent = gatewayReady
        ? 'Gateway terhubung'
        : 'API belum dikonfigurasi';

      $('providerInfo').textContent =
        'OpenAI: ' + (r.openaiConfigured ? 'siap' : 'belum diatur') +
        ' · Gemini: ' + (r.geminiConfigured ? 'siap' : 'belum diatur') +
        ' · Model: ' + (r.openaiModel || '-') +
        ' / ' + (r.geminiModel || '-');

      if (!gatewayReady) {
        addMessage(
          'AI Gateway terhubung, tetapi API Key OpenAI dan Gemini belum dikonfigurasi.',
          'assistant'
        );
      }

    } catch (e) {
      gatewayReady = false;
      $('statusBadge').textContent = 'Gateway belum siap';
      $('providerInfo').textContent = e.message;
      addMessage('Koneksi AI bermasalah: ' + e.message, 'assistant');
    }

    updateSendButton();
  }

  function updateSendButton() {
    if (!$('sendBtn')) return;

    $('sendBtn').disabled =
      sending || !gatewayReady || !session || !session.token;

    if (!sending) {
      $('sendBtn').textContent = 'Kirim pertanyaan ↗';
    }
  }

  // =========================================================
  // CHAT BARU
  // =========================================================

  async function createNewChat() {
    const r = await api({
      action: 'ai_create_chat',
      title: 'Percakapan baru'
    });

    if (!r || r.status !== 'success' || !r.chatId) {
      throw new Error(r?.message || 'Gagal membuat percakapan baru.');
    }

    currentChatId = r.chatId;

    $('chatBox').innerHTML = '';

    addMessage(
      'Selamat datang. Silakan masukkan pertanyaan atau unggah gambar untuk dianalisis.',
      'assistant'
    );

    clearSelectedImage();

    await loadChatHistory();
  }

  // =========================================================
  // DAFTAR RIWAYAT
  // =========================================================

  async function loadChatHistory() {
    const list = $('chatHistoryList');
    if (!list) return;

    list.textContent = 'Memuat riwayat...';

    const r = await api({ action: 'ai_list_chats' });

    if (!r || r.status !== 'success') {
      throw new Error(r?.message || 'Gagal memuat riwayat chat.');
    }

    list.innerHTML = '';

    const chats = r.chats || [];

    if (!chats.length) {
      list.textContent = 'Belum ada riwayat percakapan.';
      return;
    }

    chats.forEach(chat => {
      const btn = document.createElement('button');

      btn.type = 'button';
      btn.className = 'ai-history-item';
      btn.textContent = chat.title || 'Percakapan';

      if (chat.chatId === currentChatId) {
        btn.classList.add('active');
      }

      btn.addEventListener('click', async () => {
        try {
          await openChat(chat.chatId);
        } catch (e) {
          addMessage('Gagal membuka riwayat: ' + e.message, 'assistant');
        }
      });

      list.appendChild(btn);
    });
  }

  // =========================================================
  // BUKA CHAT LAMA
  // =========================================================

  async function openChat(chatId) {
    const r = await api({
      action: 'ai_get_chat',
      chatId: chatId
    });

    if (!r || r.status !== 'success') {
      throw new Error(r?.message || 'Gagal membuka percakapan.');
    }

    currentChatId = chatId;
    $('chatBox').innerHTML = '';

    const messages = r.messages || [];

    if (!messages.length) {
      addMessage('Belum ada pesan dalam percakapan ini.', 'assistant');
    }

    messages.forEach(msg => {
      const who = msg.role === 'USER' ? 'user' : 'assistant';

      const meta = msg.provider
        ? msg.provider.toUpperCase() + ' · ' + (msg.model || '-')
        : '';

      addMessage(
        msg.message,
        who,
        meta,
        ''
      );
    });

    clearSelectedImage();
    await loadChatHistory();
  }

  // =========================================================
  // KOMPRESI GAMBAR
  // =========================================================

  async function compressImage(file) {
    if (!file || !file.type.startsWith('image/')) {
      throw new Error('File harus berupa gambar.');
    }

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      throw new Error('Gunakan gambar JPG, PNG, atau WebP.');
    }

    const sourceUrl = URL.createObjectURL(file);

    try {
      const img = await new Promise((resolve, reject) => {
        const image = new Image();

        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Gagal membaca gambar.'));

        image.src = sourceUrl;
      });

      const maxDimension = 1600;
      const scale = Math.min(
        1,
        maxDimension / Math.max(img.width, img.height)
      );

      const canvas = document.createElement('canvas');

      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);

      const ctx = canvas.getContext('2d');

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const dataUrl = canvas.toDataURL('image/jpeg', 0.78);

      const approximateBytes =
        Math.ceil((dataUrl.length - dataUrl.indexOf(',') - 1) * 3 / 4);

      if (approximateBytes > 3 * 1024 * 1024) {
        throw new Error('Gambar masih terlalu besar setelah dikompres.');
      }

      return dataUrl;

    } finally {
      URL.revokeObjectURL(sourceUrl);
    }
  }

  async function readSelectedImage(file) {
    if (!file) return;

    selectedImageData = await compressImage(file);
    selectedImageName = file.name.replace(/\.[^.]+$/, '') + '.jpg';

    const preview = $('imagePreview');
    preview.innerHTML = '';

    const img = document.createElement('img');

    img.src = selectedImageData;
    img.alt = 'Pratinjau gambar';
    img.style.maxWidth = '180px';
    img.style.maxHeight = '140px';
    img.style.borderRadius = '10px';

    preview.appendChild(img);

    const remove = document.createElement('button');

    remove.type = 'button';
    remove.className = 'btn btn-sm btn-outline-danger ms-2';
    remove.textContent = 'Hapus gambar';
    remove.addEventListener('click', clearSelectedImage);

    preview.appendChild(remove);
  }

  function clearSelectedImage() {
    selectedImageData = '';
    selectedImageName = '';

    if ($('imageInput')) $('imageInput').value = '';
    if ($('imagePreview')) $('imagePreview').innerHTML = '';
  }

  // =========================================================
  // KIRIM PESAN
  // =========================================================

  async function sendMessage(event) {
    event.preventDefault();

    if (sending) return;

    const message = $('messageInput').value.trim();

    if (!message && !selectedImageData) return;

    if (!session || !session.token || !gatewayReady) {
      addMessage('AI belum siap. Periksa koneksi dan status gateway.', 'assistant');
      return;
    }

    try {
      if (!currentChatId) {
        await createNewChat();
      }
    } catch (e) {
      addMessage('Gagal membuat percakapan: ' + e.message, 'assistant');
      return;
    }

    sending = true;
    updateSendButton();

    const imageForSend = selectedImageData;
    const imageNameForSend = selectedImageName;

    const imagePreviewForChat = imageForSend;

    if (message) {
      addMessage(message, 'user', '', imagePreviewForChat);
    } else {
      addMessage('Mohon analisis gambar ini.', 'user', '', imagePreviewForChat);
    }

    $('messageInput').value = '';
    $('charCount').textContent = '0 / 12000';

    clearSelectedImage();

    const wait = addMessage('Sedang memproses permintaan...', 'assistant');
    wait.classList.add('ai-typing');

    try {
      const r = await api({
        action: 'ai_chat',
        chatId: currentChatId,
        message: message,
        imageData: imageForSend,
        imageName: imageNameForSend,
        task: imageForSend ? 'analisis_foto' : $('taskSelect').value,
        provider: $('providerSelect').value
      });

      if (r?.status === 'unauthorized') {
        throw new Error('Sesi login berakhir. Silakan login ulang.');
      }

      if (r?.status !== 'success') {
        throw new Error(r?.message || 'AI gagal memproses permintaan.');
      }

      wait.remove();

      addMessage(
        r.answer,
        'assistant',
        (r.provider || '').toUpperCase() +
        ' · ' + (r.model || '-') +
        (r.fallback ? ' · fallback aktif' : '')
      );

      if (r.chatId) currentChatId = r.chatId;

      await loadChatHistory();

    } catch (err) {
      wait.remove();

      addMessage(
        'Terjadi kendala: ' + (err.message || String(err)),
        'assistant'
      );

    } finally {
      sending = false;
      updateSendButton();
      $('messageInput').focus();
    }
  }

  // =========================================================
  // INISIALISASI
  // =========================================================

  async function initializePage(user) {
    session = user;

    await checkStatus();

    if (!session || !session.token) return;

    try {
      await createNewChat();
    } catch (e) {
      addMessage('Gagal menyiapkan riwayat chat: ' + e.message, 'assistant');
    }

    updateSendButton();
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (typeof initPage !== 'function') {
      $('statusBadge').textContent = 'Aplikasi belum siap';
      $('providerInfo').textContent =
        'app.js tidak ditemukan. Pastikan halaman ini berada satu folder dengan halaman portal.';

      updateSendButton();
      return;
    }

    initPage('ai-assistant', user => {
      initializePage(user).catch(e => {
        addMessage('Gagal menginisialisasi AI: ' + e.message, 'assistant');
      });
    });
  });

  // =========================================================
  // EVENT INPUT
  // =========================================================

  $('messageInput').addEventListener('input', () => {
    $('charCount').textContent =
      $('messageInput').value.length + ' / 12000';
  });

  $('chatForm').addEventListener('submit', sendMessage);

  if ($('newChatBtn')) {
    $('newChatBtn').addEventListener('click', async () => {
      if (sending) return;

      try {
        await createNewChat();
      } catch (e) {
        addMessage('Gagal membuat chat baru: ' + e.message, 'assistant');
      }
    });
  }

  if ($('imageInput')) {
    $('imageInput').addEventListener('change', async event => {
      try {
        await readSelectedImage(event.target.files[0]);
      } catch (e) {
        clearSelectedImage();
        addMessage(e.message, 'assistant');
      }
    });
  }

})();
