const statusContactListEl = document.getElementById('statusContactList');
const statusConversationEl = document.getElementById('statusConversation');
const statusConvNameEl = document.getElementById('statusConvName');
const statusConvMetaEl = document.getElementById('statusConvMeta');
const statusSearchInput = document.getElementById('statusSearch');

let statusContacts = [];
let filteredContacts = [];
let currentStatusAuthor = null;
let currentStatusIndex = 0;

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
      currentStatusIndex = 0;
      document
        .querySelectorAll('#statusContactList .message-row.selected')
        .forEach((el) => el.classList.remove('selected'));
      row.classList.add('selected');
      renderStatusConversation(c, currentStatusIndex);
    });

    statusContactListEl.appendChild(row);
  });
}

function renderStatusConversation(contact, index) {
  statusConversationEl.innerHTML = '';

  if (!contact) {
    statusConvNameEl.textContent = 'Select a contact';
    statusConvMetaEl.textContent = '';
    return;
  }

  statusConvNameEl.textContent = contact.label || contact.author || 'Unknown';
  statusConvMetaEl.textContent = contact.displayName || contact.author || '';

  const items = (contact.items || []).slice().sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));

  if (!items.length) {
    const empty = document.createElement('div');
    empty.className = 'status-empty';
    empty.textContent = 'No status items.';
    statusConversationEl.appendChild(empty);
    return;
  }

  const rawIndex = typeof index === 'number' ? index : 0;
  const clampedIndex = Math.min(Math.max(rawIndex, 0), items.length - 1);
  currentStatusIndex = clampedIndex;
  const item = items[clampedIndex];

  const viewer = document.createElement('div');
  viewer.className = 'status-viewer';

  const card = document.createElement('div');
  card.className = 'status-card';

  const mediaWrap = document.createElement('div');
  mediaWrap.className = 'status-media';

  const kind = (item.mediaType || '').toLowerCase();
  if (item.mediaDataUrl) {
    if (kind === 'video') {
      const video = document.createElement('video');
      video.src = item.mediaDataUrl;
      video.controls = true;
      video.autoplay = true;
    //   video.muted = true;
      video.muted = false; //defaulting to false
      video.loop = false;
      video.className = 'status-media-el';
      mediaWrap.appendChild(video);
    } else {
      const img = document.createElement('img');
      img.src = item.mediaDataUrl;
      img.alt = '';
      img.className = 'status-media-el';
      mediaWrap.appendChild(img);
    }
  }

  card.appendChild(mediaWrap);

  const captionText = item.body || '';
  if (captionText || !item.mediaDataUrl) {
    const caption = document.createElement('div');
    caption.className = 'status-caption';

    let text = captionText;
    if (!text && !item.mediaDataUrl) {
      let label = 'Status';
      if (kind === 'image') label = 'Photo';
      else if (kind === 'sticker') label = 'Sticker';
      else if (kind === 'video') label = 'Video';
      else if (kind === 'audio' || kind === 'ptt') label = 'Audio';
      else if (kind === 'document') label = 'Document';
      text = '[' + label + ']';
    }

    caption.textContent = text;
    card.appendChild(caption);
  }

  const meta = document.createElement('div');
  meta.className = 'status-meta-bar';
  meta.textContent =
    String(clampedIndex + 1) + ' / ' + String(items.length) + ' > ' +
    formatTs(item.timestamp || 0);
  card.appendChild(meta);

  viewer.appendChild(card);

  const leftBtn = document.createElement('button');
  leftBtn.type = 'button';
  leftBtn.className = 'status-nav status-nav-left fa fa-chevron-left';
  leftBtn.textContent = '';
  leftBtn.addEventListener('click', () => {
    goPrevStatus();
  });

  const rightBtn = document.createElement('button');
  rightBtn.type = 'button';
  rightBtn.className = 'status-nav status-nav-right fa fa-chevron-right';
  rightBtn.textContent = '';
  rightBtn.addEventListener('click', () => {
    goNextStatus();
  });

  viewer.appendChild(leftBtn);
  viewer.appendChild(rightBtn);

  statusConversationEl.appendChild(viewer);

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
    if (existing) {
      renderStatusConversation(existing, currentStatusIndex);
    } else {
      renderStatusConversation(null);
    }
  } else if (filteredContacts.length) {
    const first = filteredContacts[0];
    currentStatusAuthor = first.author;
    currentStatusIndex = 0;
    renderStatusContacts(filteredContacts);
    renderStatusConversation(first, currentStatusIndex);
  } else {
    renderStatusConversation(null);
  }
}

if (statusSearchInput) {
  statusSearchInput.addEventListener('input', applyStatusFilter);
}

function getActiveContactList() {
  return filteredContacts.length ? filteredContacts : statusContacts;
}

function goNextStatus() {
  const list = getActiveContactList();
  if (!list.length) return;

  let contactIndex = list.findIndex((c) => c.author === currentStatusAuthor);
  if (contactIndex === -1) {
    contactIndex = 0;
    currentStatusAuthor = list[0].author;
    currentStatusIndex = 0;
  }

  const contact = list[contactIndex];
  const items = (contact.items || []).slice().sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
  if (!items.length) return;

  if (currentStatusIndex < items.length - 1) {
    currentStatusIndex += 1;
    applyStatusFilter();
    return;
  }

  if (contactIndex < list.length - 1) {
    const nextContact = list[contactIndex + 1];
    currentStatusAuthor = nextContact.author;
    currentStatusIndex = 0;
    applyStatusFilter();
  }
}

function goPrevStatus() {
  const list = getActiveContactList();
  if (!list.length) return;

  let contactIndex = list.findIndex((c) => c.author === currentStatusAuthor);
  if (contactIndex === -1) {
    contactIndex = 0;
    currentStatusAuthor = list[0].author;
    currentStatusIndex = 0;
  }

  const contact = list[contactIndex];
  const items = (contact.items || []).slice().sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
  if (!items.length) return;

  if (currentStatusIndex > 0) {
    currentStatusIndex -= 1;
    applyStatusFilter();
    return;
  }

  if (contactIndex > 0) {
    const prevContact = list[contactIndex - 1];
    const prevItems = (prevContact.items || []).slice().sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
    if (!prevItems.length) return;
    currentStatusAuthor = prevContact.author;
    currentStatusIndex = prevItems.length - 1;
    applyStatusFilter();
  }
}

document.addEventListener('keydown', (ev) => {
  if (ev.key === 'ArrowRight') {
    ev.preventDefault();
    goNextStatus();
  } else if (ev.key === 'ArrowLeft') {
    ev.preventDefault();
    goPrevStatus();
  }
});

loadStatuses();
// setInterval(loadStatuses, 15000);
setInterval(loadStatuses, 30000);
//this set interval should be written with a condition in order not to 
