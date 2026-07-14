import { useState, useEffect } from 'react';

// useState wrapper that persists to sessionStorage / localStorage automatically.
// Replaces the manual useState + read-on-mount + write-on-change pattern that
// was being duplicated in 4+ places (AdminMatchResultPage alone had four).
//
// Usage:
//   const [open, setOpen] = useStickyState('terminal-open', false);            // sessionStorage by default
//   const [draft, setDraft] = useStickyState('match-draft', {}, 'local');      // localStorage
//
// Values are JSON-serialized. If parsing fails (corrupt storage), the default
// is used. Storage failures (private mode, quota) are silently swallowed.
export function useStickyState(key, defaultValue, storageType = 'session') {
  const storage = typeof window === 'undefined'
    ? null
    : (storageType === 'local' ? window.localStorage : window.sessionStorage);

  const [value, setValue] = useState(() => {
    if (!storage) return defaultValue;
    try {
      const raw = storage.getItem(key);
      if (raw == null) return defaultValue;
      return JSON.parse(raw);
    } catch {
      return defaultValue;
    }
  });

  useEffect(() => {
    if (!storage) return;
    try {
      storage.setItem(key, JSON.stringify(value));
    } catch { /* quota / private mode */ }
  }, [key, value, storage]);

  return [value, setValue];
}
