const chatListEl = document.getElementById('chatList');
const conversationEl = document.getElementById('conversation');
const convNameEl = document.getElementById('convName');
const convJidEl = document.getElementById('convJid');
const refreshBtn = document.getElementById('refreshBtn');
const chatIdInput = document.getElementById('chatId');
const bodyInput = document.getElementById('body');
const sendBtn = document.getElementById('sendBtn');
const statusEl = document.getElementById('status');
const replyPreviewEl = document.getElementById('replyPreview');
const replyPreviewLabelEl = document.getElementById('replyPreviewLabel');
const replyPreviewBodyEl = document.getElementById('replyPreviewBody');
const replyPreviewCloseBtn = document.getElementById('replyPreviewClose');
const fabCompose = document.getElementById('fabCompose');
const composeOverlay = document.getElementById('composeOverlay');
const composeClose = document.getElementById('composeClose');
const composeChatIdInput = document.getElementById('composeChatId');
const composeBodyInput = document.getElementById('composeBody');
const composeMediaInput = document.getElementById('composeMedia');
const composeSendBtn = document.getElementById('composeSend');
const tabAllBtn = document.getElementById('tabAll');
const tabStatusesBtn = document.getElementById('tabStatuses');
const statusPageBtn = document.getElementById('statusPageBtn');

let latestMessages = [];
let currentChatId = null;
const chatLastSeen = {};
let latestTsCursor = null;
let currentReplyToId = null;
let activeTab = 'all'; // 'all' | 'statuses'

function formatTs(ts) {
  try {
    const d = new Date(ts * 1000);
    return d.toLocaleString();
  } catch (e) {
    return String(ts || '');
  }
}

function renderChats(list) {
  const chatsMap = new Map();

  list.forEach((m) => {
    if (!m.chatId) return;

    const isStatus = m.from === 'status@broadcast';

    if (activeTab === 'statuses') {
      if (!isStatus) return;

      const statusChatId = 'status@broadcast';
      const existing = chatsMap.get(statusChatId) || {
        chatId: statusChatId,
        chatName: 'Statuses',
        isGroup: false,
        lastBody: '',
        lastTs: 0,
      };

      const ts = m.timestamp || 0;
      if (ts >= existing.lastTs) {
        existing.lastBody = m.body || '';
        existing.lastTs = ts;
      }

      chatsMap.set(statusChatId, existing);
      return;
    }

    const existing = chatsMap.get(m.chatId) || {
      chatId: m.chatId,
      chatName: m.chatName || m.from || m.chatId,
      isGroup: !!m.isGroup,
      lastBody: '',
      lastTs: 0,
    };
    const ts = m.timestamp || 0;
    if (ts >= existing.lastTs) {
      existing.lastBody = m.body || '';
      existing.lastTs = ts;
    }
    if (!existing.chatName && (m.chatName || m.from)) {
      existing.chatName = m.chatName || m.from;
    }
    chatsMap.set(m.chatId, existing);
  });

  const chats = Array.from(chatsMap.values()).sort(
    (a, b) => b.lastTs - a.lastTs,
  );

  chatListEl.innerHTML = '';
  chats.forEach((chat) => {
    const row = document.createElement('div');
    row.className = 'message-row';
    row.dataset.chatId = chat.chatId;

    const name = chat.chatName || chat.chatId;
    const ts = chat.lastTs ? formatTs(chat.lastTs) : '';
    const lastSeen = chatLastSeen[chat.chatId] || 0;
    const unread = latestMessages.filter(
      (m) =>
        m.chatId === chat.chatId &&
        !m.fromMe &&
        (m.timestamp || 0) > lastSeen,
    ).length;
    const badgeClass = chat.isGroup
      ? 'badge badge-group'
      : 'badge badge-direct';
    const badgeLabel = chat.isGroup ? 'Group' : 'Chat';

    row.innerHTML =
      '<div class="message-header-line">' +
      '<span class="message-name">' + name + '</span>' +
      '<span class="' + badgeClass + '">' + badgeLabel + '</span>' +
      '</div>' +
      '<div class="message-meta">' +
      chat.chatId + (ts ? ' • ' + ts : '') +
      (unread > 0
        ? ' <span class="unread-badge">' + unread + '</span>'
        : '') +
      '</div>' +
      '<div class="message-body">' + (chat.lastBody || '') + '</div>';

    if (chat.chatId === currentChatId) {
      row.classList.add('selected');
    }

    row.addEventListener('click', () => {
      currentChatId = chat.chatId;
      chatLastSeen[chat.chatId] = Math.floor(Date.now() / 1000);
      document
        .querySelectorAll('.message-row.selected')
        .forEach((el) => el.classList.remove('selected'));
      row.classList.add('selected');

      chatIdInput.value = chat.chatId;
      if (!bodyInput.value) {
        bodyInput.value = '';
      }

      renderConversation(currentChatId, latestMessages);
    });

    chatListEl.appendChild(row);
  });
}

