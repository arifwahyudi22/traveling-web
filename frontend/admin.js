const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const API_BASE = (window.ASTERIA_API_BASE || '/api').replace(/\/$/, '');

const API = {
  summary: `${API_BASE}/admin/summary`,
  bookings: `${API_BASE}/bookings`,
  chatSessions: `${API_BASE}/chat/sessions`,
};

const state = {
  activeChatId: null,
  bookingStatus: 'all',
  bookingSearch: '',
};

const toast = document.createElement('div');
toast.className = 'lead-toast';
document.body.appendChild(toast);

let toastTimer = null;
function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
}

async function getJson(url) {
  try {
    const response = await fetch(url);
    const data = await response.json().catch(() => ({}));
    return { ok: response.ok, data };
  } catch (error) {
    return { ok: false, error };
  }
}

async function sendJson(url, method, payload) {
  try {
    const response = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload || {}),
    });
    const data = await response.json().catch(() => ({}));
    return { ok: response.ok, data };
  } catch (error) {
    return { ok: false, error };
  }
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
}

function normalizeStatus(status) {
  const text = String(status || 'new').toLowerCase();
  if (text === 'in progress') return 'in_progress';
  return text;
}

async function loadSummary() {
  const result = await getJson(API.summary);
  if (!result.ok) return;
  const totals = result.data?.totals || {};
  const bookingByStatus = result.data?.bookingByStatus || {};

  $('#sumBookings').textContent = String(totals.bookings || 0);
  $('#sumBookingNew').textContent = String(bookingByStatus.new || 0);
  $('#sumOpenChats').textContent = String(totals.openChats || 0);
  $('#sumLeads').textContent = String(totals.leads || 0);
}

function bookingRowTemplate(item) {
  return `
    <tr data-id="${item.id}">
      <td>${formatDate(item.createdAt)}</td>
      <td>
        <strong>${item.customerName || '-'}</strong>
        <p>${item.travelDate || '-'}</p>
      </td>
      <td>
        <strong>${item.packageName || '-'}</strong>
        <p>${item.bookingType || '-'}</p>
      </td>
      <td>${item.whatsapp || '-'}</td>
      <td>
        <select class="admin-status-select">
          <option value="new" ${normalizeStatus(item.status) === 'new' ? 'selected' : ''}>New</option>
          <option value="in_progress" ${normalizeStatus(item.status) === 'in_progress' ? 'selected' : ''}>In Progress</option>
          <option value="confirmed" ${normalizeStatus(item.status) === 'confirmed' ? 'selected' : ''}>Confirmed</option>
          <option value="cancelled" ${normalizeStatus(item.status) === 'cancelled' ? 'selected' : ''}>Cancelled</option>
        </select>
      </td>
      <td>
        <button class="btn btn-primary btn-mini admin-save-booking" type="button">Simpan</button>
      </td>
    </tr>
  `;
}

async function loadBookings() {
  const url = new URL(API.bookings, window.location.origin);
  if (state.bookingStatus && state.bookingStatus !== 'all') url.searchParams.set('status', state.bookingStatus);
  if (state.bookingSearch) url.searchParams.set('search', state.bookingSearch);
  url.searchParams.set('limit', '150');

  const result = await getJson(url.toString());
  const body = $('#bookingTableBody');
  if (!body) return;

  if (!result.ok) {
    body.innerHTML = '<tr><td colspan="6">Gagal memuat data booking.</td></tr>';
    return;
  }

  const items = Array.isArray(result.data?.items) ? result.data.items : [];
  if (!items.length) {
    body.innerHTML = '<tr><td colspan="6">Belum ada booking masuk.</td></tr>';
    return;
  }

  body.innerHTML = items.map(bookingRowTemplate).join('');
}

async function updateBookingStatus(row) {
  const bookingId = row.getAttribute('data-id');
  const status = $('.admin-status-select', row)?.value || 'new';
  if (!bookingId) return;

  const result = await sendJson(`${API.bookings}/${bookingId}`, 'PATCH', { status });
  if (!result.ok) {
    showToast('Gagal update status booking.');
    return;
  }

  showToast('Status booking berhasil diperbarui.');
  loadSummary();
}

function chatSessionTemplate(item, active) {
  return `
    <button class="chat-session-item ${active ? 'active' : ''}" type="button" data-chat-id="${item.id}">
      <strong>${item.customerName || 'Guest'}</strong>
      <span>${item.whatsapp || '-'}</span>
      <p>${item.lastMessage || '-'}</p>
      <small>${formatDate(item.updatedAt)}</small>
    </button>
  `;
}

