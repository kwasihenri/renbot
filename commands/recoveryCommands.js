import { config } from '../config.js';
import { logInfo, logError } from '../logger.js';

export async function handleRecoveryCommand({ command, args, message, client }) {
  if (command !== 'vv') {
    return;
  }

  if (!config.vvEnabled) {
    await message.reply('View-once recovery is disabled (VV_ENABLED is not true).');
    return;
  }

  let quoted;

  try {
    quoted = await message.getQuotedMessage();
  } catch (e) {
    quoted = null;
  }

  if (!quoted) {
    await message.reply('Reply to a view-once image or video with this command.');
    return;
  }

  logInfo('[vv] Quoted message debug:', {
    id: quoted.id && quoted.id._serialized ? quoted.id._serialized : null,
    from: quoted.from,
    type: quoted.type,
    hasMedia: quoted.hasMedia,
    isViewOnce: typeof quoted.isViewOnce !== 'undefined' ? quoted.isViewOnce : null,
  });

  if (quoted.type === 'ciphertext') {
    await message.reply(
      'The replied message is end-to-end encrypted (ciphertext) and its media is not accessible from this session. View-once recovery is not possible for this message.',
    );
    return;
  }

  if (!quoted.hasMedia) {
    await message.reply('The replied message does not contain media.');
    return;
  }

  const media = await quoted.downloadMedia();

  if (!media) {
    await message.reply('Could not download media from the replied message.');
    return;
  }

  let targetChatId;

  if (config.vvSendTo === 'sudo' && config.sudoJid) {
    targetChatId = config.sudoJid;
  } else {
    targetChatId = message.from;
  }

  try {
    const targetChat = await client.getChatById(targetChatId);
    await targetChat.sendMessage(media, {
      caption: 'Recovered view-once media.',
    });
  } catch (err) {
    logError('Error sending recovered view-once media:', err);
    await message.reply('Failed to send recovered media.');
  }
}
