import { getPrefix } from '../config.js';
import { getState, saveState } from '../stateStore.js';
import { logError } from '../logger.js';

const state = getState();

if (!state.botMute) {
  state.botMute = { groups: [] };
}

if (!Array.isArray(state.botMute.groups)) {
  state.botMute.groups = [];
}

const mutedChats = state.botMute.groups; // array of chatIds

export function isChatMuted(chatId) {
  return mutedChats.includes(chatId);
}

export async function handleGroupCommand({ command, args, message, client }) {
  const chat = await message.getChat();

  if (!chat.isGroup) {
    await message.reply('This command can only be used in groups.');
    return;
  }

  const prefix = getPrefix();

  switch (command) {
    case 'tagall': {
      const participants = chat.participants || [];

      if (!participants.length) {
        await message.reply('No participants found in this group.');
        return;
      }

      const mentions = [];
      let text = '*Tagging all members:*\n';

      for (const p of participants) {
        try {
          const contact = await client.getContactById(p.id._serialized);
          mentions.push(contact);
          const tag = contact.number || contact.id.user || 'member';
          text += `@${tag} `;
        } catch (err) {
          logError('Error resolving participant for tagall:', err);
        }
      }

      await chat.sendMessage(text.trim(), { mentions });
      break;
    }

    case 'mute': {
      if (!(await ensureAuthorIsAdmin(chat, message))) {
        return;
      }

      try {
        await chat.setMessagesAdminsOnly(true);
        await message.reply('Group has been set to admins-only; members cannot send messages.');
      } catch (err) {
        logError('Error setting group to admins-only:', err);
        await message.reply('Failed to set group to admins-only.');
      }

      break;
    }

    case 'unmute': {
      if (!(await ensureAuthorIsAdmin(chat, message))) {
        return;
      }

      try {
        await chat.setMessagesAdminsOnly(false);
        await message.reply('Group is no longer admins-only; members can send messages again.');
      } catch (err) {
        logError('Error removing admins-only restriction:', err);
        await message.reply('Failed to remove admins-only restriction.');
      }

      break;
    }

    case 'botmute': {
      const id = chat.id._serialized;
      if (!mutedChats.includes(id)) {
        mutedChats.push(id);
        saveState();
      }
      await message.reply('Bot muted in this group. Use botunmute to enable again.');
      break;
    }

    case 'botunmute': {
      const id = chat.id._serialized;
      const index = mutedChats.indexOf(id);
      if (index !== -1) {
        mutedChats.splice(index, 1);
        saveState();
      }
      await message.reply('Bot unmuted in this group.');
      break;
    }

    case 'kick': {
      const mentions = await message.getMentions();

      if (!mentions.length) {
        await message.reply(`Usage: ${prefix}kick @user [@user2 ...]`);
        return;
      }

      if (!(await ensureAuthorIsAdmin(chat, message))) {
        return;
      }

      const ids = mentions.map((c) => c.id._serialized);

      try {
        await chat.removeParticipants(ids);
        await message.reply('Removed mentioned user(s) from the group.');
      } catch (err) {
        logError('Error in kick command:', err);
        await message.reply('Failed to remove one or more users.');
      }

      break;
    }

    case 'add': {
      if (!(await ensureAuthorIsAdmin(chat, message))) {
        return;
      }

      if (!args.length) {
        await message.reply(`Usage: ${prefix}add <number> [number2 ...]`);
        return;
      }

      const ids = args
        .map((raw) => raw.replace(/\D/g, ''))
        .filter(Boolean)
        .map((num) => `${num}@c.us`);

      if (!ids.length) {
        await message.reply('Provide at least one valid number.');
        return;
      }

      try {
        await chat.addParticipants(ids);
        await message.reply('Attempted to add specified number(s) to the group.');
      } catch (err) {
        logError('Error in add command:', err);
        await message.reply('Failed to add one or more numbers.');
      }

      break;
    }

    case 'promote': {
      const mentions = await message.getMentions();

      if (!mentions.length) {
        await message.reply(`Usage: ${prefix}promote @user [@user2 ...]`);
        return;
      }

      if (!(await ensureAuthorIsAdmin(chat, message))) {
        return;
      }

      const ids = mentions.map((c) => c.id._serialized);

      try {
        await chat.promoteParticipants(ids);
        await message.reply('Promoted mentioned user(s) to admin.');
      } catch (err) {
        logError('Error in promote command:', err);
        await message.reply('Failed to promote one or more users.');
      }

      break;
    }

    case 'demote': {
      const mentions = await message.getMentions();

      if (!mentions.length) {
        await message.reply(`Usage: ${prefix}demote @user [@user2 ...]`);
        return;
      }

      if (!(await ensureAuthorIsAdmin(chat, message))) {
        return;
      }

      const ids = mentions.map((c) => c.id._serialized);

      try {
        await chat.demoteParticipants(ids);
        await message.reply('Demoted mentioned user(s) from admin.');
      } catch (err) {
        logError('Error in demote command:', err);
        await message.reply('Failed to demote one or more users.');
      }

      break;
    }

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
    logError('Error checking admin permissions:', err);
    await message.reply('Could not verify your admin status.');
    return false;
  }
}
