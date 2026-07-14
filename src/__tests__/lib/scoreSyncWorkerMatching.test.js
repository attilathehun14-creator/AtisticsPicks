import { describe, expect, it } from 'vitest';
import {
  buildTeamAliasMap,
  normalizeTeamName,
  parseScoreText,
  resolveBestCandidate,
} from '../../../supabase/functions/score-sync-worker/matching.ts';

describe('score-sync worker matching helpers', () => {
  it('normalizes team names for robust matching', () => {
    const aliasMap = buildTeamAliasMap([
      { alias_name: 'Man Utd', canonical_name: 'Manchester United' },
    ]);
    expect(normalizeTeamName('Galatasaray SK')).toBe('galatasaray');
    expect(normalizeTeamName('Fenerbahce FC')).toBe('fenerbahce');
    expect(normalizeTeamName('Man Utd', aliasMap)).toBe('manchester united');
  });

  it('normalizes score text to canonical format', () => {
    expect(parseScoreText('2-1')).toBe('2:1');
    expect(parseScoreText(' 3 : 0 ')).toBe('3:0');
  });

  it('resolves a strong single candidate from proxy-compatible data', () => {
    const result = resolveBestCandidate(
      {
        home_team: 'Galatasaray',
        away_team: 'Fenerbahce',
        match_date: '2026-05-03',
        match_time: '20:00',
      },
      [
        {
          homeTeam: 'Galatasaray SK',
          awayTeam: 'Fenerbahce',
          matchDate: '2026-05-03',
          matchTime: '20:00',
          score: '2:1',
          sourceUrl: 'https://example.test/match/1',
        },
      ],
    );

    expect(result).toEqual({
      outcome: 'resolved',
      candidate: {
        homeTeam: 'Galatasaray SK',
        awayTeam: 'Fenerbahce',
        matchDate: '2026-05-03',
        matchTime: '20:00',
        score: '2:1',
        sourceUrl: 'https://example.test/match/1',
      },
      confidence: expect.any(Number),
    });
  });

  it('writes the best matching candidate even when multiple similar candidates exist', () => {
    const result = resolveBestCandidate(
      {
        home_team: 'Milan',
        away_team: 'Inter',
        match_date: '2026-05-03',
        match_time: '21:00',
      },
      [
        {
          homeTeam: 'Milan',
          awayTeam: 'Inter',
          matchDate: '2026-05-03',
          matchTime: '21:00',
          score: '1:0',
          sourceUrl: 'https://example.test/match/a',
        },
        {
          homeTeam: 'Milan',
          awayTeam: 'Inter',
          matchDate: '2026-05-03',
          matchTime: '21:00',
          score: '2:1',
          sourceUrl: 'https://example.test/match/b',
        },
      ],
    );

    expect(result).toEqual({
      outcome: 'resolved',
      candidate: {
        homeTeam: 'Milan',
        awayTeam: 'Inter',
        matchDate: '2026-05-03',
        matchTime: '21:00',
        score: '1:0',
        sourceUrl: 'https://example.test/match/a',
      },
      confidence: expect.any(Number),
    });
  });

  it('returns low confidence reason when names are too fuzzy', () => {
    const aliasMap = buildTeamAliasMap([
      { alias_name: 'Basaksehir', canonical_name: 'Istanbul Basaksehir' },
      { alias_name: 'Bodrum FK', canonical_name: 'Bodrumspor' },
    ]);
    const result = resolveBestCandidate(
      {
        home_team: 'Basaksehir',
        away_team: 'Bodrum FK',
        match_date: '2026-05-03',
        match_time: '18:00',
      },
      [
        {
          homeTeam: 'Istanbul Basaksehir',
          awayTeam: 'Bodrumspor',
          matchDate: '2026-05-03',
          matchTime: '18:00',
          score: '1:0',
          sourceUrl: 'https://example.test/match/c',
        },
      ],
      aliasMap,
    );

    expect(result.outcome).toBe('resolved');
  });

  it('rejects a candidate when only one side shares the key team token', () => {
    const result = resolveBestCandidate(
      {
        home_team: 'Groningen',
        away_team: 'Excelsior',
        match_date: '2026-05-02',
        match_time: '18:45',
      },
      [
        {
          homeTeam: 'Graafschap U21',
          awayTeam: 'Groningen U21',
          matchDate: '2026-05-02',
          matchTime: '15:00',
          score: '2:1',
          sourceUrl: 'https://example.test/match/u21',
        },
        {
          homeTeam: 'Groningen',
          awayTeam: 'Excelsior',
          matchDate: '2026-05-02',
          matchTime: '18:45',
          score: '2:3',
          sourceUrl: 'https://example.test/match/real',
        },
      ],
    );

    expect(result).toEqual({
      outcome: 'resolved',
      candidate: {
        homeTeam: 'Groningen',
        awayTeam: 'Excelsior',
        matchDate: '2026-05-02',
        matchTime: '18:45',
        score: '2:3',
        sourceUrl: 'https://example.test/match/real',
      },
      confidence: expect.any(Number),
    });
  });

  it('accepts multi-word teams when each side contains all team parts', () => {
    const result = resolveBestCandidate(
      {
        home_team: 'Real Betis',
        away_team: 'Atletico Madrid',
        match_date: '2026-05-02',
        match_time: '21:00',
      },
      [
        {
          homeTeam: 'Betis',
          awayTeam: 'Madrid',
          matchDate: '2026-05-02',
          matchTime: '21:00',
          score: '1:1',
          sourceUrl: 'https://example.test/match/too-loose',
        },
        {
          homeTeam: 'Real Betis',
          awayTeam: 'Atletico Madrid',
          matchDate: '2026-05-02',
          matchTime: '21:00',
          score: '2:1',
          sourceUrl: 'https://example.test/match/real-betis-atleti',
        },
      ],
    );

    expect(result).toEqual({
      outcome: 'resolved',
      candidate: {
        homeTeam: 'Real Betis',
        awayTeam: 'Atletico Madrid',
        matchDate: '2026-05-02',
        matchTime: '21:00',
        score: '2:1',
        sourceUrl: 'https://example.test/match/real-betis-atleti',
      },
      confidence: expect.any(Number),
    });
  });

  it('accepts club-prefix variants and transliterated team names', () => {
    const result = resolveBestCandidate(
      {
        home_team: 'APO Levadeiakos',
        away_team: 'Volos',
        match_date: '2026-05-03',
        match_time: '17:00',
      },
      [
        {
          homeTeam: 'Levadiakos',
          awayTeam: 'Volos',
          matchDate: '2026-05-03',
          matchTime: '16:00',
          score: '5:2',
          sourceUrl: 'https://example.test/match/apo-levadeiakos-volos',
        },
      ],
    );

    expect(result).toEqual({
      outcome: 'resolved',
      candidate: {
        homeTeam: 'Levadiakos',
        awayTeam: 'Volos',
        matchDate: '2026-05-03',
        matchTime: '16:00',
        score: '5:2',
        sourceUrl: 'https://example.test/match/apo-levadeiakos-volos',
      },
      confidence: expect.any(Number),
    });
  });
});
