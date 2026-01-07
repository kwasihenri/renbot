import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import readline from 'readline';
import whatsappWeb from 'whatsapp-web.js';
import { logInfo, logWarn, logError } from './logger.js';

const { MessageMedia } = whatsappWeb;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const receivedMessages = [];

const logFilePath = path.join(__dirname, 'inboxMessages.log');

async function warmupFromLog() {
  try {
    if (!fs.existsSync(logFilePath)) {
      return;
    }

    const stream = fs.createReadStream(logFilePath, {
      encoding: 'utf8',
    });

    const rl = readline.createInterface({
      input: stream,
      crlfDelay: Infinity,
    });

    for await (const line of rl) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed && parsed.chatId) {
          receivedMessages.push(parsed);
          if (receivedMessages.length > 200) {
            receivedMessages.shift();
          }
        }
      } catch (e) {
        logWarn('Failed to parse inbox log line:', e);
      }
    }

    logInfo('[inboxWeb] Warmed up messages from log. Count =', receivedMessages.length);
  } catch (e) {
    logWarn('Failed to warm up inbox messages from log:', e);
  }
}

// Start warming up from the log in the background; do not block startup
warmupFromLog();

export async function recordIncomingMessage(msg) {
  try {
    if (!msg || !msg.from) {
      return;
    }

    const isStatusBroadcast = msg.from === 'status@broadcast';

    let chat = null;
    try {
      chat = await msg.getChat();
    } catch (e) {
      chat = null;
    }

    const isGroup = !!(chat && chat.isGroup);
    const chatName =
      (chat && (chat.name || chat.formattedTitle)) ||
      (isGroup && chat && chat.id && chat.id._serialized) ||
      (isStatusBroadcast ? 'Statuses' : msg.from);

    const chatId = msg.fromMe && msg.to ? msg.to : msg.from;

    let quotedId = null;
    let quotedBody = '';
    let quotedFromMe = false;
    let mediaDataUrl = null;

    try {
      if (msg.hasQuotedMsg) {
        const quoted = await msg.getQuotedMessage();
        if (quoted) {
          quotedId =
            quoted.id && quoted.id._serialized ? quoted.id._serialized : null;
          quotedBody = quoted.body || '';
          quotedFromMe = !!quoted.fromMe;
        }
      }
    } catch (qe) {
      logWarn('Failed to load quoted message for inbox record:', qe);
    }

    if (
      msg.hasMedia &&
      !msg.fromMe &&
      (msg.type === 'image' || msg.type === 'sticker' || msg.type === 'video')
    ) {
      try {
        const media = await msg.downloadMedia();
        if (media && media.mimetype && media.data) {
          mediaDataUrl = `data:${media.mimetype};base64,${media.data}`;
        }
      } catch (me) {
        logWarn('Failed to download media for inbox record:', me);
      }
    }

    const entry = {
      id: msg.id && msg.id._serialized ? msg.id._serialized : null,
      from: msg.from,
      body: msg.body || '',
      timestamp: msg.timestamp || Math.floor(Date.now() / 1000),
      chatId,
      chatName,
      isGroup,
      fromMe: !!msg.fromMe,
      author: msg.author || null,
      hasMedia: !!msg.hasMedia,
      mediaType: msg.type || null,
      quotedId,
      quotedBody,
      quotedFromMe,
      mediaDataUrl,
    };

    receivedMessages.push(entry);

    if (
      entry.from === 'status@broadcast' &&
      entry.hasMedia &&
      !entry.mediaDataUrl
    ) {
      logInfo('[inboxWeb] Status media present but no mediaDataUrl stored:', {
        id: entry.id,
        mediaType: entry.mediaType,
        timestamp: entry.timestamp,
      });
    }

    if (receivedMessages.length > 200) {
      receivedMessages.shift();
    }

    try {
      fs.appendFile(logFilePath, JSON.stringify(entry) + '\n', (err) => {
        if (err) {
          logWarn('Failed to append inbox log entry:', err);
        }
      });
    } catch (logErr) {
      logWarn('Failed to schedule inbox log append:', logErr);
    }
  } catch (e) {
    logWarn('Failed to record incoming message:', e);
  }
}

