import { config } from './config.js';

export function registerAntiDelete(client) {
  const { antiDeleteEnabled, antiDeleteMode, sudoJid } = config;

  if (!antiDeleteEnabled || antiDeleteMode === 'off') {
    return;
  }

  client.on('message_revoke_everyone', async (after, before) => {
    try {
      const original = before || after;

      if (!original) {
        return;
      }

      const chat = await original.getChat();
      const rawSenderId =
        original.author ||
        original.from ||
        (original.id && original.id.remote) ||
        '';
      const senderNumber = rawSenderId.split('@')[0] || 'unknown';

      let targetChatId;

      if (antiDeleteMode === 'chat') {
        targetChatId = chat.id._serialized;
      } else if (antiDeleteMode === 'sudo' && sudoJid) {
        targetChatId = sudoJid;
      } else {
        return;
      }

      const targetChat = await client.getChatById(targetChatId);

      const senderTag = senderNumber;
      const headerLines = [
        '🔁 Deleted message recovered',
        `From: @${senderTag}`,
      ];

      if (chat.isGroup) {
        headerLines.push(`Group: ${chat.name}`);
      }

      const header = headerLines.join('\n');

      if (original.hasMedia) {
        const media = await original.downloadMedia();

        if (media) {
          await targetChat.sendMessage(media, {
            caption: `${header}\n\n${original.body || ''}`.trim(),
          });
        } else {
          await targetChat.sendMessage(`${header}\n\n[media could not be recovered]`);
        }
      } else {
        await targetChat.sendMessage(
          `${header}\n\n${original.body || '[no text]'}`,
        );
      }
    } catch (err) {
      console.error('Error in anti-delete handler:', err);
    }
  });
}
