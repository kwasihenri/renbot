import { getState, saveState } from './stateStore.js';
import { logError } from './logger.js';

// Per-group settings backed by persisted state
// state.greetings.groups: chatId -> { welcome: boolean, goodbye: boolean }
const state = getState();

if (!state.greetings) {
  state.greetings = { groups: {} };
}

if (!state.greetings.groups) {
  state.greetings.groups = {};
}

export function getGroupSettings(chatId) {
  if (!state.greetings.groups[chatId]) {
    state.greetings.groups[chatId] = { welcome: false, goodbye: false };
    saveState();
  }

  return state.greetings.groups[chatId];
}

export function setGroupWelcome(chatId, enabled) {
  const settings = getGroupSettings(chatId);
  settings.welcome = enabled;
  saveState();
}

export function setGroupGoodbye(chatId, enabled) {
  const settings = getGroupSettings(chatId);
  settings.goodbye = enabled;
  saveState();
}

export function registerGroupGreetings(client) {
  client.on('group_join', async (notification) => {
    try {
      const chat = await notification.getChat();
      if (!chat.isGroup) return;

      const settings = getGroupSettings(chat.id._serialized);
      if (!settings.welcome) return;

      const contact = await notification.getContact();
      const tag = contact.number || contact.id.user || 'user';

      await chat.sendMessage(
        `Welcome @${tag} to *${chat.name}*`,
        { mentions: [contact] },
      );
    } catch (err) {
      logError('Error handling group_join greeting:', err);
    }
  });

  client.on('group_leave', async (notification) => {
    try {
      const chat = await notification.getChat();
      if (!chat.isGroup) return;

      const settings = getGroupSettings(chat.id._serialized);
      if (!settings.goodbye) return;

      const contact = await notification.getContact();
      const tag = contact.number || contact.id.user || 'user';

      await chat.sendMessage(
        `Goodbye @${tag}, we will miss you in *${chat.name}*`,
        { mentions: [contact] },
      );
    } catch (err) {
      logError('Error handling group_leave greeting:', err);
    }
  });
}
