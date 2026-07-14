import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fetchProfile, updateLastLogin, updateProfile, buildSafeProfileUpdates } from '@/infrastructure/api/profiles.api.js';
import { supabase } from '@/lib/supabaseClient.js';

describe('profiles.api', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    supabase.auth.getSession.mockResolvedValue({
      data: { session: { user: { id: 'user-123' } } },
      error: null,
    });
  });

  it('rejects access to another user’s resource', async () => {
    const result = await fetchProfile('user-999');

    expect(result.data).toBeNull();
    expect(result.error).toEqual({ message: 'Forbidden' });
    expect(supabase.from).not.toHaveBeenCalled();
  });

  it('scopes profile reads to current user', async () => {
    const single = vi.fn().mockResolvedValue({ data: { id: 'user-123' }, error: null });
    const eq = vi.fn().mockReturnValue({ single });
    const select = vi.fn().mockReturnValue({ eq });
    supabase.from.mockReturnValue({ select });

    const result = await fetchProfile('user-123');

    expect(result.error).toBeNull();
    expect(supabase.from).toHaveBeenCalledWith('profiles');
    expect(eq).toHaveBeenCalledWith('id', 'user-123');
  });

  it('does not allow ownerId override', () => {
    expect(buildSafeProfileUpdates({
      name: 'Eco',
      role: 'admin',
      tickets: 999,
      id: 'other-id',
      timezone: 'Europe/Berlin',
    })).toEqual({
      name: 'Eco',
      timezone: 'Europe/Berlin',
    });
  });

  it('uses only safe profile fields in updates', async () => {
    const single = vi.fn().mockResolvedValue({ data: { id: 'user-123' }, error: null });
    const eq = vi.fn().mockReturnValue({ single });
    const update = vi.fn().mockReturnValue({ eq });
    supabase.from.mockReturnValue({ update });

    await updateProfile('user-123', {
      name: 'New Name',
      locale: 'tr',
      role: 'admin',
      tickets: 999,
    });

    expect(update).toHaveBeenCalledWith({
      name: 'New Name',
      locale: 'tr',
    });
    expect(eq).toHaveBeenCalledWith('id', 'user-123');
  });

  it('does not update another user’s profile metadata', async () => {
    const result = await updateProfile('user-999', { name: 'Hack' });

    expect(result.error).toEqual({ message: 'Forbidden' });
    expect(supabase.from).not.toHaveBeenCalled();
  });

  it('scopes last login update to current user', async () => {
    const eq = vi.fn().mockResolvedValue({ error: null });
    const update = vi.fn().mockReturnValue({ eq });
    supabase.from.mockReturnValue({ update });

    const result = await updateLastLogin('user-123');

    expect(result.error).toBeNull();
    expect(eq).toHaveBeenCalledWith('id', 'user-123');
  });
});
