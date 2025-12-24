import { config, getPrefix, setPrefix, formatUptime } from '../config.js';

export async function handleSystemCommand({ command, args, message }) {
  const prefix = getPrefix();

  switch (command) {
    case 'ping':
      await message.reply('pong');
      break;

    case 'help': {
      const helpText =
        `*${config.botName} – Help*\n` +
        `Prefix: \`${prefix}\`\n\n` +
        `Available commands:\n` +
        `• ${prefix}help - Show this help message\n` +
        `• ${prefix}ping - Check if the bot is alive\n` +
        `• ${prefix}info - Show bot info\n` +
        `• ${prefix}uptime - Show how long the bot has been running\n` +
        `• ${prefix}setprefix <char> - Change command prefix (runtime only)\n` +
        `• ${prefix}echo <text> - Echo back the provided text\n` +
        `• ${prefix}calc <expression> - Evaluate a simple math expression\n` +
        `• ${prefix}qrcode <text> - Generate a QR code link for the text\n` +
        `• ${prefix}yt <url> - Get a download link for a YouTube video (via external API)\n` +
        `• ${prefix}yta <url> - Get a download link for YouTube audio (via external API)\n` +
        `• ${prefix}ai|ask <prompt> - Ask an AI backend a question (via external API)\n` +
        `• ${prefix}vv - Recover view-once media (when replying to it)\n` +
        `• ${prefix}tagall - Mention all members in the group\n` +
        `• ${prefix}mute / ${prefix}unmute - Set group to admins-only or normal (admin only)\n` +
        `• ${prefix}botmute / ${prefix}botunmute - Mute or unmute bot responses in this group\n` +
        `• ${prefix}kick @user - Remove member(s) (admin only)\n` +
        `• ${prefix}add <number> - Add member(s) by number (admin only)\n` +
        `• ${prefix}promote @user - Promote member(s) to admin\n` +
        `• ${prefix}demote @user - Demote admin(s) to member\n` +
        `• ${prefix}warn @user - Give a warning to a user (admin only)\n` +
        `• ${prefix}warns @user - Show user warn count\n` +
        `• ${prefix}ban @user - Ban user from using the bot (admin only)\n` +
        `• ${prefix}unban @user - Unban user and reset warns\n` +
        `• ${prefix}welcome on|off - Enable/disable welcome messages (group)\n` +
        `• ${prefix}goodbye on|off - Enable/disable goodbye messages (group)\n` +
        `• ${prefix}greetstatus - Show current welcome/goodbye status for this group`;

      await message.reply(helpText);
      break;
    }

    case 'info': {
      const infoText =
        `*${config.botName} Info*\n` +
        `Version: ${config.botVersion}\n` +
        `Prefix: \`${prefix}\`\n` +
        `Uptime: ${formatUptime()}`;

      await message.reply(infoText);
      break;
    }

    case 'uptime':
      await message.reply(`Uptime: ${formatUptime()}`);
      break;

    case 'setprefix': {
      const newPrefix = args[0];

      if (!newPrefix) {
        await message.reply(`Usage: ${prefix}setprefix <prefix>`);
        break;
      }

      setPrefix(newPrefix);
      await message.reply(`Prefix updated to \`${newPrefix}\``);
      break;
    }

    default:
      break;
  }
}
