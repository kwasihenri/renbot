import { config, getPrefix } from '../config.js';
import { getState, saveState } from '../stateStore.js';
import { logError } from '../logger.js';

const state = getState();

if (!state.moderation) {
  state.moderation = { warns: {}, banned: [] };
}

if (!state.moderation.warns) {
  state.moderation.warns = {};
}

if (!Array.isArray(state.moderation.banned)) {
  state.moderation.banned = [];
}

const warns = state.moderation.warns; // object: userId -> count
const bannedUsers = state.moderation.banned; // array of userIds

export function isUserBanned(userId) {
  return bannedUsers.includes(userId);
}

export async function handleModerationCommand({ command, args, message }) {
  const prefix = getPrefix();
  const chat = await message.getChat();

  if (!chat.isGroup) {
    await message.reply('This command can only be used in groups.');
    return;
  }

  switch (command) {
    case 'warn':
      await handleWarn({ args, message, chat });
      break;

    case 'warns':
      await handleWarns({ args, message });
      break;

    case 'ban':
      await handleBan({ args, message, chat });
      break;

    case 'unban':
      await handleUnban({ args, message, chat });
      break;

    default:
      break;
  }
}

async function ensureAuthorIsAdmin(chat, message) {
  try {
    const authorId = message.author || message.from;
    const participant = (chat.participants || []).find(
      (p) => p.id && p.id._serialized === authorId,
    );

    if (!participant || (!participant.isAdmin && !participant.isSuperAdmin)) {
      await message.reply('Only group admins can use this command.');
      return false;
    }

    return true;
  } catch (err) {
    logError('Error checking admin permissions (moderation):', err);
    await message.reply('Could not verify your admin status.');
    return false;
  }
}

async function handleWarn({ args, message, chat }) {
  const prefix = getPrefix();
  const mentions = await message.getMentions();

  if (!mentions.length) {
    await message.reply(`Usage: ${prefix}warn @user [@user2 ...]`);
    return;
  }

  if (!(await ensureAuthorIsAdmin(chat, message))) {
    return;
  }

  const limit = config.warnLimit || 3;

  for (const contact of mentions) {
    const id = contact.id._serialized;
    const current = Number.isFinite(warns[id]) ? warns[id] : 0;
    const next = current + 1;
    warns[id] = next;

    if (next >= limit) {
      if (!bannedUsers.includes(id)) {
        bannedUsers.push(id);
      }
      await message.reply(
        `User ${formatUserTag(contact)} reached ${next}/${limit} warns and has been *banned* from using the bot.`,
      );
    } else {
      await message.reply(
        `Warned ${formatUserTag(contact)} (${next}/${limit}).`,
      );
    }
  }

  saveState();
}

async function handleWarns({ args, message }) {
  const prefix = getPrefix();
  const mentions = await message.getMentions();

  if (!mentions.length) {
    await message.reply(`Usage: ${prefix}warns @user`);
    return;
  }

  const contact = mentions[0];
  const id = contact.id._serialized;
  const count = Number.isFinite(warns[id]) ? warns[id] : 0;
  const limit = config.warnLimit || 3;

  await message.reply(
    `${formatUserTag(contact)} has ${count}/${limit} warns.`,
  );
}

async function handleBan({ args, message, chat }) {
  const prefix = getPrefix();
  const mentions = await message.getMentions();

  if (!mentions.length) {
    await message.reply(`Usage: ${prefix}ban @user [@user2 ...]`);
    return;
  }

  if (!(await ensureAuthorIsAdmin(chat, message))) {
    return;
  }

  for (const contact of mentions) {
    const id = contact.id._serialized;
    if (!bannedUsers.includes(id)) {
      bannedUsers.push(id);
    }
    await message.reply(`Banned ${formatUserTag(contact)} from using the bot.`);
  }

  saveState();
}

async function handleUnban({ args, message, chat }) {
  const prefix = getPrefix();
  const mentions = await message.getMentions();

  if (!mentions.length) {
    await message.reply(`Usage: ${prefix}unban @user [@user2 ...]`);
    return;
  }

  if (!(await ensureAuthorIsAdmin(chat, message))) {
    return;
  }

  for (const contact of mentions) {
    const id = contact.id._serialized;
    const bannedIndex = bannedUsers.indexOf(id);
    if (bannedIndex !== -1) {
      bannedUsers.splice(bannedIndex, 1);
    }
    delete warns[id];
    await message.reply(`Unbanned ${formatUserTag(contact)} and reset warns.`);
  }

  saveState();
}

function formatUserTag(contact) {
  const tag = contact.number || contact.id.user || 'user';
  return `@${tag}`;
}
