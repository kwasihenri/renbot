import readline from 'readline';
import { logInfo, logWarn, logError } from '../logger.js';

export function registerConsoleControls(client) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  function printConsoleHelp() {
    logInfo(
      'Console commands:',
      '\n  help   - show this help',
      '\n  status - show WhatsApp connection status',
      '\n  logout - log out WhatsApp session (requires re-scan of QR next time)',
      '\n  exit   - stop the server (Ctrl+C also works)'
    );
  }

  rl.on('line', async (line) => {
    const raw = line.trim();
    if (!raw) {
      return;
    }

    const cmd = raw.toLowerCase();

    if (cmd === 'help' || cmd === 'h' || cmd === '?') {
      printConsoleHelp();
      return;
    }

    if (cmd === 'status' || cmd === 's') {
      const info = client.info || null;
      const ready = info != null;
      logInfo('[CONSOLE status]', { whatsappReady: ready, info });
      return;
    }

    if (cmd === 'logout') {
      logInfo('[CONSOLE] Logging out WhatsApp session...');
      try {
        await client.logout();
        logInfo('[CONSOLE] Logout requested. You will need to scan a new QR on next start.');
      } catch (e) {
        logError('[CONSOLE] Error during logout:', e);
      }
      return;
    }

    if (cmd === 'exit' || cmd === 'quit' || cmd === 'q') {
      logInfo('[CONSOLE] Shutting down renbot...');
      try {
        await client.destroy();
      } catch (e) {
        logError('[CONSOLE] Error during client destroy:', e);
      } finally {
        process.exit(0);
      }
      return;
    }

    logWarn('[CONSOLE] Unknown command:', raw);
  });
}
