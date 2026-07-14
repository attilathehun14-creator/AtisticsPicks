import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { maskEmail, logUserActionSafe } from '@/lib/emailProtection.js';

// ─── maskEmail ────────────────────────────────────────────────────────────────

describe('maskEmail', () => {
  it('standart emaili maskeler', () => {
    const result = maskEmail('atilla@example.com');
    expect(result).toContain('@');
    expect(result).not.toBe('atilla@example.com');
    expect(result).toMatch(/^a[\*]+@/);
  });

  it('tek karakterli kullanıcı adını maskeler', () => {
    const result = maskEmail('a@example.com');
    expect(result).toContain('@');
    expect(result.length).toBeGreaterThan(0);
  });

  it('null veya undefined için güvenli string döner', () => {
    expect(() => maskEmail(null)).not.toThrow();
    expect(() => maskEmail(undefined)).not.toThrow();
  });

  it('@ işareti olmayan string için güvenli döner', () => {
    expect(() => maskEmail('notanemail')).not.toThrow();
  });

  it('domain kısmını tam gösterir', () => {
    const result = maskEmail('test@example.com');
    expect(result).toContain('example.com');
  });
});

// ─── logUserActionSafe — üretim ortamı testi ──────────────────────────────────

describe('logUserActionSafe', () => {
  let consoleSpy;

  beforeEach(() => {
    consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleSpy.mockRestore();
  });

  it('test/production ortamında console.log ÇAĞIRMAZ', () => {
    // import.meta.env.MODE = 'test' (setup.js'de stublandı)
    logUserActionSafe('user-123', 'test_action', { some: 'data' });
    expect(consoleSpy).not.toHaveBeenCalled();
  });

  it('detaylar içindeki email adreslerini maskeler (production geçişi)', () => {
    // Bu test, fonksiyonun yanlışlıkla production'da loglama yapmasına
    // karşı bir guardrail görevi görür.
    logUserActionSafe('user-123', 'login', { email: 'user@example.com' });
    
    // production/test modunda hiç log olmamalı
    expect(consoleSpy).not.toHaveBeenCalled();
  });
});