function renderConversation(chatId, list) {
  conversationEl.innerHTML = '';

  if (!chatId) {
    convNameEl.textContent = 'Select a chat';
    convJidEl.textContent = '';
    return;
  }

  const msgs = list
    .filter((m) => {
      if (activeTab === 'statuses') {
        return m.from === 'status@broadcast';
      }
      return m.chatId === chatId;
    })
    .sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));

  if (!msgs.length) {
    convNameEl.textContent = 'Select a chat';
    convJidEl.textContent = chatId;
    return;
  }

  const meta = msgs[0];
  convNameEl.textContent = meta.chatName || meta.from || chatId;
  convJidEl.textContent = meta.from || chatId;

  msgs.forEach((m) => {
    const row = document.createElement('div');
    row.className = 'bubble-row';
    const bubble = document.createElement('div');
    const isOutgoing = !!m.fromMe;
    bubble.className =
      'bubble ' + (isOutgoing ? 'bubble-outgoing' : 'bubble-incoming');

    // Allow selecting this message as a reply target
    if (m.id) {
      row.dataset.messageId = m.id;
      row.addEventListener('click', (ev) => {
        ev.stopPropagation();
        currentReplyToId = m.id;
        replyPreviewLabelEl.textContent = isOutgoing ? 'You' : 'Replying to message';

        let previewText = m.body || '';
        if (!previewText && m.hasMedia) {
          previewText = '[' + (m.mediaType || 'media') + ']';
        }
        replyPreviewBodyEl.textContent = previewText || '(no text)';
        replyPreviewEl.classList.remove('hidden');
      });
    }

    if (meta.isGroup && !isOutgoing && m.author) {
      const senderLine = document.createElement('div');
      senderLine.className = 'bubble-sender';
      const short = String(m.author).split('@')[0];
      senderLine.textContent = '@' + short;
      bubble.appendChild(senderLine);
    }

    // If this message is itself a reply, show a small quoted snippet
    if (m.quotedId) {
      const quotedLine = document.createElement('div');
      quotedLine.className = 'bubble-meta';
      const snippet = (m.quotedBody || '').slice(0, 80);
      quotedLine.textContent = '↪ ' + (snippet || '(no text)');
      bubble.appendChild(quotedLine);
    }

    // Image thumbnail, if available
    if (m.mediaDataUrl) {
      const img = document.createElement('img');
      img.src = m.mediaDataUrl;
      img.alt = '';
      img.className = 'bubble-image';
      const kind = (m.mediaType || '').toLowerCase();
      if (kind === 'sticker') {
        img.classList.add('sticker-img');
      }
      bubble.appendChild(img);
    }

    const textLine = document.createElement('div');
    let text = m.body || '';
    if (!text && !m.mediaDataUrl && m.hasMedia) {
      const kind = (m.mediaType || '').toLowerCase();
      let label = 'Media';
      if (kind === 'image') label = 'Photo';
      else if (kind === 'sticker') label = 'Sticker';
      else if (kind === 'video') label = 'Video';
      else if (kind === 'audio' || kind === 'ptt') label = 'Audio';
      else if (kind === 'document') label = 'Document';
      text = '[' + label + ']';
    }
    textLine.textContent = text;
    bubble.appendChild(textLine);

    row.appendChild(bubble);
    conversationEl.appendChild(row);
  });

  conversationEl.scrollTop = conversationEl.scrollHeight;
}

function setActiveTab(tab) {
  if (tab !== 'all' && tab !== 'statuses') return;

  activeTab = tab;

  if (tabAllBtn) {
    if (tab === 'all') tabAllBtn.classList.add('tab-active');
    else tabAllBtn.classList.remove('tab-active');
  }
  if (tabStatusesBtn) {
    if (tab === 'statuses') tabStatusesBtn.classList.add('tab-active');
    else tabStatusesBtn.classList.remove('tab-active');
  }

  if (activeTab === 'statuses') {
    const hasStatus = latestMessages.some((m) => m.from === 'status@broadcast');
    currentChatId = hasStatus ? 'status@broadcast' : null;
  } else {
    if (currentChatId === 'status@broadcast') {
      currentChatId = null;
    }
    if (!currentChatId && latestMessages.length) {
      currentChatId = latestMessages[latestMessages.length - 1].chatId || null;
    }
  }

  renderChats(latestMessages);

  if (currentChatId) {
    renderConversation(currentChatId, latestMessages);
  } else {
    renderConversation(null, latestMessages);
  }
}

