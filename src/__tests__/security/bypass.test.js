/**
 * Security bypass regression tests.
 * Verifies server-side enforcement for the most critical attack vectors.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/supabaseClient', () => {
  const mockRpc = vi.fn();
  const mockFunctionsInvoke = vi.fn();
  return {
    supabase: {
      rpc: mockRpc,
      from: vi.fn(),
      functions: { invoke: mockFunctionsInvoke },
      auth: { getSession: vi.fn().mockResolvedValue({ data: { session: null } }) },
    },
  };
});

import { supabase } from '@/lib/supabaseClient';
import { fetchSecureContent } from '@/lib/secureDataHandler';
import { unlockAnalysis } from '@/lib/unlockService';

beforeEach(() => {
  vi.clearAllMocks();
});

describe('Premium content bypass prevention', () => {
  it('returns null when server has no unlock record for user', async () => {
    supabase.rpc.mockResolvedValue({ data: null, error: null });
    const result = await fetchSecureContent('123', 'daily_match');
    expect(result.data).toBeNull();
    expect(result.error).toBeTruthy();
  });

  it('never passes isUnlocked or override flag to RPC', async () => {
    supabase.rpc.mockResolvedValue({ data: { prediction: 'test' }, error: null });
    await fetchSecureContent('123', 'daily_match');
    const call = supabase.rpc.mock.calls[0][1];
    expect(call).not.toHaveProperty('isUnlocked');
    expect(call).not.toHaveProperty('is_unlocked');
    expect(call).not.toHaveProperty('override');
    expect(call).not.toHaveProperty('p_is_unlocked');
  });

  it('sends only p_analysis_id and p_analysis_type to RPC', async () => {
    supabase.rpc.mockResolvedValue({ data: null, error: null });
    await fetchSecureContent('123', 'daily_match');
    expect(supabase.rpc).toHaveBeenCalledWith('get_premium_content', {
      p_analysis_id: '123',
      p_analysis_type: 'daily_match',
    });
  });

  it('trims whitespace from analysisId and analysisType before sending', async () => {
    supabase.rpc.mockResolvedValue({ data: null, error: null });
    await fetchSecureContent('  123  ', '  daily_match  ');
    expect(supabase.rpc).toHaveBeenCalledWith('get_premium_content', {
      p_analysis_id: '123',
      p_analysis_type: 'daily_match',
    });
  });
});

describe('Ticket unlock — no client-supplied cost', () => {
  it('does not send ticketCost / requiredTickets in request body', async () => {
    supabase.functions.invoke.mockResolvedValue({
      data: { success: true, newTicketBalance: 5 },
      error: null,
    });
    await unlockAnalysis('123', 'daily_match');
    const body = supabase.functions.invoke.mock.calls[0][1]?.body;
    expect(body).not.toHaveProperty('ticketCost');
    expect(body).not.toHaveProperty('ticket_cost');
    expect(body).not.toHaveProperty('requiredTickets');
  });

  it('sends only analysisId and analysisType to edge function', async () => {
    supabase.functions.invoke.mockResolvedValue({
      data: { success: true, newTicketBalance: 5 },
      error: null,
    });
    await unlockAnalysis('123', 'daily_match');
    const body = supabase.functions.invoke.mock.calls[0][1]?.body;
    expect(body.analysisId).toBe('123');
    expect(body.analysisType).toBe('daily_match');
  });

  it('rejects before network call when analysisId is empty', async () => {
    const result = await unlockAnalysis('', 'daily_match');
    expect(result.success).toBe(false);
    expect(supabase.functions.invoke).not.toHaveBeenCalled();
  });

  it('rejects before network call when analysisType is empty', async () => {
    const result = await unlockAnalysis('123', '');
    expect(result.success).toBe(false);
    expect(supabase.functions.invoke).not.toHaveBeenCalled();
  });

  it('surfaces insufficient tickets error from server', async () => {
    supabase.functions.invoke.mockResolvedValue({
      data: { success: false, error: 'Insufficient tickets', currentBalance: 2 },
      error: null,
    });
    const result = await unlockAnalysis('123', 'daily_match');
    expect(result.success).toBe(false);
    expect(result.error).toMatch(/yetersiz/i);
    expect(result.currentBalance).toBe(2);
  });
});
