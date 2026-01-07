import whatsappWeb from 'whatsapp-web.js';
import { logWarn } from './logger.js';

const { LocalAuth } = whatsappWeb;

export class LocalAuthNoFail extends LocalAuth {
  async logout() {
    try {
      await super.logout();
    } catch (e) {
      const msg = e && e.message ? e.message : String(e);
      if (msg.includes('EBUSY: resource busy or locked')) {
        logWarn('Ignoring EBUSY during LocalAuth logout:', msg);
        return;
      }
      throw e;
    }
  }
}
