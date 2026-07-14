export function buildSessionDraftKey(scope, userId = 'guest') {
  return `draft:${scope}:${userId || 'guest'}`;
}

export function readSessionDraft(key, fallback) {
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function writeSessionDraft(key, value) {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota/storage issues
  }
}

export function clearSessionDraft(key) {
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // ignore
  }
}
