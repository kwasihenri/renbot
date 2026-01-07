import { getPrefix } from '../config.js';
import { logError } from '../logger.js';

export async function handleUtilityCommand({ command, args, message }) {
  const prefix = getPrefix();

  switch (command) {
    case 'echo': {
      const textToEcho = args.join(' ');

      if (!textToEcho) {
        await message.reply(`Usage: ${prefix}echo <text>`);
        break;
      }

      await message.reply(textToEcho);
      break;
    }

    case 'calc': {
      const expr = args.join(' ');

      if (!expr) {
        await message.reply(`Usage: ${prefix}calc <expression>`);
        break;
      }

      if (!/^[0-9+\-*/().\s]+$/.test(expr)) {
        await message.reply('Only digits, spaces, and + - * / ( ) are allowed in expressions.');
        break;
      }

      try {
        // Basic, constrained evaluation of arithmetic expressions
        // eslint-disable-next-line no-new-func
        const fn = new Function(`"use strict"; return (${expr});`);
        const result = fn();

        if (typeof result === 'number' && Number.isFinite(result)) {
          await message.reply(`${expr} = ${result}`);
        } else {
          await message.reply('Could not evaluate that expression to a finite number.');
        }
      } catch (err) {
        logError('Error in calc command:', err);
        await message.reply('Invalid expression.');
      }

      break;
    }

    case 'qrcode': {
      const content = args.join(' ');

      if (!content) {
        await message.reply(`Usage: ${prefix}qrcode <text or URL>`);
        break;
      }

      const encoded = encodeURIComponent(content);
      const url = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encoded}`;

      await message.reply(
        `QR code for:\n${content}\n\nOpen this link to view/download the QR code:\n${url}`,
      );

      break;
    }

    default:
      break;
  }
}
