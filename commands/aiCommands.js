import { getPrefix } from '../config.js';
import { logError } from '../logger.js';

const MAX_PROMPT_CHARS = Number(process.env.AI_MAX_PROMPT_CHARS) || 1000;
const COOLDOWN_MS = (Number(process.env.AI_COOLDOWN_SECONDS) || 5) * 1000;
const lastUseBySender = new Map();

export async function handleAiCommand({ command, args, message }) {
  const prefix = getPrefix();

  if (!args.length) {
    await message.reply(`Usage: ${prefix}${command} <prompt>`);
    return;
  }

  const base = process.env.AI_API_BASE;

  if (!base) {
    await message.reply(
      'You have not configured an AI backend. Set AI_API_BASE in your .env to enable this command.',
    );
    return;
  }

  const senderId = message.author || message.from;
  const now = Date.now();
  const lastUse = lastUseBySender.get(senderId) || 0;

  if (now - lastUse < COOLDOWN_MS) {
    const remainingSec = Math.ceil((COOLDOWN_MS - (now - lastUse)) / 1000);
    await message.reply(`You are using the AI too quickly. Try again in ${remainingSec}s.`);
    return;
  }

  const prompt = args.join(' ');

  if (prompt.length > MAX_PROMPT_CHARS) {
    await message.reply(
      `Your prompt is too long (${prompt.length} characters). The maximum allowed is ${MAX_PROMPT_CHARS}. Please shorten it.`,
    );
    return;
  }

  lastUseBySender.set(senderId, now);

  try {
    const res = await fetch(base, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt,
        command,
        from: senderId,
        chatId: message.from,
      }),
    });

    if (!res.ok) {
      await message.reply('AI API returned an error response.');
      return;
    }

    const data = await res.json().catch(() => null);

    if (!data || data.ok === false || !data.reply) {
      await message.reply(data?.error || 'AI API did not return a valid reply.');
      return;
    }

    await message.reply(String(data.reply).trim());
  } catch (err) {
    logError('Error in AI command:', err);
    await message.reply('Failed to contact the AI API.');
  }
}
