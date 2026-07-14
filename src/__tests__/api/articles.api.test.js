import { describe, it, expect, vi, beforeEach } from 'vitest';
import { buildSafeArticlePayload, saveArticle } from '@/infrastructure/api/articles.api.js';
import { supabase } from '@/lib/supabaseClient.js';

describe('articles.api', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    supabase.rpc.mockResolvedValue({ data: [{ id: 12, created: true }], error: null });
  });

  it('does not allow ownerId override', () => {
    expect(buildSafeArticlePayload({
      title: 'Safe',
      content: 'Body',
      author: 'Admin',
      is_active: true,
      role: 'admin',
      id: 77,
      created_at: 'hack',
    })).toEqual({
      title: 'Safe',
      content: 'Body',
      author: 'Admin',
      is_active: true,
    });
  });

  it('uses only safe fields for create payload', async () => {
    await saveArticle({
      title: 'Safe',
      content: 'Body',
      author: 'Admin',
      is_active: true,
      role: 'admin',
      created_at: 'hack',
    });

    expect(supabase.rpc).toHaveBeenCalledWith('admin_save_weekly_article', {
      p_article_id: null,
      p_title: 'Safe',
      p_content: 'Body',
      p_author: 'Admin',
      p_is_active: true,
    });
  });

  it('uses only safe fields for update payload', async () => {
    await saveArticle({
      id: '42',
      title: 'Updated',
      content: 'Body',
      author: 'Admin',
      is_active: false,
      updated_at: 'hack',
    });

    expect(supabase.rpc).toHaveBeenCalledWith('admin_save_weekly_article', {
      p_article_id: 42,
      p_title: 'Updated',
      p_content: 'Body',
      p_author: 'Admin',
      p_is_active: false,
    });
  });

  it('uses admin RPC for article toggle', async () => {
    const { toggleArticleActive } = await import('@/infrastructure/api/articles.api.js');

    await toggleArticleActive('12', true);

    expect(supabase.rpc).toHaveBeenCalledWith('admin_toggle_weekly_article_active', {
      p_article_id: 12,
      p_is_active: true,
    });
  });

  it('uses admin RPC for article list', async () => {
    const { fetchAllArticles } = await import('@/infrastructure/api/articles.api.js');

    await fetchAllArticles();

    expect(supabase.rpc).toHaveBeenCalledWith('admin_list_weekly_articles');
  });
});