function chatMessageTemplate(message) {
  const sender = String(message.sender || 'system').toLowerCase();
  const senderLabel = sender === 'admin' ? 'Admin' : sender === 'customer' ? 'Customer' : 'System';
  return `
    <article class="chat-bubble ${sender}">
      <p>${message.text || ''}</p>
      <span>${senderLabel} • ${formatDate(message.createdAt)}</span>
    </article>
  `;
}

async function loadChatSessions() {
  const result = await getJson(`${API.chatSessions}?limit=100`);
  const list = $('#chatSessionList');
  if (!list) return;

  if (!result.ok) {
    list.innerHTML = '<p class="chat-empty">Gagal memuat sesi chat.</p>';
    return;
  }

  const items = Array.isArray(result.data?.items) ? result.data.items : [];
  if (!items.length) {
    list.innerHTML = '<p class="chat-empty">Belum ada chat customer.</p>';
    state.activeChatId = null;
    renderChatMessages([], null);
    return;
  }

  if (!state.activeChatId) state.activeChatId = items[0].id;
  if (!items.find((item) => item.id === state.activeChatId)) state.activeChatId = items[0].id;

  list.innerHTML = items.map((item) => chatSessionTemplate(item, item.id === state.activeChatId)).join('');
  const active = items.find((item) => item.id === state.activeChatId) || null;
  await loadChatMessages(active);
}

function renderChatMessages(messages, session) {
  const head = $('#chatConversationHead');
  const body = $('#chatConversationBody');
  const reply = $('#chatReplyInput');
  if (!head || !body || !reply) return;

  if (!session) {
    head.innerHTML = '<h3>Pilih sesi chat customer</h3><p>Daftar chat akan terus diperbarui otomatis.</p>';
    body.innerHTML = '<p class="chat-empty">Belum ada percakapan dipilih.</p>';
    reply.disabled = true;
    return;
  }

  head.innerHTML = `<h3>${session.customerName} (${session.whatsapp})</h3><p>Status: ${session.status} • Update terakhir: ${formatDate(session.updatedAt)}</p>`;
  body.innerHTML = messages.length
    ? messages.map(chatMessageTemplate).join('')
    : '<p class="chat-empty">Belum ada pesan.</p>';
  body.scrollTop = body.scrollHeight;
  reply.disabled = false;
}

async function loadChatMessages(session) {
  if (!session?.id) return renderChatMessages([], null);

  const result = await getJson(`${API.chatSessions}/${session.id}/messages`);
  if (!result.ok) {
    renderChatMessages([], session);
    return;
  }

  const messages = Array.isArray(result.data?.messages) ? result.data.messages : [];
  renderChatMessages(messages, result.data?.session || session);
}

async function sendAdminReply(text) {
  if (!state.activeChatId || !text) return;

  const result = await sendJson(`${API.chatSessions}/${state.activeChatId}/messages`, 'POST', {
    sender: 'admin',
    text,
  });

  if (!result.ok) {
    showToast('Balasan admin gagal dikirim.');
    return;
  }

  await loadChatSessions();
}

function bindEvents() {
  $('#mobileToggle')?.addEventListener('click', () => {
    const mobileMenu = $('#mobileMenu');
    if (!mobileMenu) return;
    if (mobileMenu.hasAttribute('hidden')) mobileMenu.removeAttribute('hidden');
    else mobileMenu.setAttribute('hidden', '');
  });

  $('#adminRefresh')?.addEventListener('click', async () => {
    await Promise.all([loadSummary(), loadBookings(), loadChatSessions()]);
    showToast('Data admin diperbarui.');
  });

  $('#bookingStatusFilter')?.addEventListener('change', (event) => {
    state.bookingStatus = event.target.value || 'all';
    loadBookings();
  });

  $('#bookingSearch')?.addEventListener('input', (event) => {
    state.bookingSearch = String(event.target.value || '').trim();
  });

  $('#bookingReload')?.addEventListener('click', () => loadBookings());

  $('#bookingTableBody')?.addEventListener('click', (event) => {
    const button = event.target.closest('.admin-save-booking');
    if (!button) return;
    const row = button.closest('tr');
    if (!row) return;
    updateBookingStatus(row);
  });

  $('#chatSessionList')?.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-chat-id]');
    if (!button) return;
    state.activeChatId = button.getAttribute('data-chat-id');
    await loadChatSessions();
  });

  $('#chatReplyForm')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const input = $('#chatReplyInput');
    const text = String(input?.value || '').trim();
    if (!text) return;
    input.value = '';
    await sendAdminReply(text);
  });
}

async function init() {
  bindEvents();
  await Promise.all([loadSummary(), loadBookings(), loadChatSessions()]);

  setInterval(() => {
    loadSummary();
    loadBookings();
    loadChatSessions();
  }, 9000);
}

init();
