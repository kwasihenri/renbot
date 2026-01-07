import whatsappWeb from 'whatsapp-web.js';
import { config } from './config.js';
import { logInfo, logError } from './logger.js';
import { receivedMessages } from './inboxWeb.js';

const { MessageMedia } = whatsappWeb;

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

      logInfo('[antiDelete] message_revoke_everyone:', {
        beforeType: before && before.type,
        beforeHasMedia: before && before.hasMedia,
        afterType: after && after.type,
        afterHasMedia: after && after.hasMedia,
        originalType: original.type,
        originalHasMedia: original.hasMedia,
      });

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

      if (original.type === 'ciphertext') {
        await targetChat.sendMessage(
          `${header}\n\n[encrypted message; media is not accessible from this session]`,
        );
        return;
      }

      if (original.hasMedia) {
        try {
          let media = await original.downloadMedia();

          if (!media) {
            // Fallback: try to use cached media from inboxWeb
            const originalId =
              original.id && original.id._serialized
                ? original.id._serialized
                : null;
            if (originalId) {
              const cached = receivedMessages.find((m) => m.id === originalId);
              if (cached && typeof cached.mediaDataUrl === 'string') {
                const match = /^data:([^;]+);base64,(.+)$/i.exec(
                  cached.mediaDataUrl,
                );
                if (match) {
                  const mimeType = match[1];
                  const b64 = match[2];
                  try {
                    const ext = (mimeType.split('/')[1] || 'bin').split(';')[0];
                    const filename = `recovered.${ext}`;
                    media = new MessageMedia(mimeType, b64, filename);
                    logInfo(
                      '[antiDelete] Using cached mediaDataUrl for revoked message',
                      { id: originalId, mimeType },
                    );
                  } catch (mmErr) {
                    logError(
                      'Error constructing MessageMedia from cached mediaDataUrl:',
                      mmErr,
                    );
                  }
                }
              }
            }
          }

          if (media) {
            const options = {
              caption: `${header}\n\n${original.body || ''}`.trim(),
            };

            // Hint to WhatsApp that this should be sent as normal media, not a document
            if (media.mimetype && media.mimetype.startsWith('image/')) {
              options.sendMediaAsDocument = false;
            }

            const sent = await targetChat.sendMessage(media, options);

            try {
              logInfo('[antiDelete] Sent recovered media message', {
                sentId:
                  sent.id && sent.id._serialized ? sent.id._serialized : null,
                type: sent.type,
                hasMedia: sent.hasMedia,
              });
            } catch (logSentErr) {
              logError('Error logging sent recovered media message:', logSentErr);
            }
          } else {
            logInfo('[antiDelete] downloadMedia returned null for revoked message', {
              id: original.id && original.id._serialized ? original.id._serialized : null,
              type: original.type,
            });
            await targetChat.sendMessage(
              `${header}\n\n[media could not be recovered]`,
            );
          }
        } catch (dmErr) {
          logError('Error downloading media in anti-delete handler:', dmErr);
          await targetChat.sendMessage(
            `${header}\n\n[media could not be recovered]`,
          );
        }
      } else {
        await targetChat.sendMessage(
          `${header}\n\n${original.body || '[no text]'}`,
        );
      }
    } catch (err) {
      logError('Error in anti-delete handler:', err);
    }
  });
}
