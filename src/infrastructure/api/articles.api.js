/**
 * Articles API
 * Tüm makale ile ilgili Supabase sorguları buradan yapılır.
 */
import { supabase } from '@/lib/supabaseClient.js';

const ALLOWED_ARTICLE_FIELDS = ['title', 'content', 'author', 'is_active'];

export function buildSafeArticlePayload(articleData = {}) {
  return ALLOWED_ARTICLE_FIELDS.reduce((safePayload, field) => {
    if (Object.prototype.hasOwnProperty.call(articleData, field)) {
      safePayload[field] = articleData[field];
    }
    return safePayload;
  }, {});
}

/**
 * ID'ye göre tek makale getirir.
 * @param {string} id
 */
export async function fetchArticleById(id) {
  const { data, error } = await supabase
    .from('weekly_articles')
    .select('id, title, author, image_url, created_at, likes, is_active, slug, match_team1, match_score1, match_score2, match_team2, view_count, author_image, is_content_locked')
    .eq('id', id)
    .single();
  return { data, error };
}

/**
 * Aktif makaleyi getirir.
 */
export async function fetchActiveArticle() {
  const { data, error } = await supabase
    .from('weekly_articles')
    .select('id, title, author, image_url, created_at, likes, is_active, slug, match_team1, match_score1, match_score2, match_team2, view_count, author_image, is_content_locked')
    .eq('is_active', true)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  return { data, error };
}

/**
 * Yayındaki tüm köşe yazılarını listeler.
 */
export async function fetchPublishedArticles() {
  const { data, error } = await supabase
    .from('weekly_articles')
    .select('id, title, author, image_url, created_at, is_active, slug, match_team1, match_score1, match_score2, match_team2, view_count, author_image, is_content_locked')
    .eq('is_active', true)
    .order('created_at', { ascending: false });
  return { data: data || [], error };
}

/**
 * Makale oluşturur veya günceller (upsert).
 * @param {object} articleData
 */
export async function saveArticle(articleData) {
  const safePayload = buildSafeArticlePayload(articleData);
  const articleId = articleData?.id && articleData.id !== 'new' ? Number(articleData.id) : null;
  const { data, error } = await supabase.rpc('admin_save_weekly_article', {
    p_article_id: Number.isFinite(articleId) ? articleId : null,
    p_title: safePayload.title || '',
    p_content: safePayload.content || '',
    p_author: safePayload.author || '',
    p_is_active: !!safePayload.is_active,
  });
  return { data, error };
}

/**
 * Makaleyi aktif/pasif yapar.
 * @param {string} id
 * @param {boolean} isActive
 */
export async function toggleArticleActive(id, isActive) {
  const { data, error } = await supabase.rpc('admin_toggle_weekly_article_active', {
    p_article_id: Number(id),
    p_is_active: !!isActive,
  });
  return { data, error };
}

/**
 * Makaleyi siler (admin/moderator).
 * @param {string|number} id
 */
export async function deleteArticle(id) {
  const { data, error } = await supabase.rpc('admin_delete_weekly_article', {
    p_article_id: Number(id),
  });
  return { data, error };
}

/**
 * Tüm makaleleri listeler (admin).
 */
export async function fetchAllArticles() {
  const { data, error } = await supabase.rpc('admin_list_weekly_articles');
  return { data: data || [], error };
}
