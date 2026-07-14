import { supabase } from '@/lib/supabaseClient.js';

const MAX_TITLE_LEN = 200;
const MAX_CONTENT_LEN = 20000;

function toPositiveId(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) {
    return { error: { message: 'Geçersiz ID' } };
  }
  return { value: n };
}

function validateText(value, { field, max, min = 1 }) {
  if (typeof value !== 'string') return { error: { message: `${field} metin olmalı` } };
  const trimmed = value.trim();
  if (trimmed.length < min) return { error: { message: `${field} boş olamaz` } };
  if (trimmed.length > max) return { error: { message: `${field} en fazla ${max} karakter olabilir` } };
  return { value: trimmed };
}

export async function fetchForumCategories() {
  return supabase.rpc('forum_get_categories');
}

export async function fetchRecentForumThreads() {
  return supabase.rpc('forum_list_recent_threads');
}

export async function fetchForumThreadDetails(threadId) {
  const id = toPositiveId(threadId);
  if (id.error) return { data: null, error: id.error };
  return supabase.rpc('forum_get_thread_details', { p_thread_id: id.value });
}

export async function fetchForumThreadPosts(threadId) {
  const id = toPositiveId(threadId);
  if (id.error) return { data: null, error: id.error };
  return supabase.rpc('forum_get_thread_posts', { p_thread_id: id.value });
}

export async function createForumThreadWithPost({ title, categoryId, content }) {
  const cat = toPositiveId(categoryId);
  if (cat.error) return { data: null, error: cat.error };
  const t = validateText(title, { field: 'Başlık', max: MAX_TITLE_LEN });
  if (t.error) return { data: null, error: t.error };
  const c = validateText(content, { field: 'İçerik', max: MAX_CONTENT_LEN });
  if (c.error) return { data: null, error: c.error };

  return supabase.rpc('forum_create_thread_with_post', {
    p_title: t.value,
    p_category_id: cat.value,
    p_content: c.value,
  });
}

export async function createForumPost({ threadId, content }) {
  const id = toPositiveId(threadId);
  if (id.error) return { data: null, error: id.error };
  const c = validateText(content, { field: 'İçerik', max: MAX_CONTENT_LEN });
  if (c.error) return { data: null, error: c.error };

  return supabase.rpc('forum_create_post', {
    p_thread_id: id.value,
    p_content: c.value,
  });
}
