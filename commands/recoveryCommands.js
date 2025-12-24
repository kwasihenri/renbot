import { config } from '../config.js';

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
    console.error('Error sending recovered view-once media:', err);
    await message.reply('Failed to send recovered media.');
  }
}
