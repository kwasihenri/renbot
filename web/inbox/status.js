const statusContactListEl = document.getElementById('statusContactList');
const statusConversationEl = document.getElementById('statusConversation');
const statusConvNameEl = document.getElementById('statusConvName');
const statusConvMetaEl = document.getElementById('statusConvMeta');
const statusSearchInput = document.getElementById('statusSearch');

let statusContacts = [];
let filteredContacts = [];
let currentStatusAuthor = null;

function formatTs(ts) {
  try {
    const d = new Date(ts * 1000);
    return d.toLocaleString();
  } catch (e) {
    return String(ts || '');
  }
}

function renderStatusContacts(list) {
  statusContactListEl.innerHTML = '';

  list.forEach((c) => {
    const row = document.createElement('div');
    row.className = 'message-row';
    row.dataset.author = c.author;

    const lastItem = c.items && c.items.length ? c.items[c.items.length - 1] : null;
    const lastTs = c.lastTs || (lastItem && lastItem.timestamp) || 0;

    const title = c.displayName || c.label || c.author || 'Unknown';
    const subtitle = lastTs ? formatTs(lastTs) : '';

    row.innerHTML =
      '<div class="message-header-line">' +
      '<span class="message-name">' + title + '</span>' +
      '</div>' +
      '<div class="message-meta">' + subtitle + '</div>';

    if (c.author === currentStatusAuthor) {
      row.classList.add('selected');
    }

    row.addEventListener('click', () => {
      currentStatusAuthor = c.author;
      document
        .querySelectorAll('#statusContactList .message-row.selected')
        .forEach((el) => el.classList.remove('selected'));
      row.classList.add('selected');
      renderStatusConversation(c);
    });

    statusContactListEl.appendChild(row);
  });
}

function renderStatusConversation(contact) {
  statusConversationEl.innerHTML = '';

  if (!contact) {
    statusConvNameEl.textContent = 'Select a contact';
    statusConvMetaEl.textContent = '';
    return;
  }

  statusConvNameEl.textContent = contact.label || contact.author || 'Unknown';
  statusConvMetaEl.textContent = contact.displayName || contact.author || '';

  const items = (contact.items || []).slice().sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));

  items.forEach((item) => {
    const row = document.createElement('div');
    row.className = 'bubble-row';

    const bubble = document.createElement('div');
    bubble.className = 'bubble bubble-incoming';

    if (item.mediaDataUrl) {
      const img = document.createElement('img');
      img.src = item.mediaDataUrl;
      img.alt = '';
      img.className = 'bubble-image';
      bubble.appendChild(img);
    }

    const textLine = document.createElement('div');
    let text = item.body || '';
    if (!text && !item.mediaDataUrl) {
      const kind = (item.mediaType || '').toLowerCase();
      let label = 'Status';
      if (kind === 'image') label = 'Photo';
      else if (kind === 'sticker') label = 'Sticker';
      else if (kind === 'video') label = 'Video';
      else if (kind === 'audio' || kind === 'ptt') label = 'Audio';
      else if (kind === 'document') label = 'Document';
      text = '[' + label + ']';
    }
    textLine.textContent = text;
    bubble.appendChild(textLine);

    const metaLine = document.createElement('div');
    metaLine.className = 'bubble-meta';
    metaLine.textContent = formatTs(item.timestamp || 0);
    bubble.appendChild(metaLine);

    row.appendChild(bubble);
    statusConversationEl.appendChild(row);
  });

  statusConversationEl.scrollTop = statusConversationEl.scrollHeight;
}

async function loadStatuses() {
  try {
    const res = await fetch('/api/statuses');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    statusContacts = data.contacts || [];
    applyStatusFilter();
  } catch (e) {
    console.error('Failed to load statuses', e);
  }
}

function applyStatusFilter() {
  const q = (statusSearchInput.value || '').toLowerCase();
  if (!q) {
    filteredContacts = statusContacts.slice();
  } else {
    filteredContacts = statusContacts.filter((c) => {
      const label = (c.displayName || c.label || c.author || 'unknown').toLowerCase();
      return label.includes(q);
    });
  }

  renderStatusContacts(filteredContacts);

  if (currentStatusAuthor) {
    const existing = filteredContacts.find((c) => c.author === currentStatusAuthor);
    renderStatusConversation(existing || null);
  } else if (filteredContacts.length) {
    const first = filteredContacts[0];
    currentStatusAuthor = first.author;
    renderStatusContacts(filteredContacts);
    renderStatusConversation(first);
  } else {
    renderStatusConversation(null);
  }
}

if (statusSearchInput) {
  statusSearchInput.addEventListener('input', applyStatusFilter);
}

loadStatuses();
setInterval(loadStatuses, 15000);
