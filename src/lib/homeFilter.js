export const HOME_FILTER_KEYS = ['all', 'live', 'tekli', 'kombine', 'concluded', 'won', 'lost', 'notStarted'];

export const HOME_FILTER_LABELS = {
  all: 'Tümü',
  live: 'Canlı',
  tekli: 'Tekli',
  kombine: 'Kombine',
  concluded: 'Sonuçlanmış',
  won: 'Kazandı',
  lost: 'Kaybetti',
  notStarted: 'Henüz Başlamamış',
};

export const HOME_FILTER_EMPTY_MESSAGES = {
  live: 'Şu anda canlı maç yok',
  concluded: 'Bugün sonuçlanan bahis yok',
  won: 'Bugün kazanan bahis yok',
  lost: 'Bugün kaybeden bahis yok',
  notStarted: 'Henüz başlamamış bahis yok',
  tekli: 'Bugün tekli bahis yok',
  kombine: 'Bugün kombine bahis yok',
};

const PENDING_VALUES = new Set(['Bekleniyor', '', null, undefined]);

function matchStatus(match) {
  const resultStatus = match?.resultStatus ?? match?.result_status ?? null;
  const liveStatusCode = Number(match?.live_status_code ?? match?.liveStatusCode ?? 0);
  const isResolved = !PENDING_VALUES.has(resultStatus);
  const isLive = !isResolved && [1, 2, 3].includes(liveStatusCode);
  const isMackolikFinished = !isResolved && liveStatusCode === 4;
  const isNotStarted = !isResolved && !isLive && liveStatusCode === 0;
  return { resultStatus, isResolved, isLive, isMackolikFinished, isNotStarted };
}

export function matchPassesHomeFilter(match, filter) {
  if (!filter || filter === 'all' || filter === 'tekli' || filter === 'kombine') return true;
  const { resultStatus, isResolved, isLive, isMackolikFinished, isNotStarted } = matchStatus(match);
  switch (filter) {
    case 'live':       return isLive;
    case 'concluded':  return isResolved || isMackolikFinished;
    case 'won':        return resultStatus === 'Kazandı';
    case 'lost':       return resultStatus === 'Kaybetti';
    case 'notStarted': return isNotStarted;
    default:           return true;
  }
}

// Bundle (Roll / Kombine) için filter mantığı:
// - won / lost / concluded: bundle'ın kendi resultStatus'ü kullanılır
// - live / notStarted: bundle bekleniyor durumdaysa alt match'lerin durumuna bakılır
export function bundlePassesHomeFilter(bundle, filter, getMatches = (b) => b?.matches || []) {
  if (!filter || filter === 'all' || filter === 'tekli' || filter === 'kombine') return true;
  const status = matchStatus(bundle);
  switch (filter) {
    case 'won':       return status.resultStatus === 'Kazandı';
    case 'lost':      return status.resultStatus === 'Kaybetti';
    case 'concluded': return status.isResolved;
    case 'live': {
      if (status.isResolved) return false;
      const matches = getMatches(bundle) || [];
      return matches.some((m) => matchPassesHomeFilter(m, 'live'));
    }
    case 'notStarted': {
      if (status.isResolved) return false;
      const matches = getMatches(bundle) || [];
      if (matches.length === 0) return true;
      return matches.every((m) => matchPassesHomeFilter(m, 'notStarted'));
    }
    default: return true;
  }
}

// Section-level visibility for the "Tekli" / "Kombine" type filters.
export function sectionVisibleForHomeFilter(sectionType, filter) {
  if (!filter || filter === 'all') return true;
  if (filter === 'tekli')   return sectionType === 'tekli';
  if (filter === 'kombine') return sectionType === 'kombine';
  return true;
}

// Durum bazlı filtreler (live/concluded/won/lost/notStarted). Section'lar bu
// filtreler için boşsa kendilerini tamamen gizlerler.
export function isStatusHomeFilter(filter) {
  return ['live', 'concluded', 'won', 'lost', 'notStarted'].includes(filter);
}
