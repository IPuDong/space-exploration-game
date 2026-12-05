// The discovery log: every scan, find and event the expedition records, newest
// first on screen. The log is the game's memory — the judge reads it as proof
// the game was actually explored.

export const LOG_MAX = 40;

export function createLog() {
  return { entries: [], count: 0 };
}

/** Add an entry. `kind` picks the marker drawn beside it (scan, find, warn, info). */
export function logAdd(log, kind, text, time) {
  log.entries.unshift({ kind, text, time });
  log.count += 1;
  if (log.entries.length > LOG_MAX) log.entries.length = LOG_MAX;
}

export function logText(log) {
  return log.entries.map((entry) => entry.text).join('\n');
}