async function loadMessages(fullReload = false) {
  try {
    if (fullReload) {
      refreshBtn.disabled = true;
    }

    let url = '/api/messages';
    if (!fullReload && latestTsCursor != null) {
      const params = new URLSearchParams();
      params.set('since', String(latestTsCursor));
      url += '?' + params.toString();
    }

    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();

    const newMessages = data.messages || [];
    const latestTs = data.latestTs != null ? Number(data.latestTs) : null;

    if (fullReload) {
      latestMessages = newMessages;
    } else if (newMessages.length) {
      latestMessages = latestMessages.concat(newMessages);
    }

    if (latestTs != null && !Number.isNaN(latestTs)) {
      latestTsCursor = latestTs;
    }

    if (fullReload || newMessages.length) {
      setActiveTab(activeTab);
    }
  } catch (e) {
    console.error('Failed to load messages', e);
  } finally {
    if (fullReload) {
      refreshBtn.disabled = false;
    }
  }
}

async function sendReply() {
  const rawChatId = chatIdInput.value.trim();
  const body = bodyInput.value.trim();
  if (!rawChatId || !body) {
    statusEl.textContent = 'chatId and message are required.';
    statusEl.className = 'status err';
    return;
  }

  let chatId = rawChatId;
  if (!chatId.includes('@')) {
    const digits = chatId.replace(/\D/g, '');
    if (digits) {
      chatId = digits + '@c.us';
    }
  }
  try {
    sendBtn.disabled = true;
    statusEl.textContent = 'Sending...';
    statusEl.className = 'status';
    const payload = { chatId, body };
    if (currentReplyToId) {
      payload.replyToId = currentReplyToId;
    }
    const res = await fetch('/api/reply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.ok === false) {
      throw new Error(data.error || 'Request failed');
    }
    statusEl.textContent = 'Reply sent.';
    statusEl.className = 'status ok';
    bodyInput.value = '';
    currentReplyToId = null;
    replyPreviewEl.classList.add('hidden');
    loadMessages(true);
  } catch (e) {
    console.error('Failed to send reply', e);
    statusEl.textContent = 'Failed to send reply.';
    statusEl.className = 'status err';
  } finally {
    sendBtn.disabled = false;
  }
}

sendBtn.addEventListener('click', sendReply);

if (replyPreviewCloseBtn) {
  replyPreviewCloseBtn.addEventListener('click', () => {
    currentReplyToId = null;
    replyPreviewEl.classList.add('hidden');
  });
}

fabCompose.addEventListener('click', () => {
  composeOverlay.classList.remove('hidden');
  composeChatIdInput.value = '';
  composeBodyInput.value = '';
  composeMediaInput.value = '';
});

composeClose.addEventListener('click', () => {
  composeOverlay.classList.add('hidden');
});

async function sendCompose() {
  const rawChatId = composeChatIdInput.value.trim();
  const body = composeBodyInput.value.trim();
  const mediaUrl = composeMediaInput.value.trim();

  if (!rawChatId || (!body && !mediaUrl)) {
    return;
  }

  let chatId = rawChatId;
  if (!chatId.includes('@')) {
    const digits = chatId.replace(/\D/g, '');
    if (digits) {
      chatId = digits + '@c.us';
    }
  }

  try {
    composeSendBtn.disabled = true;
    const res = await fetch('/api/reply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chatId, body, mediaUrl }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.ok === false) {
      throw new Error(data.error || 'Request failed');
    }
    composeOverlay.classList.add('hidden');
    loadMessages(true);
  } catch (e) {
    console.error('Failed to send composed message', e);
  } finally {
    composeSendBtn.disabled = false;
  }
}

composeSendBtn.addEventListener('click', sendCompose);

refreshBtn.addEventListener('click', () => loadMessages(true));

if (statusPageBtn) {
  statusPageBtn.addEventListener('click', () => {
    window.location.href = '/status';
  });
}

if (tabAllBtn) {
  tabAllBtn.addEventListener('click', () => setActiveTab('all'));
}

if (tabStatusesBtn) {
  tabStatusesBtn.addEventListener('click', () => setActiveTab('statuses'));
}

loadMessages(true);
setInterval(() => loadMessages(false), 3000);
