import { getPrefix } from './config.js';
import { handleSystemCommand } from './commands/systemCommands.js';
import { handleUtilityCommand } from './commands/utilityCommands.js';
import { handleRecoveryCommand } from './commands/recoveryCommands.js';
import { handleGroupCommand, isChatMuted } from './commands/groupCommands.js';
import { handleModerationCommand, isUserBanned } from './commands/moderationCommands.js';
import { handleGreetingCommand } from './commands/greetingCommands.js';
import { handleDownloaderCommand } from './commands/downloaderCommands.js';
import { handleAiCommand } from './commands/aiCommands.js';
import { logInfo, logWarn } from './logger.js';

export function createMessageHandler(client) {
  return async function handleMessage(message) {
    const text = (message.body || '').trim();
    const prefix = getPrefix();

    if (!text.startsWith(prefix)) {
      return;
    }

    const withoutPrefix = text.slice(prefix.length).trim();

    if (!withoutPrefix) {
      return;
    }

    const [rawCommand, ...args] = withoutPrefix.split(/\s+/);
    const command = (rawCommand || '').toLowerCase();

    if (!command) {
      return;
    }

    const chat = await message.getChat();

    const senderId = message.author || message.from;
    if (isUserBanned(senderId)) {
      return;
    }

    if (
      chat.isGroup &&
      isChatMuted(chat.id._serialized) &&
      command !== 'botunmute' &&
      command !== 'botmute'
    ) {
      return;
    }

    const isGroup = chat.isGroup;
    const chatLabel = isGroup ? `group:${chat.name || chat.id._serialized}` : `chat:${chat.id._serialized}`;

    logInfo(
      '[COMMAND]',
      command,
      args.join(' '),
      '| from=',
      senderId,
      'in=',
      chatLabel,
    );

    let reacted = false;
    try {
      await message.react('⏳');
      reacted = true;

      switch (command) {
        case 'ping':
        case 'help':
        case 'info':
        case 'uptime':
        case 'setprefix':
          await handleSystemCommand({ command, args, message });
          break;

        case 'echo':
        case 'calc':
        case 'qrcode':
          await handleUtilityCommand({ command, args, message });
          break;

        case 'ai':
        case 'ask':
          await handleAiCommand({ command, args, message });
          break;

        case 'yt':
        case 'yta':
          await handleDownloaderCommand({ command, args, message });
          break;

        case 'welcome':
        case 'goodbye':
        case 'greetstatus':
          await handleGreetingCommand({ command, args, message });
          break;

        case 'tagall':
        case 'mute':
        case 'unmute':
        case 'botmute':
        case 'botunmute':
        case 'kick':
        case 'add':
        case 'promote':
        case 'demote':
          await handleGroupCommand({ command, args, message, client });
          break;

        case 'warn':
        case 'warns':
        case 'ban':
        case 'unban':
          await handleModerationCommand({ command, args, message });
          break;

        case 'vv':
          await handleRecoveryCommand({ command, args, message, client });
          break;

        default:
          break;
      }
    } finally {
      if (reacted) {
        try {
          await message.react('');
        } catch (e) {
          logWarn('Failed to clear command reaction:', e);
        }
      }
    }
  };
}
