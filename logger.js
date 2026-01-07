export function formatTimestamp() {
  return new Date().toISOString();
}

export function logInfo(...args) {
  console.log(`[${formatTimestamp()}]`, ...args);
}

export function logWarn(...args) {
  console.warn(`[${formatTimestamp()}]`, ...args);
}

export function logError(...args) {
  console.error(`[${formatTimestamp()}]`, ...args);
}
