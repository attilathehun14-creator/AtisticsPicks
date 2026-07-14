// Shared time/date formatters. Replaces duplicate implementations that lived
// in multiple components/pages (formatTime in 4 files, formatRelative in 2).
// Keep narrow + single-purpose — large i18n date formatting belongs to date-fns.

// HH:mm or HH:mm:ss → "HH:mm". Returns '--:--' when input is empty/invalid.
export function formatHHmm(value) {
  if (!value) return '--:--';
  return String(value).slice(0, 5);
}

// ISO timestamp → "az önce", "X dk önce", "X sa önce", "X gün önce", or absolute
// date for older than ~30 days. Returns '—' for null/empty input.
export function formatRelativeTime(iso) {
  if (!iso) return '—';
  const diff = Date.now() - new Date(iso).getTime();
  if (diff < 60_000) return 'az önce';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} dk önce`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} sa önce`;
  if (diff < 30 * 86_400_000) return `${Math.floor(diff / 86_400_000)} gün önce`;
  return new Date(iso).toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: 'short',
    year: '2-digit',
  });
}
