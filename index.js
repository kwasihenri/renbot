import express from 'express';
import qrcode from 'qrcode-terminal';
import whatsappWeb from 'whatsapp-web.js';
import { config } from './config.js';
import { registerAntiDelete } from './antiDelete.js';
import { createMessageHandler } from './messageHandler.js';
import { registerGroupGreetings } from './groupGreetings.js';
import { LocalAuthNoFail } from './localAuth.js';
import { recordIncomingMessage, registerInboxWeb } from './inboxWeb.js';
import { logInfo, logWarn, logError } from './logger.js';
//this is for console commands/controls buh not really complete so 
//keep disabled for a while. To oretest, uncomment this and the last line in index.js
//experimental console controls: maybe will have to make better formatting 
//and add more commands and single char commands like e or q for exit and quit(same thing)
import { registerConsoleControls } from './botutils/consoleControls.js';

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
  logInfo('QR code received, scan it with your WhatsApp app.');
});

client.on('loading_screen', (percent, message) => {
  logInfo('[WHATSAPP loading_screen]', percent + '%', message || '');
});

client.on('authenticated', () => {
  logInfo('[WHATSAPP authenticated] Session authenticated, waiting for ready...');
});

client.on('ready', () => {
  logInfo('renbot WhatsApp client is ready.');
});

client.on('auth_failure', (message) => {
  logError('[WHATSAPP auth_failure]', message);
});

client.on('disconnected', (reason) => {
  logWarn('[WHATSAPP disconnected] reason =', reason);
  try {
    const info = client.info || null;
    if (info) {
      logWarn('[WHATSAPP disconnected] last known info =', {
        pushname: info.pushname,
        wid: info.wid && info.wid._serialized,
      });
    } else {
      logWarn('[WHATSAPP disconnected] client.info was null');
    }
  } catch (e) {
    logWarn('[WHATSAPP disconnected] failed to read client.info:', e);
  }
});

client.on('change_state', (state) => {
  logInfo('[WHATSAPP change_state]', state);
});

registerAntiDelete(client);

registerGroupGreetings(client);

const handleMessage = createMessageHandler(client);
// client.on('message', handleMessage);
client.on('message', (msg) => {
  logInfo(
    '[EVENT message]',
    'from=', msg.from,
    'fromMe=', msg.fromMe,
    'body=', JSON.stringify(msg.body || ''),
  );
  recordIncomingMessage(msg);
  handleMessage(msg);
});

client.on('message_create', (msg) => {
  logInfo(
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
  logInfo(`renbot server listening on http://localhost:${port}`);
});

registerConsoleControls(client);
