import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  createForumPost,
  createForumThreadWithPost,
  fetchForumCategories,
  fetchRecentForumThreads,
  fetchForumThreadDetails,
  fetchForumThreadPosts,
} from '@/infrastructure/api/forum.api.js';
import { supabase } from '@/lib/supabaseClient.js';

describe('forum.api', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    supabase.rpc.mockResolvedValue({ data: [{ thread_id: 1, post_id: 2 }], error: null });
  });

  it('does not allow userId override when creating thread', async () => {
    await createForumThreadWithPost({
      title: 'Thread',
      categoryId: '5',
      content: 'Hello',
      userId: 'attacker-id',
    });

    expect(supabase.rpc).toHaveBeenCalledWith('forum_create_thread_with_post', {
      p_title: 'Thread',
      p_category_id: 5,
      p_content: 'Hello',
    });
  });

  it('does not allow userId override when creating post', async () => {
    await createForumPost({
      threadId: '12',
      content: 'Reply',
      userId: 'attacker-id',
    });

    expect(supabase.rpc).toHaveBeenCalledWith('forum_create_post', {
      p_thread_id: 12,
      p_content: 'Reply',
    });
  });

  it('uses authenticated RPC for forum categories', async () => {
    await fetchForumCategories();
    expect(supabase.rpc).toHaveBeenCalledWith('forum_get_categories');
  });

  it('uses authenticated RPC for recent threads', async () => {
    await fetchRecentForumThreads();
    expect(supabase.rpc).toHaveBeenCalledWith('forum_list_recent_threads');
  });

  it('uses authenticated RPC for thread details', async () => {
    await fetchForumThreadDetails('7');
    expect(supabase.rpc).toHaveBeenCalledWith('forum_get_thread_details', {
      p_thread_id: 7,
    });
  });

  it('uses authenticated RPC for thread posts', async () => {
    await fetchForumThreadPosts('7');
    expect(supabase.rpc).toHaveBeenCalledWith('forum_get_thread_posts', {
      p_thread_id: 7,
    });
  });
});
