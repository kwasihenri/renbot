import express from 'express';
import qrcode from 'qrcode-terminal';
import whatsappWeb from 'whatsapp-web.js';
import { config } from './config.js';
import { registerAntiDelete } from './antiDelete.js';
import { createMessageHandler } from './messageHandler.js';
import { registerGroupGreetings } from './groupGreetings.js';
import { LocalAuthNoFail } from './localAuth.js';
import { recordIncomingMessage, registerInboxWeb } from './inboxWeb.js';

const { Client } = whatsappWeb;

const app = express();
const port = config.port;

const client = new Client({
  authStrategy: new LocalAuthNoFail({ rmMaxRetries: 10 }),
  puppeteer: {
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true, //chrome runs in the background without opening the window
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  },
});

client.on('qr', (qr) => {
  qrcode.generate(qr, { small: true });
  console.log('QR code received, scan it with your WhatsApp app.');
});

client.on('loading_screen', (percent, message) => {
  console.log('[WHATSAPP loading_screen]', percent + '%', message || '');
});

client.on('authenticated', () => {
  console.log('[WHATSAPP authenticated] Session authenticated, waiting for ready...');
});

client.on('ready', () => {
  console.log('renbot WhatsApp client is ready.');
});

client.on('auth_failure', (message) => {
  console.error('[WHATSAPP auth_failure]', message);
});

client.on('disconnected', (reason) => {
  console.warn('[WHATSAPP disconnected] reason =', reason);
  try {
    const info = client.info || null;
    if (info) {
      console.warn('[WHATSAPP disconnected] last known info =', {
        pushname: info.pushname,
        wid: info.wid && info.wid._serialized,
      });
    } else {
      console.warn('[WHATSAPP disconnected] client.info was null');
    }
  } catch (e) {
    console.warn('[WHATSAPP disconnected] failed to read client.info:', e);
  }
});

client.on('change_state', (state) => {
  console.log('[WHATSAPP change_state]', state);
});

registerAntiDelete(client);

registerGroupGreetings(client);

const handleMessage = createMessageHandler(client);
// client.on('message', handleMessage);
client.on('message', (msg) => {
  console.log(
    '[EVENT message]',
    'from=', msg.from,
    'fromMe=', msg.fromMe,
    'body=', JSON.stringify(msg.body || ''),
  );
  recordIncomingMessage(msg);
  handleMessage(msg);
});

client.on('message_create', (msg) => {
  console.log(
    '[EVENT message_create]',
    'from=', msg.from,
    'fromMe=', msg.fromMe,
    'body=', JSON.stringify(msg.body || ''),
  );

  // Only route messages we sent ourselves through the handler here,
  // to avoid double-handling incoming messages.
  // TODO: I think in order to allow bot respond to messages like .ping from
  // people in groups and other commands(allowable), I may have to change here or 
  // specify them here, to update this logic,
  if (!msg.fromMe) {
    return;
  }

  recordIncomingMessage(msg);
  handleMessage(msg);
});

client.initialize();

registerInboxWeb(app, client);

app.get('/health', (req, res) => {
  res.json({ status: 'ok', whatsappReady: client.info != null });
});

app.listen(port, () => {
  console.log(`renbot server listening on http://localhost:${port}`);
});

