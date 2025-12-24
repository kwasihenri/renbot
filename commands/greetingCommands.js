import { getPrefix } from '../config.js';
import { setGroupWelcome, setGroupGoodbye, getGroupSettings } from '../groupGreetings.js';

export async function handleGreetingCommand({ command, args, message }) {
  const chat = await message.getChat();
  const prefix = getPrefix();

  if (!chat.isGroup) {
    await message.reply('This command can only be used in groups.');
    return;
  }

  const sub = (args[0] || '').toLowerCase();

  switch (command) {
    case 'welcome': {
      if (!sub || (sub !== 'on' && sub !== 'off')) {
        await message.reply(`Usage: ${prefix}welcome on|off`);
        return;
      }

      const enabled = sub === 'on';
      setGroupWelcome(chat.id._serialized, enabled);

      await message.reply(`Welcome messages are now ${enabled ? 'enabled' : 'disabled'} in this group.`);
      break;
    }

    case 'goodbye': {
      if (!sub || (sub !== 'on' && sub !== 'off')) {
        await message.reply(`Usage: ${prefix}goodbye on|off`);
        return;
      }

      const enabled = sub === 'on';
      setGroupGoodbye(chat.id._serialized, enabled);

      await message.reply(`Goodbye messages are now ${enabled ? 'enabled' : 'disabled'} in this group.`);
      break;
    }

    case 'greetstatus': {
      const settings = getGroupSettings(chat.id._serialized);
      await message.reply(
        `Welcome: ${settings.welcome ? 'on' : 'off'}\nGoodbye: ${settings.goodbye ? 'on' : 'off'}`,
      );
      break;
    }

    default:
      break;
  }
}
