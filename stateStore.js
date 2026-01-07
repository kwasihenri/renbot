import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { logError } from './logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_STATE_FILE = path.join(__dirname, 'state.json');
const STATE_FILE = process.env.STATE_FILE || DEFAULT_STATE_FILE;

let state = {
  moderation: {
    warns: {}, // userId -> count
    banned: [], // array of userIds
  },
  greetings: {
    groups: {}, // chatId -> { welcome: bool, goodbye: bool }
  },
  botMute: {
    groups: [], // array of chatIds
  },
};

try {
  if (fs.existsSync(STATE_FILE)) {
    const raw = fs.readFileSync(STATE_FILE, 'utf8');
    if (raw.trim()) {
      const parsed = JSON.parse(raw);
      // Shallow merge to keep structure stable
      state = {
        ...state,
        ...parsed,
        moderation: {
          ...state.moderation,
          ...(parsed.moderation || {}),
        },
        greetings: {
          ...state.greetings,
          ...(parsed.greetings || {}),
        },
        botMute: {
          ...state.botMute,
          ...(parsed.botMute || {}),
        },
      };
    }
  }
} catch (err) {
  logError('Failed to load state from disk:', err);
}

function persistState() {
  try {
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf8');
  } catch (err) {
    logError('Failed to save state to disk:', err);
  }
}

export function getState() {
  return state;
}

export function saveState() {
  persistState();
}

export function updateState(updater) {
  updater(state);
  persistState();
}
