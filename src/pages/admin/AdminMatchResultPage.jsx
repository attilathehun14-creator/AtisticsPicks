import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useStickyState } from '@/hooks/useStickyState.js';
import { formatHHmm as formatTime } from '@/lib/timeFormatters';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { supabase } from '@/lib/supabaseClient';
import { getRecentMatchResultChanges, exportAuditLogsToCSV } from '@/lib/matchResultService';
import { AlertTriangle, ArrowLeft, CheckCircle2, ChevronDown, Loader2, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';

const SCORE_SYNC_TERMINAL_OPEN_STORAGE_KEY = 'score_sync_terminal_open_v1';
const SCORE_SYNC_MANUAL_DRAFTS_STORAGE_KEY = 'score_sync_manual_drafts_v1';
const SCORE_SYNC_WAITING_SECTION_OPEN_STORAGE_KEY = 'score_sync_waiting_section_open_v1';
const SCORE_SYNC_PAGE_SCROLL_STORAGE_KEY = 'score_sync_page_scroll_v1';
const SCORE_SYNC_INTERVAL_MINUTES = 15;
const MANUAL_SCORE_SYNC_LIMIT = 25;

const SCORE_SYNC_LABELS = {
  idle: 'Idle',
  pending: 'Beklemede',
  resolved: 'Çözüldü',
  failed: 'Bulunamadı',
};

const SCORE_SYNC_FAILURE_REASON_LABELS = {
  retry_backoff: 'Son denemeden sonra bekleme süresi dolmadı',
  waiting_minimum_elapsed: 'Maç başlangıcının üzerinden 125 dakika geçmedi',
  no_candidates: 'Kaynakta aday maç bulunamadı',
  no_confident_match: 'Takım isimleri yeterince eşleşmedi',
  low_confidence: 'En iyi adayın güven skoru düşük kaldı',
  ambiguous_candidates: 'Birden fazla benzer aday bulundu',
  missing_score: 'Aday kayıtta final skor bulunamadı',
  fetch_error: 'Dış kaynak isteği başarısız oldu',
  not_eligible: 'Kayıt skor senkronizasyonuna uygun değildi',
};

function formatDate(value) {
  if (!value) return '-';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString('tr-TR');
}

function normalizeScoreInput(value) {
  return String(value || '')
    .replace(/[^\d:-]/g, '')
    .replace('-', ':')
    .replace(/:+/g, ':')
    .slice(0, 7);
}

function getNextScoreSyncRun(targetDate = new Date()) {
  const next = new Date(targetDate);
  next.setSeconds(0, 0);
  const minutes = next.getMinutes();
  const remainder = minutes % SCORE_SYNC_INTERVAL_MINUTES;
  const delta = remainder === 0 ? SCORE_SYNC_INTERVAL_MINUTES : SCORE_SYNC_INTERVAL_MINUTES - remainder;
  next.setMinutes(minutes + delta);
  return next;
}

function formatCountdown(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function getFailureReasonLabel(reason) {
  if (!reason) return '-';
  return SCORE_SYNC_FAILURE_REASON_LABELS[reason] || reason;
}

function getScoreSyncVariant(status) {
  switch (status) {
    case 'resolved': return 'default';
    case 'pending': return 'secondary';
    case 'failed': return 'destructive';
    default: return 'outline';
  }
}

function getResultBadgeVariant(status) {
  switch (status) {
    case 'Kazandı': return 'default';
    case 'Kaybetti': return 'destructive';
    case 'İptal': return 'secondary';
    case 'Bekleniyor': return 'outline';
    case 'Ertelendi': return 'secondary';
    case 'Kısmi Kazandı': return 'outline';
    default: return 'outline';
  }
}

function sortScoreSyncRows(rows) {
  return [...(rows || [])].sort((left, right) => {
    const leftDate = new Date(`${left.match_date || ''}T${left.match_time || '00:00'}`).getTime();
    const rightDate = new Date(`${right.match_date || ''}T${right.match_time || '00:00'}`).getTime();
    return leftDate - rightDate;
  });
}

function isConcludedWithoutScore(row) {
  const status = String(row?.effective_result_status || row?.result_status || '').trim();
  return (status === 'Kazandı' || status === 'Kaybetti') && hasMissingScore(row);
}

function hasMissingScore(row) {
  const score = String(row?.match_score || '').trim();
  return (
    score.length === 0 ||
    score === '-:-' ||
    score === '--:--' ||
    /^-+\s*:\s*-+$/.test(score)
  );
}

function isPendingWithoutScore(row) {
  const status = String(row?.effective_result_status || row?.result_status || '').trim();
  return hasMissingScore(row) && status !== 'Kazandı' && status !== 'Kaybetti' && status !== 'İptal';
}

function sleep(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function ScoreSyncResultList({
  title,
  rows,
  emptyText,
  accentClass = 'text-slate-300',
  allowManualScore = false,
  onManualResolve,
  resolvingRowKey = null,
  storageKey = 'default',
}) {
  const [manualScores, setManualScores] = useStickyState(`${SCORE_SYNC_MANUAL_DRAFTS_STORAGE_KEY}_${storageKey}`, {});

  return (
    <div className="rounded-lg border border-slate-700/70 bg-slate-950/35 p-3">
      <div className="flex items-center justify-between gap-3">
        <div className={`text-sm font-semibold ${accentClass}`}>{title}</div>
        <Badge variant="outline">{rows.length} maç</Badge>
      </div>
      {rows.length === 0 ? (
        <div className="mt-3 text-sm text-slate-500">{emptyText}</div>
      ) : (
        <div className="mt-2 max-h-96 space-y-1.5 overflow-y-auto pr-1">
          {rows.map((row) => {
            const rowKey = `${row.source_type}_${row.id}`;
            const manualScore = manualScores[rowKey] ?? '';
            const isResolving = resolvingRowKey === rowKey;

            return (
            <div key={`${row.source_type}_${row.id}`} className="rounded-lg border border-slate-700/70 bg-slate-900/60 px-2.5 py-2 text-sm">
              <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary" className="text-[10px]">{row.source_label}</Badge>
                    <Badge variant="outline" className="text-[10px]">ID: {row.id}</Badge>
                    <Badge variant={getResultBadgeVariant(row.effective_result_status || row.result_status || 'Bekleniyor')}>
                      {row.effective_result_status || row.result_status || 'Durum Yok'}
                    </Badge>
                    <Badge variant={getScoreSyncVariant(row.score_sync_status || 'idle')}>
                      {SCORE_SYNC_LABELS[row.score_sync_status || 'idle'] || row.score_sync_status || 'idle'}
                    </Badge>
                    <div className="truncate font-medium text-slate-100">
                      {row.home_team} vs {row.away_team}
                    </div>
                    <div className="text-xs text-slate-500">
                      {formatDate(row.match_date)} {formatTime(row.match_time)}
                    </div>
                    {row.parent_title ? (
                      <div className="truncate text-xs text-slate-400">
                        {row.parent_title}
                      </div>
                    ) : null}
                    {row.score_sync_failure_reason ? (
                      <div className="text-xs text-amber-300">
                        {getFailureReasonLabel(row.score_sync_failure_reason)}
                      </div>
                    ) : null}
                  </div>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center lg:shrink-0">
                  <Badge variant="outline" className="h-7 px-2">{row.match_score || '-:-'}</Badge>
                  {allowManualScore ? (
                    <>
                      <Input
                        value={manualScore}
                        onChange={(event) => {
                          const nextValue = normalizeScoreInput(event.target.value);
                          setManualScores((current) => ({ ...current, [rowKey]: nextValue }));
                        }}
                        placeholder="Örn: 2:1"
                        className="admin-input h-8 w-full sm:w-[104px]"
                      />
                      <Button
                        size="sm"
                        className="h-8 w-full px-2.5 sm:w-auto"
                        onClick={async () => {
                          const resolved = await onManualResolve?.(row, manualScore);
                          if (resolved) {
                            setManualScores((current) => {
                              const next = { ...current };
                              delete next[rowKey];
                              return next;
                            });
                          }
                        }}
                        disabled={isResolving || !/^\d+:\d+$/.test(manualScore)}
                      >
                        {isResolving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                        Skoru Elle Kaydet
                      </Button>
                    </>
                  ) : null}
                </div>
              </div>
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ReportMetricValue({ loading, value, valueClassName = 'text-2xl font-bold text-slate-100' }) {
  if (loading) {
    return (
      <div className="mt-2 flex items-center gap-2 text-xs font-medium text-slate-400">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>Yükleniyor</span>
      </div>
    );
  }

  return <div className={`mt-2 ${valueClassName}`}>{value}</div>;
}

function ReportStatCard({
  label,
  value,
  loading,
  valueClassName = 'text-3xl font-bold text-slate-100',
  icon,
}) {
  return (
    <div className="admin-metric-card min-h-[112px]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">{label}</div>
          <ReportMetricValue loading={loading} value={value} valueClassName={`mt-3 ${valueClassName}`} />
        </div>
        <div className="mt-0.5 shrink-0 text-slate-500">
          {icon}
        </div>
      </div>
    </div>
  );
}

export default function AdminMatchResultPage() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [scoreSyncReport, setScoreSyncReport] = useState(null);
  const [loadingScoreSyncReport, setLoadingScoreSyncReport] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [entryTypeFilter, setEntryTypeFilter] = useState('all');
  const [auditLogs, setAuditLogs] = useState([]);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [resolvingRowKey, setResolvingRowKey] = useState(null);
  const [triggeringScoreSync, setTriggeringScoreSync] = useState(false);
  const [scoreSyncTerminalOpen, setScoreSyncTerminalOpen] = useStickyState(SCORE_SYNC_TERMINAL_OPEN_STORAGE_KEY, false, 'local');
  const [scoreSyncTerminalLines, setScoreSyncTerminalLines] = useState([]);
  const [waitingScoresOpen, setWaitingScoresOpen] = useStickyState(SCORE_SYNC_WAITING_SECTION_OPEN_STORAGE_KEY, false);
  const [nextSyncCountdown, setNextSyncCountdown] = useState(() => {
    const nextRun = getNextScoreSyncRun();
    return {
      label: formatTime(nextRun.toTimeString()),
      remainingMs: nextRun.getTime() - Date.now(),
    };
  });
  const { toast } = useToast();
  const isDocumentHiddenRef = useRef(false);
  const pendingRefreshAfterVisibleRef = useRef(false);

  const itemsPerPage = 10;
  const [currentPage, setCurrentPage] = useState(1);

  const fetchEntries = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.rpc('admin_list_recent_entries', {
        p_size: 100,
        p_page: 0,
        p_filter: 'all',
        p_selected_date: null,
      });

      if (error) throw error;

      const normalized = (data || []).map((entry) => ({
        ...entry,
        matches: Array.isArray(entry.matches) ? entry.matches : entry.matches || [],
      }));

      setEntries(normalized);
    } catch (error) {
      console.error('Error fetching admin result entries:', error);
      toast({
        title: 'Hata',
        description: 'Maç kayıtları yüklenemedi',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const fetchAuditLogs = useCallback(async () => {
    setLoadingAudit(true);
    try {
      const logs = await getRecentMatchResultChanges(100);
      setAuditLogs(logs);
    } catch (error) {
      console.error('Error fetching audit logs:', error);
    } finally {
      setLoadingAudit(false);
    }
  }, []);

  const fetchScoreSyncReport = useCallback(async (options = {}) => {
    const silent = options?.silent === true;
    if (!silent) {
      setLoadingScoreSyncReport(true);
    }
    try {
      const { data, error } = await supabase.rpc('admin_score_sync_report');
      if (error) throw error;

      const report = data && typeof data === 'object' ? data : {};
      const normalizedReport = {
        total: report.total || { pending: 0, resolved: 0, failed: 0 },
        coverage_total: report.coverage_total || { concluded: 0, scored: 0, missing: 0 },
        waiting_total: Number(report.waiting_total || 0),
        eligible_rows: sortScoreSyncRows(report.eligible_rows || []),
        waiting_rows: sortScoreSyncRows(report.waiting_rows || []),
        resolved_rows: sortScoreSyncRows(report.resolved_rows || []),
        failed_rows: sortScoreSyncRows(report.failed_rows || []),
        pending_rows: sortScoreSyncRows(report.pending_rows || []),
      };

      setScoreSyncReport(normalizedReport);

    } catch (error) {
      console.error('Error fetching score sync report:', error);
      toast({
        title: 'Hata',
        description: 'Score sync raporu yüklenemedi',
        variant: 'destructive',
      });
    } finally {
      if (!silent) {
        setLoadingScoreSyncReport(false);
      }
    }
  }, [toast]);

  const refreshScoreSyncViews = useCallback(async (options = {}) => {
    const attempts = Number(options.attempts || 1);
    const delayMs = Number(options.delayMs || 0);
    const onAttempt = typeof options.onAttempt === 'function' ? options.onAttempt : null;

    for (let attempt = 0; attempt < attempts; attempt += 1) {
      await Promise.all([
        fetchEntries(),
        fetchAuditLogs(),
        fetchScoreSyncReport(),
      ]);

      onAttempt?.(attempt + 1);

      if (attempt < attempts - 1 && delayMs > 0) {
        await sleep(delayMs);
      }
    }
  }, [fetchEntries, fetchAuditLogs, fetchScoreSyncReport]);

  useEffect(() => {
    const restoreScrollPosition = () => {
      try {
        const raw = sessionStorage.getItem(SCORE_SYNC_PAGE_SCROLL_STORAGE_KEY);
        if (!raw) return;
        const nextY = Number(raw);
        if (!Number.isFinite(nextY)) return;
        window.requestAnimationFrame(() => {
          window.scrollTo({ top: nextY, behavior: 'auto' });
        });
      } catch {}
    };

    const persistScrollPosition = () => {
      try {
        sessionStorage.setItem(SCORE_SYNC_PAGE_SCROLL_STORAGE_KEY, String(window.scrollY || 0));
      } catch {}
    };

    const handleVisibilityChange = () => {
      isDocumentHiddenRef.current = document.hidden;

      if (document.hidden) {
        persistScrollPosition();
        return;
      }

      restoreScrollPosition();

      if (pendingRefreshAfterVisibleRef.current) {
        pendingRefreshAfterVisibleRef.current = false;
        refreshScoreSyncViews({ attempts: 1, delayMs: 0 }).catch(() => {});
      }
    };

    restoreScrollPosition();
    window.addEventListener('scroll', persistScrollPosition, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('scroll', persistScrollPosition);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [refreshScoreSyncViews]);

  const handleUpdateSuccess = () => {
    fetchEntries();
    fetchAuditLogs();
    fetchScoreSyncReport();
  };

  useEffect(() => {
    fetchEntries();
    fetchAuditLogs();
    fetchScoreSyncReport();
  }, [fetchEntries, fetchAuditLogs, fetchScoreSyncReport]);

  useEffect(() => {
    const updateCountdown = () => {
      const nextRun = getNextScoreSyncRun();
      setNextSyncCountdown({
        label: formatTime(nextRun.toTimeString()),
        remainingMs: Math.max(0, nextRun.getTime() - Date.now()),
      });
    };

    updateCountdown();
    const intervalId = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  const filteredEntries = useMemo(() => {
    let nextEntries = entries;

    if (entryTypeFilter !== 'all') {
      nextEntries = nextEntries.filter((entry) => (entry.entry_type || 'daily_match') === entryTypeFilter);
    }

    if (statusFilter !== 'all') {
      nextEntries = nextEntries.filter((entry) => (entry.result_status || 'Bekleniyor') === statusFilter);
    }

    if (searchTerm.trim()) {
      const term = searchTerm.trim().toLowerCase();
      nextEntries = nextEntries.filter((entry) => {
        const teams = `${entry.home_team || ''} ${entry.away_team || ''}`.toLowerCase();
        const title = `${entry.title || ''}`.toLowerCase();
        const id = String(entry.id || '');
        const childTeams = Array.isArray(entry.matches)
          ? entry.matches
              .map((matchItem) => `${matchItem.home_team || matchItem.homeTeam || ''} ${matchItem.away_team || matchItem.awayTeam || ''}`.toLowerCase())
              .join(' ')
          : '';

        return teams.includes(term) || title.includes(term) || id.includes(term) || childTeams.includes(term);
      });
    }

    return nextEntries;
  }, [entries, entryTypeFilter, searchTerm, statusFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [entryTypeFilter, searchTerm, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredEntries.length / itemsPerPage));
  // Memoized so the slice only re-allocates when the filtered list or current
  // page actually changes. Without this, every unrelated re-render (e.g. the
  // 1s countdown timer) was producing a fresh array reference, forcing every
  // memoized row component below to re-render anyway.
  const paginatedEntries = useMemo(
    () => filteredEntries.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage),
    [filteredEntries, currentPage, itemsPerPage]
  );

  const handleExportAuditLogs = () => {
    const csv = exportAuditLogsToCSV(auditLogs);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `match_result_audit_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast({
      title: 'Başarılı',
      description: 'Denetim günlükleri indirildi',
      className: 'bg-green-600 text-white',
    });
  };

  const handleTriggerScoreSyncNow = useCallback(async () => {
    setTriggeringScoreSync(true);
    setScoreSyncTerminalOpen(true);
    setScoreSyncTerminalLines([
      `$ admin_trigger_score_sync_now --limit ${MANUAL_SCORE_SYNC_LIMIT}`,
      '[info] sunucu tarafindaki score-sync-worker tetikleniyor',
    ]);
    try {
      const { data, error } = await supabase.rpc('admin_trigger_score_sync_now', {
        p_limit: MANUAL_SCORE_SYNC_LIMIT,
      });

      if (error) throw error;
      if (data?.success !== true) {
        throw new Error(data?.error || 'Otomatik skor aramasi baslatilamadi');
      }

      setScoreSyncTerminalLines((current) => [
        ...current,
        `[info] worker istegi olusturuldu (request_id: ${data?.request_id ?? '-'})`,
        `[info] yeniden kuyruga alinan kayitlar: ${Number(data?.requeued?.total || 0)}`,
      ]);

      await refreshScoreSyncViews({
        attempts: 8,
        delayMs: 2000,
        onAttempt: (attempt) => {
          setScoreSyncTerminalLines((current) => [
            ...current,
            `[info] gorunum yenileme turu ${attempt}/8 tamamlandi`,
          ]);
        },
      });

      toast({
        title: 'Baslatildi',
        description: 'Sunucu tarafindaki skor worker tetiklendi.',
        className: 'bg-green-600 text-white',
      });
    } catch (error) {
      setScoreSyncTerminalLines((current) => [
        ...current,
        `[error] ${error.message || 'Skor aramasi baslatilamadi'}`,
      ]);
      toast({
        title: 'Hata',
        description: error.message || 'Skor aramasi baslatilamadi',
        variant: 'destructive',
      });
    } finally {
      setTriggeringScoreSync(false);
    }
  }, [refreshScoreSyncViews, toast]);

  const handleManualScoreResolve = useCallback(async (row, matchScore) => {
    const normalizedScore = normalizeScoreInput(matchScore);
    if (!/^\d+:\d+$/.test(normalizedScore)) {
      toast({
        title: 'Geçersiz skor',
        description: 'Skoru 2:1 formatında girin',
        variant: 'destructive',
      });
      return false;
    }

    const rowKey = `${row.source_type}_${row.id}`;
    setResolvingRowKey(rowKey);
    try {
      const { data: rpcData, error: rpcError } = await supabase.rpc('admin_manual_score_sync_resolution', {
        p_source_type: row.source_type,
        p_id: row.id,
        p_match_score: normalizedScore,
      });

      if (rpcError) throw rpcError;
      if (rpcData?.success !== true) {
        throw new Error(rpcData?.error || 'Skor kaydedilemedi');
      }

      setScoreSyncReport((current) => {
        if (!current) return current;

        const rowIdentity = `${row.source_type}:${row.id}`;
        const removeRow = (items = []) => items.filter((item) => `${item.source_type}:${item.id}` !== rowIdentity);

        const nextEligibleRows = removeRow(current.eligible_rows || []);
        const nextFailedRows = removeRow(current.failed_rows || []);
        const nextPendingRows = removeRow(current.pending_rows || []);
        const nextResolvedRows = [
          {
            ...row,
            match_score: normalizedScore,
            score_sync_status: 'resolved',
          },
          ...(current.resolved_rows || []).filter((item) => `${item.source_type}:${item.id}` !== rowIdentity),
        ];

        const nextCoverageTotal = {
          ...(current.coverage_total || {}),
          scored: Math.max(0, Number(current.coverage_total?.scored || 0) + 1),
          missing: Math.max(0, Number(current.coverage_total?.missing || 0) - 1),
        };

        const nextTotal = {
          ...(current.total || {}),
          pending: Math.max(0, Number(current.total?.pending || 0) - (row.score_sync_status === 'pending' ? 1 : 0)),
          failed: Math.max(0, Number(current.total?.failed || 0) - (row.score_sync_status === 'failed' ? 1 : 0)),
          resolved: Math.max(0, Number(current.total?.resolved || 0) + 1),
        };

        return {
          ...current,
          eligible_rows: nextEligibleRows,
          failed_rows: nextFailedRows,
          pending_rows: nextPendingRows,
          resolved_rows: sortScoreSyncRows(nextResolvedRows),
          coverage_total: nextCoverageTotal,
          total: nextTotal,
        };
      });

      toast({
        title: 'Başarılı',
        description: 'Skor elle girildi ve çözülen maçlar listesine taşındı',
        className: 'bg-green-600 text-white',
      });
      await fetchScoreSyncReport({ silent: true });
      return true;
    } catch (error) {
      toast({
        title: 'Hata',
        description: error.message || 'Skor kaydedilemedi',
        variant: 'destructive',
      });
      return false;
    } finally {
      setResolvingRowKey(null);
    }
  }, [fetchScoreSyncReport, toast]);

  return (
    <div className="admin-shell min-h-screen text-white">
      <div className="admin-container space-y-3">
        <div className="admin-page-header">
          <div className="flex items-start gap-2.5">
            <Link to="/admin" className="admin-back-button" aria-label="Admin paneline dön">
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="admin-page-title">Maç Sonuçları</h1>
              <p className="admin-page-subtitle">Tekli maç, kombine ve roll sonuçlarını yönetin; skor sync durumlarını izleyin.</p>
            </div>
          </div>
        </div>

        <Alert className="border-yellow-700/30 bg-yellow-900/10 py-1.5 text-yellow-100/90">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription className="text-[12px] leading-5">
            <strong>Önemli:</strong> Sonuç değişiklikleri audit log’a yazılır. Kombine ve roll kayıtlarında skor sync yalnızca alt maç satırlarında yürür.
          </AlertDescription>
        </Alert>

        <Card className="admin-card">
          <CardHeader className="px-3 py-3 sm:px-4 sm:py-4">
            <CardTitle className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-base sm:text-lg">Score Sync Raporu</span>
              <Button
                variant="outline"
                size="sm"
                onClick={fetchScoreSyncReport}
                disabled={loadingScoreSyncReport}
                className="text-xs"
              >
                {loadingScoreSyncReport ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Yenile
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent className="px-3 pb-3 pt-0 sm:px-4 sm:pb-4">
            {!scoreSyncReport && !loadingScoreSyncReport ? (
              <div className="admin-empty-compact">
                Henüz score sync raporu alınamadı.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-5">
                  <ReportStatCard
                    label="Sonucu Girilmiş"
                    value={scoreSyncReport?.coverage_total?.concluded ?? 0}
                    loading={loadingScoreSyncReport}
                    valueClassName="text-[2rem] font-extrabold leading-none text-slate-50"
                    icon={<CheckCircle2 className="h-4 w-4" />}
                  />
                  <ReportStatCard
                    label="Skoru Girilmiş"
                    value={scoreSyncReport?.coverage_total?.scored ?? 0}
                    loading={loadingScoreSyncReport}
                    valueClassName="text-[2rem] font-extrabold leading-none text-emerald-400"
                    icon={<CheckCircle2 className="h-4 w-4 text-emerald-500" />}
                  />
                  <ReportStatCard
                    label="Skoru Eksik"
                    value={scoreSyncReport?.coverage_total?.missing ?? 0}
                    loading={loadingScoreSyncReport}
                    valueClassName={`text-[2rem] font-extrabold leading-none ${(scoreSyncReport?.coverage_total?.missing ?? 0) === 0 ? 'text-slate-400' : 'text-amber-400'}`}
                    icon={(scoreSyncReport?.coverage_total?.missing ?? 0) === 0 ? <CheckCircle2 className="h-4 w-4 text-emerald-500" /> : <AlertTriangle className="h-4 w-4 text-amber-400" />}
                  />
                  <ReportStatCard
                    label="Sonuçlanmamış + Skoru Boş"
                    value={scoreSyncReport?.waiting_total ?? 0}
                    loading={loadingScoreSyncReport}
                    valueClassName={`text-[2rem] font-extrabold leading-none ${(scoreSyncReport?.waiting_total ?? 0) === 0 ? 'text-slate-400' : 'text-sky-300'}`}
                    icon={(scoreSyncReport?.waiting_total ?? 0) === 0 ? <CheckCircle2 className="h-4 w-4 text-emerald-500" /> : <AlertTriangle className="h-4 w-4 text-sky-300" />}
                  />
                  <div className="admin-metric-card admin-metric-card-accent min-h-[112px] sm:col-span-2 xl:col-span-1">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">Durum</div>
                    <div className="mt-2 text-sm font-semibold leading-6 text-slate-200">
                      {loadingScoreSyncReport
                        ? 'Veritabanindan tekrar yukleniyor'
                        : (scoreSyncReport?.coverage_total?.missing ?? 0) === 0
                        ? 'Sonuçlanmış skor eksiği yok'
                        : 'Sonuçlanmış skoru eksik kayıtlar var'}
                    </div>
                    <div className="mt-2 text-[11px] text-slate-400/85">
                      Sonraki otomatik arama: <span className="font-semibold text-slate-300">{nextSyncCountdown.label}</span>
                    </div>
                    <div className="mt-1 text-xs font-semibold text-cyan-300 tabular-nums">
                      {formatCountdown(nextSyncCountdown.remainingMs)}
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      className="mt-2 h-8 w-full border border-blue-400/10 bg-blue-600 text-xs font-semibold text-white shadow-[0_10px_24px_rgba(37,99,235,0.18)] transition-all duration-200 hover:bg-blue-500 active:scale-[0.99]"
                      onClick={handleTriggerScoreSyncNow}
                      disabled={triggeringScoreSync}
                    >
                      {triggeringScoreSync ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
                      Simdi Calistir
                    </Button>
                  </div>
                </div>

                {scoreSyncTerminalOpen ? (
                  <div className="rounded-md border border-slate-700/70 bg-slate-950/45 p-2.5">
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <div className="text-sm font-semibold text-slate-200">Score Sync Terminal</div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setScoreSyncTerminalOpen(false)}
                      >
                        Kapat
                      </Button>
                    </div>
                    <div className="max-h-40 overflow-y-auto rounded-lg border border-slate-800/80 bg-black/55 p-2.5 font-mono text-[11px] text-emerald-300 sm:max-h-64 sm:text-xs">
                      {scoreSyncTerminalLines.length === 0 ? (
                        <div className="text-slate-500">Henüz çıktı yok.</div>
                      ) : scoreSyncTerminalLines.map((line, index) => (
                        <div key={`${index}_${line}`} className="whitespace-pre-wrap break-words">
                          {line}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                <div className="grid grid-cols-1 gap-2.5">
                  {loadingScoreSyncReport ? (
                    <div className="admin-empty-compact">
                      <div className="flex items-center gap-2 text-sm font-medium text-slate-400">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Rapor veritabanından yeniden oluşturuluyor</span>
                      </div>
                    </div>
                  ) : (
                    <>
                      {(scoreSyncReport?.eligible_rows?.length || 0) === 0 ? (
                        <div className="admin-empty-compact flex items-center gap-2.5 text-emerald-400">
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                          <span className="text-sm font-medium">Tüm maçlar başarıyla senkronize edildi</span>
                        </div>
                      ) : (
                        <ScoreSyncResultList
                          title="Sonuçlanmış Skoru Olmayan Maçlar"
                          rows={scoreSyncReport?.eligible_rows || []}
                          emptyText="Sonuçlanmış skoru eksik maç yok."
                          accentClass="text-rose-300"
                          allowManualScore
                          onManualResolve={handleManualScoreResolve}
                          resolvingRowKey={resolvingRowKey}
                          storageKey="eligible"
                        />
                      )}
                      <div className="rounded-md border border-slate-700/70 bg-slate-950/30">
                        <button
                          type="button"
                          className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left"
                          onClick={() => setWaitingScoresOpen((current) => !current)}
                        >
                          <div>
                            <div className="text-sm font-semibold text-sky-300">Sonuçlanmamış Skoru Olmayan Maçlar</div>
                            <div className="mt-1 text-xs text-slate-500">
                              {scoreSyncReport?.waiting_rows?.length || 0} maç
                            </div>
                          </div>
                          <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform ${waitingScoresOpen ? 'rotate-180' : ''}`} />
                        </button>
                        {waitingScoresOpen ? (
                          <div className="px-3 pb-3">
                            <ScoreSyncResultList
                              title="Sonuçlanmamış Skoru Olmayan Maçlar"
                              rows={scoreSyncReport?.waiting_rows || []}
                              emptyText="Sonuçlanmamış skoru boş maç yok."
                              accentClass="text-sky-300"
                              allowManualScore
                              onManualResolve={handleManualScoreResolve}
                              resolvingRowKey={resolvingRowKey}
                              storageKey="waiting"
                            />
                          </div>
                        ) : null}
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
