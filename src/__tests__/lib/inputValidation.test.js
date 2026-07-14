import { describe, it, expect } from 'vitest';
import {
  validateEmail,
  validatePassword,
  validateUsername,
  validateText,
} from '@/lib/inputValidation.js';

// ─── validateEmail ────────────────────────────────────────────────────────────

describe('validateEmail', () => {
  it('geçerli email adresini kabul eder', () => {
    expect(validateEmail('user@example.com').isValid).toBe(true);
    expect(validateEmail('user+tag@domain.co').isValid).toBe(true);
  });

  it('boş string reddeder', () => {
    expect(validateEmail('').isValid).toBe(false);
  });

  it('@ işareti olmayan emaili reddeder', () => {
    expect(validateEmail('notanemail').isValid).toBe(false);
  });

  it('domain olmayan emaili reddeder', () => {
    expect(validateEmail('user@').isValid).toBe(false);
  });

  it('XSS payload içeren emaili reddeder', () => {
    expect(validateEmail('<script>alert(1)</script>@evil.com').isValid).toBe(false);
  });

  it('maksimum uzunluğu aşan emaili reddeder', () => {
    const longEmail = 'a'.repeat(250) + '@x.com';
    expect(validateEmail(longEmail).isValid).toBe(false);
  });
});

// ─── validatePassword ─────────────────────────────────────────────────────────

describe('validatePassword', () => {
  it('güçlü şifreyi kabul eder', () => {
    expect(validatePassword('StrongPass1!').isValid).toBe(true);
  });

  it('çok kısa şifreyi reddeder', () => {
    expect(validatePassword('Ab1!').isValid).toBe(false);
  });

  it('sadece harf içeren şifreyi KABUL eder (implementasyon sadece uzunluk + XSS kontrolü yapar)', () => {
    // validatePassword karmaşıklık gerektirmiyor; yalnızca uzunluk ve XSS.
    // Bu test implementasyonun mevcut kurallarını belgeler.
    expect(validatePassword('onlyletters').isValid).toBe(true);
  });

  it('boş şifreyi reddeder', () => {
    expect(validatePassword('').isValid).toBe(false);
  });
});

// ─── validateUsername ─────────────────────────────────────────────────────────

describe('validateUsername', () => {
  it('geçerli kullanıcı adını kabul eder', () => {
    expect(validateUsername('Atilla').isValid).toBe(true);
    expect(validateUsername('user_123').isValid).toBe(true);
  });

  it('Türkçe karakter içeren gerçek isimleri kabul eder', () => {
    expect(validateUsername('Ferdi Özbegen').isValid).toBe(true);
    expect(validateUsername('Çağla Şimşek').isValid).toBe(true);
  });

  it('2 karakterli kullanıcı adını KABUL eder (minimum 2 karakter)', () => {
    // Gerçek implementasyon: minLength = 2. 'ab' geçerli.
    expect(validateUsername('ab').isValid).toBe(true);
  });

  it('1 karakterli kullanıcı adını reddeder', () => {
    expect(validateUsername('a').isValid).toBe(false);
  });

  it('XSS içeren kullanıcı adını reddeder', () => {
    expect(validateUsername('<script>').isValid).toBe(false);
  });

  it('boş string reddeder', () => {
    expect(validateUsername('').isValid).toBe(false);
  });
});

// ─── validateText — KRİTİK REGRESSION TESTİ ──────────────────────────────────

describe('validateText — SQL keyword regression', () => {
  // Bu test, daha önce mevcut olan SQL keyword false-positive hatasının
  // geri dönmediğini garanti eder. Bu bloğun hiçbir zaman kaldırılmaması gerekir.

  it('SQL anahtar kelimesi içeren meşru makale içeriğini KABUL eder', () => {
    const articleContent = 'Bu makalede SELECT your best option konusu ele alınmaktadır.';
    expect(validateText(articleContent).isValid).toBe(true);
  });

  it('"CREATE account" ifadesi içeren normal metni kabul eder', () => {
    expect(validateText('Please CREATE an account to continue.').isValid).toBe(true);
  });

  it('"DELETE" kelimesi geçen normal cümleyi kabul eder', () => {
    expect(validateText('Please DELETE the selected items from the list.').isValid).toBe(true);
  });

  it('"INSERT coin" gibi normal İngilizce kullanımı kabul eder', () => {
    expect(validateText('INSERT coin to continue playing.').isValid).toBe(true);
  });

  it('boş metin için isValid false döner', () => {
    expect(validateText('').isValid).toBe(false);
  });


  it('XSS payload içeren metni reddeder', () => {
    expect(validateText('<script>alert("xss")</script>').isValid).toBe(false);
  });

  it('çok uzun metni reddeder (> max uzunluk)', () => {
    const longText = 'a'.repeat(10001);
    expect(validateText(longText).isValid).toBe(false);
  });
});
