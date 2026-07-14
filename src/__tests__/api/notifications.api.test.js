import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as notificationsApi from '@/infrastructure/api/notifications.api.js';

// Supabase zaten setup.js'de mock'landı. Burada dönüş değerlerini override ediyoruz.
import { supabase } from '@/lib/supabaseClient.js';

describe('notifications.api', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    supabase.auth.getSession.mockResolvedValue({
      data: { session: { user: { id: 'user-123' } } },
      error: null,
    });
  });

  describe('fetchNotifications', () => {
    it('userId ile doğru tablodan sorgu yapar', async () => {
      const mockData = [
        { id: '1', message: 'Test bildirim', is_read: false, created_at: new Date().toISOString() },
      ];
      
      supabase.from.mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue({ data: mockData, error: null }),
      });

      const { data, error } = await notificationsApi.fetchNotifications('user-123');
      
      expect(error).toBeNull();
      expect(data).toHaveLength(1);
      expect(data[0].id).toBe('1');
      expect(supabase.from).toHaveBeenCalledWith('notifications');
    });

    it('Supabase hatası durumunda error döner', async () => {
      const mockError = { message: 'Connection failed', code: '500' };
      
      supabase.from.mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue({ data: null, error: mockError }),
      });

      const { data, error } = await notificationsApi.fetchNotifications('user-123');
      
      expect(error).toEqual(mockError);
    });

    it('userId olmadan çağrıldığında sorun çıkarmaz', async () => {
      supabase.from.mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue({ data: [], error: null }),
      });

      const { data } = await notificationsApi.fetchNotifications('');
      expect(Array.isArray(data)).toBe(true);
    });

    it('rejects access to another user’s resource', async () => {
      const { data, error } = await notificationsApi.fetchNotifications('user-999');

      expect(data).toEqual([]);
      expect(error).toEqual({ message: 'Forbidden' });
      expect(supabase.from).not.toHaveBeenCalled();
    });
  });

  describe('markNotificationsRead', () => {
    it('belirtilen ID\'leri is_read=true olarak günceller', async () => {
      const updateMock = vi.fn().mockResolvedValue({ error: null });
      
      supabase.from.mockReturnValue({
        update: vi.fn().mockReturnThis(),
        in: vi.fn().mockReturnThis(),
        eq: updateMock,
      });

      const { error } = await notificationsApi.markNotificationsRead('user-123', ['notif-1', 'notif-2']);
      expect(error).toBeNull();
    });

    it('does not update another user’s notifications', async () => {
      const { error } = await notificationsApi.markNotificationsRead('user-999', ['notif-1']);

      expect(error).toEqual({ message: 'Forbidden' });
      expect(supabase.from).not.toHaveBeenCalled();
    });
  });

  describe('deleteNotificationById', () => {
    it('doğru user ve notification ID ile silme yapar', async () => {
      // .delete().eq('id',...).eq('user_id',...) zinciri için her .eq()
      // bir sonrakini döndürmesi gerekir.
      const eq2 = vi.fn().mockResolvedValue({ error: null });
      const eq1 = vi.fn().mockReturnValue({ eq: eq2 });
      const deleteFn = vi.fn().mockReturnValue({ eq: eq1 });

      supabase.from.mockReturnValue({ delete: deleteFn });

      const { error } = await notificationsApi.deleteNotificationById('user-123', 'notif-1');
      expect(error).toBeNull();
      expect(supabase.from).toHaveBeenCalledWith('notifications');
      expect(deleteFn).toHaveBeenCalled();
      expect(eq1).toHaveBeenCalledWith('id', 'notif-1');
      expect(eq2).toHaveBeenCalledWith('user_id', 'user-123');
    });

    it('does not delete another user’s notification', async () => {
      const { error } = await notificationsApi.deleteNotificationById('user-999', 'notif-1');

      expect(error).toEqual({ message: 'Forbidden' });
      expect(supabase.from).not.toHaveBeenCalled();
    });
  });
});
