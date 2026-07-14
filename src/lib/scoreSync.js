export const SCORE_SYNC_CUTOFF = '2026-05-01';

export const SCORE_SYNC_STATUS = {
  IDLE: 'idle',
  PENDING: 'pending',
  RESOLVED: 'resolved',
  FAILED: 'failed',
};

const CONCLUDED_STATUSES = new Set(['kazandı', 'won', 'kaybetti', 'lost']);

export const isConcludedResultStatus = (status) => {
  if (!status) return false;
  return CONCLUDED_STATUSES.has(String(status).trim().toLowerCase());
};

export const hasScoreValue = (score) => typeof score === 'string' && score.trim().length > 0;

export const normalizeDateString = (value) => {
  if (!value) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
    return null;
  }

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }

  return null;
};

export const isScoreSyncEligibleDate = (value) => {
  const normalized = normalizeDateString(value);
  if (!normalized) return false;
  return normalized >= SCORE_SYNC_CUTOFF;
};

export const getScorePresentation = ({
  resultStatus,
  matchScore,
  scoreSyncStatus,
  matchDate,
}) => {
  const concluded = isConcludedResultStatus(resultStatus);
  if (!concluded) {
    return {
      show: false,
      value: null,
      pendingLabel: null,
      resolved: false,
    };
  }

  if (hasScoreValue(matchScore)) {
    return {
      show: true,
      value: matchScore.trim(),
      pendingLabel: null,
      resolved: true,
    };
  }

  if (!isScoreSyncEligibleDate(matchDate)) {
    return {
      show: false,
      value: null,
      pendingLabel: null,
      resolved: false,
    };
  }

  const normalizedSyncStatus = typeof scoreSyncStatus === 'string'
    ? scoreSyncStatus.trim().toLowerCase()
    : SCORE_SYNC_STATUS.IDLE;

  if (
    normalizedSyncStatus === SCORE_SYNC_STATUS.IDLE ||
    normalizedSyncStatus === SCORE_SYNC_STATUS.PENDING ||
    normalizedSyncStatus === SCORE_SYNC_STATUS.FAILED
  ) {
    return {
      show: true,
      value: '-:-',
      pendingLabel: 'Beklemede',
      resolved: false,
    };
  }

  return {
    show: false,
    value: null,
    pendingLabel: null,
    resolved: false,
  };
};
