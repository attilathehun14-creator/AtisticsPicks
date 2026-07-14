import { supabase } from '@/lib/supabaseClient.js';

export async function getAdminPolls() {
  const { data, error } = await supabase.rpc('admin_list_polls');
  if (error) throw error;
  return data || [];
}

export async function saveAdminPoll({ pollId = null, question, isActive = false, options = [] }) {
  const payload = options.map((option) => ({
    option_text: option.option_text,
    votes: Number(option.votes || 0),
  }));

  const { data, error } = await supabase.rpc('admin_save_poll', {
    p_poll_id: pollId,
    p_question: question,
    p_is_active: isActive,
    p_options: payload,
  });

  if (error) throw error;
  return data?.[0] || { success: false, message: 'Anket kaydedilemedi' };
}

export async function deleteAdminPoll(pollId) {
  const { data, error } = await supabase.rpc('admin_delete_poll', {
    p_poll_id: pollId,
  });
  if (error) throw error;
  return data?.[0] || { success: false, message: 'Anket silinemedi' };
}

export async function setAdminPollActive(pollId, isActive) {
  const { data, error } = await supabase.rpc('admin_set_active_poll', {
    p_poll_id: pollId,
    p_is_active: isActive,
  });
  if (error) throw error;
  return data?.[0] || { success: false, message: 'Anket durumu guncellenemedi' };
}
