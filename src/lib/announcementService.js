
/**
 * Announcement Service
 * Banner announcement service.
 * This module intentionally manages only the classic banner announcement flow.
 */

import { supabase } from './supabaseClient';
import DOMPurify from 'dompurify';

/**
 * Validates announcement parameters
 */
function validateAnnouncementParameters(title, content) {
  if (!title || typeof title !== 'string' || title.trim() === '') {
    return { isValid: false, error: 'Başlık gereklidir' };
  }

  if (title.length > 255) {
    return { isValid: false, error: 'Başlık 255 karakterden uzun olamaz' };
  }

  if (!content || typeof content !== 'string' || content.trim() === '') {
    return { isValid: false, error: 'İçerik gereklidir' };
  }

  if (content.length > 5000) {
    return { isValid: false, error: 'İçerik 5000 karakterden uzun olamaz' };
  }

  return { isValid: true };
}

/**
 * Sanitizes text using DOMPurify to prevent XSS
 */
function sanitizeText(text) {
  if (!text) return '';
  
  // Remove all HTML tags and dangerous content
  return DOMPurify.sanitize(text, {
    ALLOWED_TAGS: [],
    ALLOWED_ATTR: [],
    KEEP_CONTENT: true
  });
}

async function getFunctionErrorMessage(error, fallback) {
  const response = error?.context;

  if (response && typeof response.json === 'function') {
    try {
      const payload = await response.clone().json();
      if (payload?.error) return payload.error;
      if (payload?.message) return payload.message;
    } catch {
      // Fall back to generic handling below.
    }
  }

  if (error?.message?.includes('Forbidden')) {
    return 'Bu işlem için yönetici yetkisi gereklidir';
  }

  return fallback;
}

/**
 * Creates a new announcement (admin only)
 */
export async function createAnnouncement(title, content) {
  // Validate parameters
  const validation = validateAnnouncementParameters(title, content);
  if (!validation.isValid) {
    return { success: false, error: validation.error };
  }

  // Sanitize inputs
  const sanitizedTitle = sanitizeText(title);
  const sanitizedContent = sanitizeText(content);
  try {
    const { data, error } = await supabase.functions.invoke('create-announcement', {
      body: {
        title: sanitizedTitle,
        content: sanitizedContent,
      }
    });

    if (error) {
      console.error('[announcementService] Create error:', error);
      const message = await getFunctionErrorMessage(error, 'Duyuru oluşturulamadı');
      return { 
        success: false, 
        error: message
      };
    }

    return {
      success: data?.success || false,
      message: data?.message,
      announcementId: data?.announcementId,
      createdAt: data?.createdAt,
      error: data?.error
    };

  } catch (error) {
    console.error('[announcementService] Unexpected error:', error);
    return { success: false, error: 'Beklenmeyen bir hata oluştu' };
  }
}

/**
 * Updates an existing announcement (admin only)
 */
export async function updateAnnouncement(announcementId, title, content) {
  // Validate announcement ID
  if (!announcementId || typeof announcementId !== 'number') {
    return { success: false, error: 'Geçersiz duyuru ID' };
  }

  // Validate parameters
  const validation = validateAnnouncementParameters(title, content);
  if (!validation.isValid) {
    return { success: false, error: validation.error };
  }

  // Sanitize inputs
  const sanitizedTitle = sanitizeText(title);
  const sanitizedContent = sanitizeText(content);
  try {
    const { data, error } = await supabase.functions.invoke('update-announcement', {
      body: {
        announcementId,
        title: sanitizedTitle,
        content: sanitizedContent,
      }
    });

    if (error) {
      console.error('[announcementService] Update error:', error);
      const message = await getFunctionErrorMessage(error, 'Duyuru güncellenemedi');
      return { 
        success: false, 
        error: message
      };
    }

    return {
      success: data?.success || false,
      message: data?.message,
      oldTitle: data?.oldTitle,
      newTitle: data?.newTitle,
      updatedAt: data?.updatedAt,
      error: data?.error
    };

  } catch (error) {
    console.error('[announcementService] Unexpected error:', error);
    return { success: false, error: 'Beklenmeyen bir hata oluştu' };
  }
}

/**
 * Deletes an announcement (admin only)
 */
export async function deleteAnnouncement(announcementId) {
  // Validate announcement ID
  if (!announcementId || typeof announcementId !== 'number') {
    return { success: false, error: 'Geçersiz duyuru ID' };
  }

  try {
    const { data, error } = await supabase.functions.invoke('delete-announcement', {
      body: { announcementId }
    });

    if (error) {
      console.error('[announcementService] Delete error:', error);
      const message = await getFunctionErrorMessage(error, 'Duyuru silinemedi');
      return { 
        success: false, 
        error: message
      };
    }

    return {
      success: data?.success || false,
      message: data?.message,
      deletedAt: data?.deletedAt,
      error: data?.error
    };

  } catch (error) {
    console.error('[announcementService] Unexpected error:', error);
    return { success: false, error: 'Beklenmeyen bir hata oluştu' };
  }
}

/**
 * Fetches classic banner announcements for admin management.
 */
export async function getAllAnnouncements() {
  try {
    const { data, error } = await supabase
      .from('announcements')
      .select('*')
      .or('type.is.null,type.eq.banner')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('[announcementService] Fetch error:', error);
      return [];
    }

    // Sanitize all content before returning
    return (data || []).map(announcement => ({
      ...announcement,
      title: sanitizeText(announcement.title),
      content: sanitizeText(announcement.content)
    }));

  } catch (error) {
    console.error('[announcementService] Unexpected error:', error);
    return [];
  }
}

/**
 * Fetches announcement audit logs (admin only)
 */
export async function getAnnouncementAuditLogs(announcementId = null) {
  try {
    let query = supabase
      .from('announcement_audit_log')
      .select('*')
      .order('changed_at', { ascending: false });

    if (announcementId) {
      query = query.eq('announcement_id', announcementId);
    }

    const { data, error } = await query;

    if (error) {
      console.error('[announcementService] Audit log fetch error:', error);
      return [];
    }

    return data || [];

  } catch (error) {
    console.error('[announcementService] Unexpected error:', error);
    return [];
  }
}

/**
 * Exports audit logs to CSV
 */
export function exportAuditLogsToCSV(auditLogs) {
  if (!Array.isArray(auditLogs) || auditLogs.length === 0) {
    return '';
  }

  const headers = [
    'ID',
    'Announcement ID',
    'Action',
    'Old Title',
    'New Title',
    'Old Content',
    'New Content',
    'Admin ID',
    'Changed At',
    'IP Address'
  ];

  const rows = auditLogs.map(log => [
    log.id,
    log.announcement_id || '',
    log.action,
    log.old_title || '',
    log.new_title || '',
    log.old_content || '',
    log.new_content || '',
    log.admin_id || '',
    log.changed_at,
    log.ip_address || ''
  ]);

  const csvContent = [
    headers.join(','),
    ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
  ].join('\n');

  return csvContent;
}
