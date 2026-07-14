import { supabase } from './supabaseClient';
import DOMPurify from 'dompurify';

function sanitizeText(text) {
  if (!text) return '';
  return DOMPurify.sanitize(text, {
    ALLOWED_TAGS: [],
    ALLOWED_ATTR: [],
    KEEP_CONTENT: true,
  });
}

function validatePopupParameters(title, content, options = {}) {
  if (!title || typeof title !== 'string' || title.trim() === '') {
    return { isValid: false, error: 'Başlık gereklidir' };
  }

  if (!content || typeof content !== 'string' || content.trim() === '') {
    return { isValid: false, error: 'İçerik gereklidir' };
  }

  if (title.length > 255) {
    return { isValid: false, error: 'Başlık 255 karakterden uzun olamaz' };
  }

  if (content.length > 5000) {
    return { isValid: false, error: 'İçerik 5000 karakterden uzun olamaz' };
  }

  if (options.imageUrl && typeof options.imageUrl !== 'string') {
    return { isValid: false, error: 'Geçersiz görsel alanı' };
  }

  if (options.imageUrl && options.imageUrl.length > 2048) {
    return { isValid: false, error: 'Görsel bağlantısı çok uzun' };
  }

  const displaySeconds = Number(options.displaySeconds ?? 10);
  if (!Number.isInteger(displaySeconds) || displaySeconds < 1 || displaySeconds > 60) {
    return { isValid: false, error: 'Gösterim süresi 1 ile 60 saniye arasında olmalıdır' };
  }

  const targetType = options.targetType || 'all';
  if (!['all', 'user'].includes(targetType)) {
    return { isValid: false, error: 'Geçersiz hedef tipi' };
  }

  if (targetType === 'user' && !options.targetUserId) {
    return { isValid: false, error: 'Pop-up için bir kullanıcı seçmelisiniz' };
  }

  return { isValid: true };
}

async function getFunctionErrorMessage(error, fallback) {
  const response = error?.context;

  if (response && typeof response.json === 'function') {
    try {
      const payload = await response.clone().json();
      if (payload?.error) return payload.error;
      if (payload?.message) return payload.message;
    } catch {
      // ignore
    }
  }

  return fallback;
}

export async function getAllPopupAnnouncements() {
  const { data, error } = await supabase.rpc('get_all_popup_announcements');

  if (error) {
    console.error('[popupAnnouncementService] Fetch error:', error);
    return [];
  }

  return (data || []).map((popup) => ({
    ...popup,
    title: sanitizeText(popup.title),
    content: sanitizeText(popup.content),
  }));
}

export async function createPopupAnnouncement(title, content, options = {}) {
  const validation = validatePopupParameters(title, content, options);
  if (!validation.isValid) return { success: false, error: validation.error };

  const { data, error } = await supabase.rpc('create_popup_announcement', {
    p_title: sanitizeText(title),
    p_content: sanitizeText(content),
    p_image_url: options.imageUrl ? sanitizeText(options.imageUrl) : null,
    p_display_seconds: Number(options.displaySeconds ?? 10),
    p_target_type: options.targetType === 'user' ? 'user' : 'all',
    p_target_user_id: options.targetType === 'user' ? options.targetUserId : null,
  });

  if (error) {
    const message = await getFunctionErrorMessage(error, 'Pop-up duyurusu oluşturulamadı');
    return { success: false, error: message };
  }

  const result = data?.[0];
  return {
    success: result?.success || false,
    message: result?.message,
    popupId: result?.popup_id,
    createdAt: result?.created_at,
    error: result?.error,
  };
}

export async function updatePopupAnnouncement(popupId, title, content, options = {}) {
  if (!popupId || typeof popupId !== 'number') {
    return { success: false, error: 'Geçersiz pop-up ID' };
  }

  const validation = validatePopupParameters(title, content, options);
  if (!validation.isValid) return { success: false, error: validation.error };

  const { data, error } = await supabase.rpc('update_popup_announcement', {
    p_popup_id: popupId,
    p_title: sanitizeText(title),
    p_content: sanitizeText(content),
    p_image_url: options.imageUrl ? sanitizeText(options.imageUrl) : null,
    p_display_seconds: Number(options.displaySeconds ?? 10),
    p_target_type: options.targetType === 'user' ? 'user' : 'all',
    p_target_user_id: options.targetType === 'user' ? options.targetUserId : null,
  });

  if (error) {
    const message = await getFunctionErrorMessage(error, 'Pop-up duyurusu güncellenemedi');
    return { success: false, error: message };
  }

  const result = data?.[0];
  return {
    success: result?.success || false,
    message: result?.message,
    updatedAt: result?.updated_at,
    error: result?.error,
  };
}

export async function deletePopupAnnouncement(popupId) {
  if (!popupId || typeof popupId !== 'number') {
    return { success: false, error: 'Geçersiz pop-up ID' };
  }

  const { data, error } = await supabase.rpc('delete_popup_announcement', {
    p_popup_id: popupId,
  });

  if (error) {
    const message = await getFunctionErrorMessage(error, 'Pop-up duyurusu silinemedi');
    return { success: false, error: message };
  }

  const result = data?.[0];
  return {
    success: result?.success || false,
    message: result?.message,
    deletedAt: result?.deleted_at,
    error: result?.error,
  };
}