export function registerInboxWeb(app, client) {
  app.use(express.json());
  app.use('/inbox', express.static(path.join(__dirname, 'web', 'inbox')));

  app.get('/', (req, res) => {
    res.redirect('/inbox/');
  });

  app.get('/status', (req, res) => {
    try {
      res.sendFile(path.join(__dirname, 'web', 'inbox', 'status.html'));
    } catch (e) {
      logError('Error serving /status page:', e);
      res.status(500).send('Status page not available');
    }
  });

  app.get('/api/messages', (req, res) => {
    try {
      const sinceRaw = req.query && typeof req.query.since === 'string'
        ? req.query.since
        : null;
      const since = sinceRaw != null ? Number(sinceRaw) : null;

      let messagesToSend = receivedMessages;

      if (since != null && !Number.isNaN(since)) {
        messagesToSend = receivedMessages.filter((m) => {
          const ts = m && typeof m.timestamp === 'number' ? m.timestamp : 0;
          return ts > since;
        });
      }

      const latestTs = receivedMessages.length
        ? receivedMessages.reduce((max, m) => {
            const ts = m && typeof m.timestamp === 'number' ? m.timestamp : 0;
            return ts > max ? ts : max;
          }, 0)
        : null;

      res.json({ messages: messagesToSend, latestTs });
    } catch (e) {
      logError('Error in /api/messages:', e);
      res.status(500).json({ messages: [], latestTs: null });
    }
  });

  app.get('/api/statuses', (req, res) => {
    try {
      const statusMessages = receivedMessages.filter(
        (m) => m && m.from === 'status@broadcast',
      );

      const groups = new Map();

      statusMessages.forEach((m) => {
        const authorKey = m.author || 'unknown';

        let displayName = null;
        try {
          const match = receivedMessages.find(
            (mm) =>
              mm &&
              mm.chatId === authorKey &&
              mm.chatName &&
              typeof mm.chatName === 'string',
          );
          if (match) {
            displayName = match.chatName;
          }
        } catch (nameErr) {
          displayName = null;
        }

        const existing = groups.get(authorKey) || {
          author: authorKey,
          label:
            displayName ||
            (authorKey === 'unknown' ? 'Unknown' : authorKey),
          displayName: displayName || null,
          lastTs: 0,
          items: [],
        };

        if (!existing.displayName && displayName) {
          existing.displayName = displayName;
          if (
            existing.label === 'Unknown' ||
            existing.label === authorKey ||
            !existing.label
          ) {
            existing.label = displayName;
          }
        }

        const ts =
          m && typeof m.timestamp === 'number' ? m.timestamp : 0;

        existing.items.push({
          id: m.id || null,
          body: m.body || '',
          timestamp: ts,
          mediaDataUrl: m.mediaDataUrl || null,
          mediaType: m.mediaType || null,
        });

        if (ts > existing.lastTs) {
          existing.lastTs = ts;
        }

        groups.set(authorKey, existing);
      });

      const contacts = Array.from(groups.values()).sort(
        (a, b) => b.lastTs - a.lastTs,
      );

      res.json({ contacts });
    } catch (e) {
      logError('Error in /api_statuses:', e);
      res.status(500).json({ contacts: [] });
    }
  });

  app.post('/api/reply', async (req, res) => {
    try {
      const { chatId, body, mediaUrl, replyToId } = req.body || {};

      if (!chatId || (!body && !mediaUrl)) {
        res.status(400).json({ ok: false, error: 'chatId and (body or mediaUrl) are required' });
        return;
      }

      if (mediaUrl) {
        const media = await MessageMedia.fromUrl(mediaUrl);
        const options = {
          caption: body ? String(body) : '',
        };
        if (replyToId) {
          options.quotedMessageId = replyToId;
        }
        await client.sendMessage(chatId, media, options);
      } else {
        const options = {};
        if (replyToId) {
          options.quotedMessageId = replyToId;
        }
        await client.sendMessage(chatId, String(body), options);
      }
      res.json({ ok: true });
    } catch (err) {
      logError('Error in /api/reply:', err);
      res.status(500).json({ ok: false, error: 'Failed to send message' });
    }
  });
}
