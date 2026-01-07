import { getPrefix } from '../config.js';
import { logError } from '../logger.js';

// Simple YouTube downloader integration via external API.
// Expected env var: YT_API_BASE, e.g. https://your-downloader.example.com/yt
// The API is expected to accept: GET <YT_API_BASE>?url=<videoUrl>&type=video|audio
// and return JSON: { ok: boolean, title?: string, downloadUrl?: string, error?: string }

export async function handleDownloaderCommand({ command, args, message }) {
  const prefix = getPrefix();

  if (!args.length) {
    await message.reply(`Usage: ${prefix}${command} <youtube-url>`);
    return;
  }

  const link = args[0];
  const base = process.env.YT_API_BASE;

  if (!base) {
    await message.reply(
      'You have not configured a YouTube downloader API. Set YT_API_BASE in your .env to enable this command.',
    );
    return;
  }

  const type = command === 'yta' ? 'audio' : 'video';

  try {
    const url = new URL(base);
    url.searchParams.set('url', link);
    url.searchParams.set('type', type);

    const res = await fetch(url.toString());

    if (!res.ok) {
      await message.reply('Downloader API returned an error response.');
      return;
    }

    const data = await res.json().catch(() => null);

    if (!data || data.ok === false || !data.downloadUrl) {
      await message.reply(data?.error || 'Downloader API did not return a valid download URL.');
      return;
    }

    const title = data.title || 'YouTube media';
    const downloadUrl = data.downloadUrl;

    await message.reply(`*${title}*\n\nDownload: ${downloadUrl}`);
  } catch (err) {
    logError('Error in YouTube downloader command:', err);
    await message.reply('Failed to contact the downloader API.');
  }
}
