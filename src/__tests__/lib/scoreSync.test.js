import { describe, expect, it } from 'vitest';
import {
  getScorePresentation,
  isConcludedResultStatus,
  isScoreSyncEligibleDate,
  SCORE_SYNC_STATUS,
} from '@/lib/scoreSync.js';

describe('scoreSync helpers', () => {
  it('detects concluded result statuses', () => {
    expect(isConcludedResultStatus('Kazandı')).toBe(true);
    expect(isConcludedResultStatus('Kaybetti')).toBe(true);
    expect(isConcludedResultStatus('Bekleniyor')).toBe(false);
  });

  it('accepts only dates on or after cutoff for score sync', () => {
    expect(isScoreSyncEligibleDate('2026-05-01')).toBe(true);
    expect(isScoreSyncEligibleDate('2026-05-03')).toBe(true);
    expect(isScoreSyncEligibleDate('2026-04-30')).toBe(false);
  });

  it('shows resolved score when score exists', () => {
    expect(getScorePresentation({
      resultStatus: 'Kazandı',
      matchScore: '2:1',
      scoreSyncStatus: SCORE_SYNC_STATUS.RESOLVED,
      matchDate: '2026-05-03',
    })).toEqual({
      show: true,
      value: '2:1',
      pendingLabel: null,
      resolved: true,
    });
  });

  it('shows pending placeholder for concluded eligible matches without score', () => {
    expect(getScorePresentation({
      resultStatus: 'Kaybetti',
      matchScore: null,
      scoreSyncStatus: SCORE_SYNC_STATUS.PENDING,
      matchDate: '2026-05-03',
    })).toEqual({
      show: true,
      value: '-:-',
      pendingLabel: 'Beklemede',
      resolved: false,
    });
  });

  it('does not show placeholder for pre-cutoff matches', () => {
    expect(getScorePresentation({
      resultStatus: 'Kaybetti',
      matchScore: null,
      scoreSyncStatus: SCORE_SYNC_STATUS.PENDING,
      matchDate: '2026-04-28',
    })).toEqual({
      show: false,
      value: null,
      pendingLabel: null,
      resolved: false,
    });
  });
});
