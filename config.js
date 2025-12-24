import dotenv from 'dotenv';

dotenv.config();

function resolveJidFromEnv(value) {
  if (!value) {
    return null;
  }

  const first = value.split(',')[0].trim();

  if (!first) {
    return null;
  }

  if (first.endsWith('@c.us') || first.endsWith('@g.us')) {
    return first;
  }

  if (/^\d+$/.test(first)) {
    return `${first}@c.us`;
  }

  return first;
}

const BOT_START_TIME = Date.now();

export const config = {
  botName: process.env.BOT_NAME || 'renbot',
  botVersion: process.env.BOT_VERSION || '1.0.0',
  defaultPrefix: process.env.PREFIX || '.',
  antiDeleteEnabled: process.env.ANTI_DELETE === 'true',
  antiDeleteMode: process.env.ANTI_DELETE_MODE || 'off', // chat | sudo | off
  vvEnabled: process.env.VV_ENABLED === 'true',
  vvSendTo: process.env.VV_SEND_TO || 'chat', // chat | sudo
  sudoJid: resolveJidFromEnv(process.env.SUDO),
  port: process.env.PORT || 3000,
  warnLimit: Number(process.env.WARN_LIMIT || '3'),
};

let currentPrefix = config.defaultPrefix;

export function getPrefix() {
  return currentPrefix;
}

export function setPrefix(prefix) {
  currentPrefix = prefix;
}

export function formatUptime() {
  const ms = Date.now() - BOT_START_TIME;
  const totalSeconds = Math.floor(ms / 1000);
  const seconds = totalSeconds % 60;
  const totalMinutes = Math.floor(totalSeconds / 60);
  const minutes = totalMinutes % 60;
  const hours = Math.floor(totalMinutes / 60);

  return `${hours}h ${minutes}m ${seconds}s`;
}
