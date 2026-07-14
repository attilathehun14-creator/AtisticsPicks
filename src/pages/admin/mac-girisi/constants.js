// Shared constants and small utilities for the mac-girisi (match-entry) flows.
// Extracted from AdminMacGirisiPage.jsx so that per-form components (Daily,
// Player, Imza, Kombine, Roll) can be split into their own files without
// duplicating these tables.

export const DAILY_CATEGORIES = [
  'Whatsapp Special',
  'NBA Whatsapp Special',
  'Delux',
  "Atilla'nın Seçimi",
  'İmza Maçı',
  'Ücretsiz',
];

export const RESULT_STATUSES = ['Bekleniyor', 'Kazandı', 'Kaybetti', 'İptal'];

export const ANALYST_PRESETS = ['Atilla Arda Bora', 'Diğer'];

export const KOMBINE_CATEGORIES = ['Günün Kombinesi', 'Whatsapp Special', 'Delux'];
export const ROLL_CATEGORIES    = ['Whatsapp Special Roll', 'Whatsapp Special', 'NBA Whatsapp Special'];

export const todayISO = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// HH:mm input formatter — drops non-digits/colons, auto-inserts ":" after two
// characters, clamps to 5 chars. Behaviour preserved exactly from the original
// inline implementation in AdminMacGirisiPage.
export const formatTimeInput = (value) => {
  let next = String(value || '').replace(/[^0-9:]/g, '');

  if (!next.includes(':') && next.length > 2) {
    next = `${next.slice(0, 2)}:${next.slice(2)}`;
  } else if (next.length === 2 && /^[0-9]{2}$/.test(next)) {
    next = `${next}:`;
  }

  return next.slice(0, 5);
};

// Odds formatter: leading digit + auto-dot + up to 2 decimal places.
// Behaviour preserved exactly from the original inline implementation
// (designed for odds in the 1.00-9.99 range).
export const formatOddInput = (value) => {
  let next = String(value || '').replace(/[^0-9.]/g, '');

  if (!next) return '';

  if (!next.includes('.') && next.length > 1) {
    next = `${next.slice(0, 1)}.${next.slice(1)}`;
  } else if (next.length === 1 && /^[0-9]$/.test(next)) {
    next = `${next}.`;
  }

  const [whole = '', decimal = ''] = next.split('.');
  return `${whole.slice(0, 1)}${next.includes('.') ? `.${decimal.slice(0, 2)}` : ''}`;
};
