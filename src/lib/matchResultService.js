import { supabase } from './supabaseClient';

// Match result audit log readers. Writes to `match_result_audit_log` happen
// automatically via the daily_match_result_audit trigger when admins update
// daily_matches; there is no client-side write API.

export async function getMatchResultHistory(matchId) {
  if (!matchId || typeof matchId !== 'number') {
    console.error('[matchResultService] Invalid matchId for history fetch');
    return [];
  }

  try {
    const { data, error } = await supabase
      .from('match_result_audit_log')
      .select('*')
      .eq('match_id', matchId)
      .order('changed_at', { ascending: false });

    if (error) {
      console.error('[matchResultService] Error fetching match history:', error);
      return [];
    }

    return data || [];
  } catch (error) {
    console.error('[matchResultService] Unexpected error fetching history:', error);
    return [];
  }
}

export async function getRecentMatchResultChanges(limit = 50) {
  try {
    const { data, error } = await supabase
      .from('match_result_audit_log')
      .select('*')
      .order('changed_at', { ascending: false })
      .limit(limit);

    if (error) {
      console.error('[matchResultService] Error fetching recent changes:', error);
      return [];
    }

    return data || [];
  } catch (error) {
    console.error('[matchResultService] Unexpected error fetching recent changes:', error);
    return [];
  }
}

export function exportAuditLogsToCSV(auditLogs) {
  if (!Array.isArray(auditLogs) || auditLogs.length === 0) {
    return '';
  }

  const headers = [
    'ID',
    'Match ID',
    'Old Result Status',
    'New Result Status',
    'Old Match Score',
    'New Match Score',
    'Admin ID',
    'Changed At',
    'IP Address',
    'User Agent',
  ];

  const rows = auditLogs.map((log) => [
    log.id,
    log.match_id,
    log.old_result_status || '',
    log.new_result_status || '',
    log.old_match_score || '',
    log.new_match_score || '',
    log.admin_id || '',
    log.changed_at,
    log.ip_address || '',
    log.user_agent || '',
  ]);

  return [
    headers.join(','),
    ...rows.map((row) => row.map((cell) => `"${cell}"`).join(',')),
  ].join('\n');
}
