import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Plus, X, Loader2, CheckCircle2, AlertTriangle, ChevronDown, Trash2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card.jsx';
import AdminEntryPreviewPopover from '@/components/admin/AdminEntryPreviewPopover.jsx';
import AdminDatePicker from '@/components/admin/AdminDatePicker.jsx';
import MatchPickerWizard from '@/components/admin/MatchPickerWizard.jsx';
import { supabase } from '@/lib/supabaseClient';
import {
  DAILY_CATEGORIES, RESULT_STATUSES, ANALYST_PRESETS,
  KOMBINE_CATEGORIES, ROLL_CATEGORIES,
  todayISO, formatTimeInput, formatOddInput,
} from './mac-girisi/constants';
import {
  Field, FormSection, CompactStat, ToggleRow, MetaBadge,
  TeamKeyStatus, MackolikPickerButton,
} from './mac-girisi/components/FormPrimitives';

const ADMIN_MATCH_ENTRY_DRAFT_KEY = 'admin_match_entry_draft_v1';

// Manual confidence (0-100) input with live "%XX" badge. Replaces the old
// 4-bucket dropdown so admins can dial in any percentage by hand.
function ConfidenceInput({ value, onChange, placeholder = '0-100' }) {
  const display = value === '' || value === null || value === undefined ? '' : String(value);
  const handleChange = (e) => {
    const next = e.target.value.replace(/[^0-9]/g, '').slice(0, 3);
    onChange(next);
  };
  const handleBlur = (e) => {
    const v = e.target.value;
    if (v === '') return onChange('');
    const n = Math.max(0, Math.min(100, parseInt(v, 10) || 0));
    onChange(String(n));
  };
  return (
    <div className="relative">
      <Input
        type="text"
        inputMode="numeric"
        value={display}
        onChange={handleChange}
        onBlur={handleBlur}
        className="admin-input pr-14"
        placeholder={placeholder}
      />
      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-amber-400 pointer-events-none">
        {display !== '' ? `%${display}` : '%'}
      </span>
    </div>
  );
}

// ── Step definitions ──────────────────────────────────────────────────────────
// Step 1: modalMode = null → Tekli / Kombine seçimi
// Step 2: subType seçimi (tekli tip veya kombine tip)
// Step 3 (daily_matches only): category seçimi
// Step 4: form

const TEKLI_TYPES = [
  { id: 'daily_matches',       label: 'Günlük Analiz',         desc: 'Tekli maç tahmini ve analizi',        color: 'orange' },
  { id: 'player_predictions',  label: 'Oyuncu Bahsi',          desc: 'Oyuncu bahis tahmini ve analizi',     color: 'purple' },
  { id: 'imza_maci_tavsiyesi', label: 'İmza Maçı Tavsiyesi',   desc: 'İmza maçı tavsiye girişi',            color: 'yellow' },
];

const KOMBINE_TYPES = [
  { id: 'gunun_kombinesi',      label: 'Günün Kombinesi',        desc: 'Kombine başlığı + maç listesi',       color: 'blue'  },
  { id: 'whatsapp_rolls',       label: 'Atilla Özel Roll',  desc: 'Roll başlığı + maç listesi',          color: 'green' },
];

// Constants (DAILY_CATEGORIES, RESULT_STATUSES, ANALYST_PRESETS,
// KOMBINE_CATEGORIES, ROLL_CATEGORIES, todayISO) imported from './mac-girisi/constants'.

const defaultForm = {
  home_team: '', away_team: '', match_date: todayISO(), match_time: '',
  home_team_unique_key: '', away_team_unique_key: '',
  prediction: '', analysis: '', category: '', confidence: '',
  required_tickets: 2, base_odd: 1.80, is_signature_match: false,
  is_content_locked: true, analyst_name: 'Atilla Arda Bora',
  result_status: 'Bekleniyor', match_score: '', result: '',
};

const defaultPlayerForm = {
  player_name: '', prediction: '', analysis: '', confidence: '',
  required_tickets: 1, display_date: todayISO(), match_time: '', odds: '',
  category: 'Oyuncu Tahmini', result_status: 'Bekleniyor',
  is_content_locked: true, analysis_enabled: false,
};

const defaultImzaForm = {
  display_date: todayISO(), match_info: '', prediction: '', odds: '', status: '',
};

const defaultKombineHeader = {
  title: '', kombine_date: todayISO(), display_date: todayISO(), start_time: '',
  total_odd_iddaa: '', total_odd_abroad: '', required_tickets: '',
  category: '', analyst_name: 'Atilla Arda Bora', confidence: '',
  result_status: 'Bekleniyor', is_content_locked: true,
};

const defaultRollHeader = {
  title: '', roll_date: todayISO(), display_date: todayISO(), start_time: '',
  total_odd_iddaa: '', total_odd_abroad: '', required_tickets: 2,
  category: 'Whatsapp Special Roll', analyst_name: 'Atilla Arda Bora',
  confidence: '', result_status: 'Bekleniyor', is_content_locked: true,
};

function defaultSubMatch() {
  return { home_team: '', away_team: '', home_team_unique_key: '', away_team_unique_key: '', prediction: '', match_time: '' };
}

// Field, FormSection, CompactStat, ToggleRow, MetaBadge, TeamKeyStatus
// imported from './mac-girisi/components/FormPrimitives'.

const toNullableInt = (value) => {
  if (value === '' || value === null || value === undefined) return null;
  const parsed = parseInt(value, 10);
  return Number.isNaN(parsed) ? null : parsed;
};

const toRequiredInt = (value, fallback = 1) => {
  const parsed = toNullableInt(value);
  return parsed === null ? fallback : parsed;
};

const toNullableFloat = (value) => {
  if (value === '' || value === null || value === undefined) return null;
  const parsed = parseFloat(value);
  return Number.isNaN(parsed) ? null : parsed;
};

// formatTimeInput + formatOddInput imported from './mac-girisi/constants'.

const getEntryDateValue = (entry) => (
  entry.match_date
  || entry.display_date
  || entry.kombine_date
  || entry.roll_date
  || ''
);

const getEntryTimeValue = (entry) => (
  entry.match_time
  || entry.start_time
  || ''
);

const sortEntriesByDateTimeAsc = (entries, prioritizedDate = todayISO()) => [...entries].sort((left, right) => {
  const leftDate = String(getEntryDateValue(left) || '');
  const rightDate = String(getEntryDateValue(right) || '');
  const leftTime = String(getEntryTimeValue(left) || '99:99');
  const rightTime = String(getEntryTimeValue(right) || '99:99');

  const leftIsPriorityDate = leftDate === prioritizedDate;
  const rightIsPriorityDate = rightDate === prioritizedDate;

  if (leftIsPriorityDate !== rightIsPriorityDate) {
    return leftIsPriorityDate ? -1 : 1;
  }

  if (leftDate === rightDate) {
    return leftTime.localeCompare(rightTime);
  }

  if (leftIsPriorityDate && rightIsPriorityDate) {
    return leftTime.localeCompare(rightTime);
  }

  return leftDate.localeCompare(rightDate) || leftTime.localeCompare(rightTime);
});

const normalizeChildMatches = (matches = []) => (
  Array.isArray(matches)
    ? matches.map((match) => ({
        id: match?.id ?? null,
        home_team: match?.home_team || '',
        away_team: match?.away_team || '',
        home_team_unique_key: match?.home_team_unique_key || '',
        away_team_unique_key: match?.away_team_unique_key || '',
        prediction: match?.prediction || '',
        match_time: match?.match_time || '',
        match_score: match?.match_score || '',
        score_sync_status: match?.score_sync_status || '',
      }))
    : []
);

const extractFunctionErrorMessage = async (error) => {
  if (!error) return 'Bilinmeyen bir sunucu hatası oluştu.';

  let message = error.message || 'Sunucu isteği başarısız oldu.';

  try {
    if (typeof error.context?.json === 'function') {
      const body = await error.context.json();
      if (typeof body?.error === 'string' && body.error.trim()) {
        message = body.error;
      }
    }
  } catch {
    // fall back to the original error message
  }

  return message;
};

const invokeCreateMatchEntry = async (body) => {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;

  const accessToken = sessionData?.session?.access_token;
  if (!accessToken) {
    throw new Error('Oturum bulunamadı. Lütfen tekrar giriş yapın.');
  }

  const result = await supabase.functions.invoke('create-match-entry', {
    body,
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (result.error) {
    console.error('[AdminMacGirisiPage] create-match-entry edge failed, falling back to rpc:', result.error);

    const { data: rpcData, error: rpcError } = await supabase.rpc('admin_manage_entry_v2', {
      p_action: body?.action || '',
      p_payload: body?.payload || {},
    });

    if (rpcError) {
      return {
        data: null,
        error: rpcError,
      };
    }

    return {
      data: rpcData,
      error: null,
    };
  }

  return result;
};

const fetchRecentEntriesFallback = async ({ size = 25, page = 0, filter = 'all', selectedDate = '' }) => {
  const { data, error } = await supabase.rpc('admin_list_recent_entries', {
    p_size: size,
    p_page: page,
    p_filter: filter,
    p_selected_date: selectedDate || null,
  });

  if (error) throw error;

  return (data || []).map((item) => ({
    ...item,
    matches: Array.isArray(item.matches) ? item.matches : item.matches || [],
  }));
};

const readDraftState = () => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(ADMIN_MATCH_ENTRY_DRAFT_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

const clearDraftState = () => {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(ADMIN_MATCH_ENTRY_DRAFT_KEY);
  } catch {
    // no-op
  }
};

export default function AdminMacGirisiPage() {
  const [form, setForm] = useState(defaultForm);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [matches, setMatches] = useState([]);
  const [loadingMatches, setLoadingMatches] = useState(true);
  const [deletingId, setDeletingId] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [editingRows, setEditingRows] = useState({});
  const [savingId, setSavingId] = useState(null);
  const [confirmDeleteMatch, setConfirmDeleteMatch] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  // Modal step states
  const [modalMode, setModalMode]   = useState(null);   // null | 'tekli' | 'kombine'
  const [subType, setSubType]       = useState(null);   // tekli: 'daily_matches'|'player_predictions'|'imza_maci_tavsiyesi' / kombine: 'gunun_kombinesi'|'whatsapp_rolls'
  const [dailyCategory, setDailyCategory] = useState(null); // only for daily_matches
  // Per-type form states
  const [playerForm, setPlayerForm]   = useState(defaultPlayerForm);
  const [imzaForm, setImzaForm]       = useState(defaultImzaForm);
  const [kombineHeader, setKombineHeader] = useState(defaultKombineHeader);
  const [rollHeader, setRollHeader]       = useState(defaultRollHeader);
  const [subMatches, setSubMatches]   = useState([defaultSubMatch()]);

  const defaultKombineMatch = () => ({ home_team: '', away_team: '', home_team_unique_key: '', away_team_unique_key: '', prediction: '', match_time: '' });
  const [kombineMatches, setKombineMatches] = useState([defaultKombineMatch()]);

  // ─ Mackolik match-picker wizard ──────────────────────────
  // pickerTarget: null | 'form' | { kombineIdx: number }
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerTarget, setPickerTarget] = useState(null);
  const [pickerDefaultDate, setPickerDefaultDate] = useState('');
  const openPickerFor = (target, suggestedDate = '') => {
    setPickerTarget(target);
    setPickerDefaultDate(suggestedDate || '');
    setPickerOpen(true);
  };
  const handlePickedMatch = (payload) => {
    if (pickerTarget === 'form') {
      setForm(prev => ({
        ...prev,
        home_team: payload.home.name,
        home_team_unique_key: payload.home.uniqueKey,
        away_team: payload.away.name,
        away_team_unique_key: payload.away.uniqueKey,
        match_date: payload.date,
        match_time: payload.kickoff || prev.match_time,
      }));
    } else if (pickerTarget === 'playerForm') {
      // Player prediction: only date + time are useful (teams not stored on this entity).
      setPlayerForm(prev => ({
        ...prev,
        display_date: payload.date,
        match_time: payload.kickoff || prev.match_time,
      }));
    } else if (pickerTarget && typeof pickerTarget.kombineIdx === 'number') {
      const idx = pickerTarget.kombineIdx;
      setKombineMatches(prev => prev.map((x, i) => i === idx ? {
        ...x,
        home_team: payload.home.name,
        home_team_unique_key: payload.home.uniqueKey,
        away_team: payload.away.name,
        away_team_unique_key: payload.away.uniqueKey,
        match_time: payload.kickoff || x.match_time,
      } : x));
      if (idx === 0) {
        setKombineShared(prev => ({
          ...prev,
          match_date: payload.date || prev.match_date,
          match_time: prev.match_time || payload.kickoff || '',
        }));
      }
    }
    setPickerOpen(false);
    setPickerTarget(null);
  };
  const [teamSuggestions, setTeamSuggestions] = useState({});
  // kickoffLookup state removed — MatchPickerWizard now fills match_time atomically.
  const [kombineShared, setKombineShared] = useState({
    category: '', required_tickets: 2, analyst_name: 'Atilla Arda Bora', confidence: '',
    match_date: todayISO(), match_time: '', total_odd_iddaa: '', total_odd_abroad: '',
  });

  const [flash, setFlash] = useState(null);
  const [showMatchesPanel, setShowMatchesPanel] = useState(true);
  const [pageSize, setPageSize] = useState(25);
  const [pageIndex, setPageIndex] = useState(0);
  const [listFilter, setListFilter] = useState('all');
  const [selectedListDate, setSelectedListDate] = useState(todayISO());

  const scrollToTop = () => {
    if (typeof window === 'undefined') return;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const showFlash = (type, message) => {
    scrollToTop();
    setFlash({ type, message });
    setTimeout(() => setFlash(null), 2600);
  };

  const loadRecentMatches = async (size = pageSize, page = pageIndex) => {
    setLoadingMatches(true);
    try {
      const fallbackEntries = await fetchRecentEntriesFallback({
        size,
        page,
        filter: listFilter,
        selectedDate: selectedListDate,
      });
      setExpandedId(null);
      setMatches(sortEntriesByDateTimeAsc(fallbackEntries, selectedListDate || todayISO()));
      setError('');
    } catch (err) {
      console.error('[AdminMacGirisiPage] recent entries rpc failed:', err);
      setMatches([]);
      setError(err.message || 'Maç listesi yüklenemedi.');
    } finally {
      setLoadingMatches(false);
    }
  };

  useEffect(() => {
    if (showMatchesPanel) loadRecentMatches(pageSize, pageIndex);
  }, [showMatchesPanel, pageSize, pageIndex, listFilter, selectedListDate]);

  useEffect(() => {
    const draft = readDraftState();
    if (!draft) return;

    if (draft.form) setForm(prev => ({ ...prev, ...draft.form }));
    if (draft.playerForm) setPlayerForm(prev => ({ ...prev, ...draft.playerForm }));
    if (draft.imzaForm) setImzaForm(prev => ({ ...prev, ...draft.imzaForm }));
    if (draft.kombineHeader) setKombineHeader(prev => ({ ...prev, ...draft.kombineHeader }));
    if (draft.rollHeader) setRollHeader(prev => ({ ...prev, ...draft.rollHeader }));
    if (draft.kombineShared) setKombineShared(prev => ({ ...prev, ...draft.kombineShared }));
    if (Array.isArray(draft.subMatches) && draft.subMatches.length > 0) setSubMatches(draft.subMatches);
    if (Array.isArray(draft.kombineMatches) && draft.kombineMatches.length > 0) setKombineMatches(draft.kombineMatches);
    if (typeof draft.showCreateModal === 'boolean') setShowCreateModal(draft.showCreateModal);
    if (typeof draft.modalMode === 'string' || draft.modalMode === null) setModalMode(draft.modalMode);
    if (typeof draft.subType === 'string' || draft.subType === null) setSubType(draft.subType);
    if (typeof draft.dailyCategory === 'string' || draft.dailyCategory === null) setDailyCategory(draft.dailyCategory);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const draft = {
      form,
      playerForm,
      imzaForm,
      kombineHeader,
      rollHeader,
      kombineShared,
      subMatches,
      kombineMatches,
      showCreateModal,
      modalMode,
      subType,
      dailyCategory,
    };

    try {
      window.sessionStorage.setItem(ADMIN_MATCH_ENTRY_DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // no-op
    }
  }, [
    form,
    playerForm,
    imzaForm,
    kombineHeader,
    rollHeader,
    kombineShared,
    subMatches,
    kombineMatches,
    showCreateModal,
    modalMode,
    subType,
    dailyCategory,
  ]);

  // Old typeahead-triggered auto-saat (mackolik-match-lookup) was removed in favour of
  // MatchPickerWizard which fills home/away/uniqueKey/date/time atomically. If admin
  // wants to type team names manually, they fill match_time manually too.

  const set = (key, value) => {
    setForm(prev => ({ ...prev, [key]: value }));
    setSuccess('');
    setError('');
  };

  const fetchTeamSuggestions = async (rawQuery, targetKey) => {
    const q = String(rawQuery || '').trim();
    if (!q || q.length < 2) {
      setTeamSuggestions(prev => ({ ...prev, [targetKey]: [] }));
      return;
    }

    const startsWithQuery = supabase
      .from('TAKIM_ISIMLERI_MACKOLIK')
      .select('TeamName, UniqueKey')
      .ilike('TeamName', `${q}%`)
      .limit(12);

    const containsQuery = supabase
      .from('TAKIM_ISIMLERI_MACKOLIK')
      .select('TeamName, UniqueKey')
      .ilike('TeamName', `%${q}%`)
      .limit(20);

    const [{ data: startsWithData, error: startsWithError }, { data: containsData, error: containsError }] = await Promise.all([startsWithQuery, containsQuery]);
    if (startsWithError || containsError) {
      console.error('[AdminMacGirisiPage] team autocomplete error:', startsWithError || containsError);
      setTeamSuggestions(prev => ({ ...prev, [targetKey]: [] }));
      return;
    }
    const merged = [];
    const seen = new Set();

    for (const row of startsWithData || []) {
      const key = `${row.TeamName}::${row.UniqueKey}`;
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(row);
    }
    for (const row of containsData || []) {
      const key = `${row.TeamName}::${row.UniqueKey}`;
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(row);
    }

    setTeamSuggestions(prev => ({ ...prev, [targetKey]: merged.slice(0, 16) }));
  };

  const selectTeamForForm = (side, teamName, uniqueKey) => {
    setForm(prev => ({
      ...prev,
      [side]: teamName,
      [`${side}_unique_key`]: uniqueKey,
    }));
    setTeamSuggestions(prev => ({ ...prev, [`form_${side}`]: [] }));
  };

  const handleFormTeamInput = (side, value) => {
    setForm(prev => ({
      ...prev,
      [side]: value,
      [`${side}_unique_key`]: '',
    }));
    fetchTeamSuggestions(value, `form_${side}`);
  };

  const handleKombineTeamInput = (idx, side, value) => {
    setKombineMatches(prev => prev.map((x, i) => (
      i === idx ? { ...x, [side]: value, [`${side}_unique_key`]: '' } : x
    )));
    fetchTeamSuggestions(value, `kombine_${idx}_${side}`);
  };

  const selectTeamForKombine = (idx, side, teamName, uniqueKey) => {
    setKombineMatches(prev => prev.map((x, i) => (
      i === idx ? { ...x, [side]: teamName, [`${side}_unique_key`]: uniqueKey } : x
    )));
    setTeamSuggestions(prev => ({ ...prev, [`kombine_${idx}_${side}`]: [] }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setSuccess('');
    setError('');

    try {
      const homeKey = form.home_team_unique_key?.trim() || '';
      const awayKey = form.away_team_unique_key?.trim() || '';
      if (!homeKey || !awayKey) {
        const missing = [!homeKey && 'ev sahibi', !awayKey && 'deplasman'].filter(Boolean).join(' ve ');
        throw new Error(`Önerilen listeden takım seçmediniz (${missing}). Mackolik canlı skoru için zorunlu.`);
      }

      const payload = {
        home_team: form.home_team.trim(),
        away_team: form.away_team.trim(),
        home_team_unique_key: homeKey,
        away_team_unique_key: awayKey,
        match_date: form.match_date,
        match_time: form.match_time.trim(),
        prediction: form.prediction.trim(),
        analysis: form.analysis.trim() || null,
        category: form.category,
        confidence: form.confidence ? parseInt(form.confidence) : null,
        required_tickets: form.required_tickets ? parseInt(form.required_tickets) : 1,
        base_odd: form.base_odd ? parseFloat(form.base_odd) : null,
        is_signature_match: form.is_signature_match,
        analyst_name: form.analyst_name.trim() || null,
        result_status: form.result_status,
        match_score: form.match_score.trim() || null,
      };

      const { data, error: insertError } = await invokeCreateMatchEntry({ action: 'create_daily_match', payload });

      if (insertError) throw insertError;
      if (!data?.success) throw new Error(data?.error || 'Maç eklenemedi.');

      setSuccess(`${form.home_team} - ${form.away_team} maçı başarıyla eklendi.`);
      showFlash('success', 'Maç eklendi');
      setForm(defaultForm);
      closeCreateModal();
      setShowMatchesPanel(true);
      await loadRecentMatches();
    } catch (err) {
      setError(err.message || 'Maç eklenirken hata oluştu.');
      showFlash('error', err.message || 'Maç eklenirken hata oluştu.');
    } finally {
      setSubmitting(false);
    }
  };

  const closeCreateModal = () => {
    setShowCreateModal(false);
    setModalMode(null);
    setSubType(null);
    setDailyCategory(null);
    setForm(defaultForm);
    setPlayerForm(defaultPlayerForm);
    setImzaForm(defaultImzaForm);
    setKombineHeader(defaultKombineHeader);
    setRollHeader(defaultRollHeader);
    setSubMatches([defaultSubMatch()]);
    setKombineMatches([defaultKombineMatch()]);
    setKombineShared({ category: '', required_tickets: 2, analyst_name: 'Atilla Arda Bora', confidence: '', match_date: todayISO(), match_time: '', total_odd_iddaa: '', total_odd_abroad: '' });
    clearDraftState();
  };

  // player_predictions submit
  const handlePlayerSubmit = async (e) => {
    e.preventDefault(); setSubmitting(true); setSuccess(''); setError('');
    try {
      const payload = {
        player_name: playerForm.player_name.trim(),
        prediction: playerForm.prediction.trim(),
        analysis: playerForm.analysis_enabled ? (playerForm.analysis.trim() || null) : null,
        confidence: playerForm.confidence ? parseFloat(playerForm.confidence) : null,
        required_tickets: parseInt(playerForm.required_tickets) || 1,
        display_date: playerForm.display_date,
        match_time: playerForm.match_time || null,
        odds: playerForm.odds ? parseFloat(playerForm.odds) : null,
        category: playerForm.category,
        result_status: playerForm.result_status,
        is_content_locked: playerForm.is_content_locked,
      };
      const { data, error: err } = await invokeCreateMatchEntry({ action: 'create_player_prediction', payload });
      if (err) throw err;
      if (!data?.success) throw new Error(data?.error || 'Oyuncu tahmini eklenemedi.');
      showFlash('success', 'Oyuncu tahmini eklendi');
      setSuccess('Oyuncu tahmini başarıyla eklendi.');
      closeCreateModal();
      setShowMatchesPanel(true);
      await loadRecentMatches();
    } catch (err) {
      setError(err.message); showFlash('error', err.message);
    } finally { setSubmitting(false); }
  };

  // imza_maci_tavsiyesi submit
  const handleImzaSubmit = async (e) => {
    e.preventDefault(); setSubmitting(true); setSuccess(''); setError('');
    try {
      const payload = {
        display_date: imzaForm.display_date,
        match_info: imzaForm.match_info.trim() || null,
        prediction: imzaForm.prediction.trim() || null,
        odds: imzaForm.odds ? parseFloat(imzaForm.odds) : null,
        status: imzaForm.status || null,
      };
      const { data, error: err } = await invokeCreateMatchEntry({ action: 'create_imza_match', payload });
      if (err) throw err;
      if (!data?.success) throw new Error(data?.error || 'İmza maçı tavsiyesi eklenemedi.');
      showFlash('success', 'İmza maçı tavsiyesi eklendi');
      setSuccess('İmza maçı tavsiyesi başarıyla eklendi.');
      closeCreateModal();
      setShowMatchesPanel(true);
      await loadRecentMatches();
    } catch (err) {
      setError(err.message); showFlash('error', err.message);
    } finally { setSubmitting(false); }
  };

  // gunun_kombinesi submit (header + matches)
  const handleKombineSubmit = async (e) => {
    e.preventDefault(); setSubmitting(true); setSuccess(''); setError('');
    try {
      if (kombineMatches.length < 2) {
        throw new Error('Kombine en az 2 maç ya da üzeri olmak zorunda.');
      }

      const isRoll = subType === 'whatsapp_rolls';
      const KOMBINE_TITLES = { 2: 'Günün İkili Kombine Önerisi', 3: 'Günün Üçlü Kombine Önerisi', 4: 'Günün Dörtlü Kombine Önerisi' };
      const autoTitle = isRoll
        ? 'Günün Yurt Dışı Üyeleri Atilla Özel Roll Kombinesi'
        : (KOMBINE_TITLES[kombineMatches.length] || `Günün ${kombineMatches.length} Maçlık Kombine Önerisi`);
      const headerPayload = {
        title: autoTitle,
        kombine_date: kombineShared.match_date || null,
        display_date: kombineShared.match_date || null,
        start_time: kombineShared.match_time || null,
        total_odd_iddaa: isRoll ? 1.01 : (kombineShared.total_odd_iddaa ? parseFloat(kombineShared.total_odd_iddaa) : null),
        total_odd_abroad: kombineShared.total_odd_abroad ? parseFloat(kombineShared.total_odd_abroad) : null,
        required_tickets: parseInt(kombineShared.required_tickets) || 1,
        category: kombineShared.category,
        analyst_name: kombineShared.analyst_name?.trim() || null,
        confidence: kombineShared.confidence ? parseFloat(kombineShared.confidence) : null,
        result_status: 'Bekleniyor',
        is_content_locked: true,
      };
      const fullHeaderPayload = isRoll
        ? {
            ...headerPayload,
            roll_date: headerPayload.kombine_date,
          }
        : headerPayload;

      if (isRoll) {
        delete fullHeaderPayload.kombine_date;
      }

      const missingKeys = kombineMatches
        .map((m, idx) => {
          const home = m.home_team_unique_key?.trim();
          const away = m.away_team_unique_key?.trim();
          if (home && away) return null;
          const missing = [!home && 'ev sahibi', !away && 'deplasman'].filter(Boolean).join(' ve ');
          return `${idx + 1}. maç (${missing})`;
        })
        .filter(Boolean);
      if (missingKeys.length > 0) {
        throw new Error(`Önerilen listeden takım seçmediniz: ${missingKeys.join(', ')}. Mackolik canlı skoru için zorunlu.`);
      }

      const matchRows = kombineMatches.map((m, idx) => ({
        home_team: m.home_team.trim(),
        away_team: m.away_team.trim(),
        home_team_unique_key: m.home_team_unique_key.trim(),
        away_team_unique_key: m.away_team_unique_key.trim(),
        prediction: m.prediction.trim(),
        match_time: (idx === 0 ? kombineShared.match_time : m.match_time)?.trim() || null,
      }));
      const { data, error: createError } = await invokeCreateMatchEntry({
        action: 'create_kombine',
        payload: {
          isRoll,
          headerPayload: fullHeaderPayload,
          matchRows,
        },
      });
      if (createError) throw createError;
      if (!data?.success) throw new Error(data?.error || 'Kombine eklenemedi.');

      showFlash('success', `${isRoll ? 'Roll' : 'Kombine'} eklendi (${kombineMatches.length} maç)`);
      setSuccess(`${isRoll ? 'Atilla Özel Roll' : 'Günün Kombinesi'} başarıyla eklendi.`);
      closeCreateModal();
      setShowMatchesPanel(true);
      await loadRecentMatches();
    } catch (err) {
      setError(err.message); showFlash('error', err.message);
    } finally { setSubmitting(false); }
  };

  // whatsapp_special_rolls submit (header + matches)
  const handleRollSubmit = async (e) => {
    e.preventDefault(); setSubmitting(true); setSuccess(''); setError('');
    try {
      const headerPayload = {
        title: rollHeader.title.trim(),
        roll_date: rollHeader.roll_date,
        display_date: rollHeader.display_date || rollHeader.roll_date,
        start_time: rollHeader.start_time || null,
        total_odd_iddaa: rollHeader.total_odd_iddaa ? parseFloat(rollHeader.total_odd_iddaa) : null,
        total_odd_abroad: rollHeader.total_odd_abroad ? parseFloat(rollHeader.total_odd_abroad) : null,
        required_tickets: parseInt(rollHeader.required_tickets) || 2,
        category: rollHeader.category,
        analyst_name: rollHeader.analyst_name.trim() || null,
        confidence: rollHeader.confidence ? parseFloat(rollHeader.confidence) : null,
        result_status: rollHeader.result_status,
        is_content_locked: rollHeader.is_content_locked,
      };
      const matchRows = subMatches.map(m => ({
        home_team: m.home_team.trim(),
        away_team: m.away_team.trim(),
        home_team_unique_key: m.home_team_unique_key?.trim() || null,
        away_team_unique_key: m.away_team_unique_key?.trim() || null,
        prediction: m.prediction.trim(),
        match_time: m.match_time || null,
      }));
      const { data, error: createError } = await invokeCreateMatchEntry({
        action: 'create_kombine',
        payload: {
          isRoll: true,
          headerPayload,
          matchRows,
        },
      });
      if (createError) throw createError;
      if (!data?.success) throw new Error(data?.error || 'Roll eklenemedi.');

      showFlash('success', `Roll eklendi (${subMatches.length} maç)`);
      setSuccess('Atilla Özel Roll başarıyla eklendi.');
      closeCreateModal();
      setShowMatchesPanel(true);
      await loadRecentMatches();
    } catch (err) {
      setError(err.message); showFlash('error', err.message);
    } finally { setSubmitting(false); }
  };

  const handleDeleteMatch = async (match) => {
    setConfirmDeleteMatch(match);
  };

  const runDeleteMatch = async (match) => {
    setDeletingId(match.id);
    setSuccess('');
    setError('');
    try {
      const { data, error: deleteError } = await invokeCreateMatchEntry({
        action: 'delete_entry',
        payload: { id: match.id, entry_type: match.entry_type || 'daily_match' },
      });

      if (deleteError) throw deleteError;
      if (!data?.success) throw new Error(data?.error || 'Silme işlemi uygulanamadı.');
      const label = (match.entry_type || 'daily_match') === 'daily_match'
        ? `${match.home_team} - ${match.away_team} maçı`
        : (match.title || 'Kayıt');
      setSuccess(`${label} silindi.`);
      showFlash('success', 'Maç silindi');
      await loadRecentMatches();
    } catch (err) {
      setError(err.message || 'Maç silinirken hata oluştu.');
      showFlash('error', err.message || 'Maç silinirken hata oluştu.');
    } finally {
      setDeletingId(null);
      setConfirmDeleteMatch(null);
    }
  };

  const toggleExpand = (match) => {
    const next = expandedId === match.id ? null : match.id;
    setExpandedId(next);
    if (next && !editingRows[match.id]) {
      const entryType = match.entry_type || 'daily_match';
      setEditingRows(prev => ({
        ...prev,
        [match.id]: {
          entry_type: entryType,
          home_team: match.home_team || '',
          away_team: match.away_team || '',
          home_team_unique_key: match.home_team_unique_key || '',
          away_team_unique_key: match.away_team_unique_key || '',
          player_name: match.player_name || '',
          display_date: match.display_date || '',
          match_date: match.match_date || '',
          match_time: match.match_time || '',
          category: match.category || '',
          prediction: match.prediction || '',
          analysis: match.analysis || '',
          analysis_enabled: !!match.analysis,
          confidence: match.confidence || '',
          required_tickets: match.required_tickets ?? 1,
          base_odd: match.base_odd ?? '',
          odds: match.odds ?? '',
          analyst_name: match.analyst_name || '',
          result_status: match.result_status || 'Bekleniyor',
          match_score: match.match_score || '',
          is_signature_match: !!match.is_signature_match,
          is_content_locked: match.is_content_locked ?? true,
          title: match.title || '',
          kombine_date: match.kombine_date || '',
          roll_date: match.roll_date || '',
          start_time: match.start_time || '',
          total_odd_iddaa: match.total_odd_iddaa ?? '',
          total_odd_abroad: match.total_odd_abroad ?? '',
          child_matches: normalizeChildMatches(match.matches),
        }
      }));
    }
  };

  const setEditValue = (matchId, key, value) => {
    setEditingRows(prev => ({
      ...prev,
      [matchId]: { ...prev[matchId], [key]: value }
    }));
  };

  const setEditChildValue = (matchId, childIndex, key, value) => {
    setEditingRows((prev) => {
      const currentRow = prev[matchId] || {};
      const nextChildren = Array.isArray(currentRow.child_matches) ? [...currentRow.child_matches] : [];
      nextChildren[childIndex] = {
        ...(nextChildren[childIndex] || {}),
        [key]: value,
      };

      return {
        ...prev,
        [matchId]: {
          ...currentRow,
          child_matches: nextChildren,
        },
      };
    });
  };

  const handleEditDailyTeamInput = (matchId, side, value) => {
    setEditingRows(prev => ({
      ...prev,
      [matchId]: { ...prev[matchId], [side]: value, [`${side}_unique_key`]: '' },
    }));
    fetchTeamSuggestions(value, `edit_${matchId}_${side}`);
  };

  const selectTeamForEditDaily = (matchId, side, teamName, uniqueKey) => {
    setEditingRows(prev => ({
      ...prev,
      [matchId]: { ...prev[matchId], [side]: teamName, [`${side}_unique_key`]: uniqueKey },
    }));
    setTeamSuggestions(prev => ({ ...prev, [`edit_${matchId}_${side}`]: [] }));
  };

  const handleEditChildTeamInput = (matchId, childIndex, side, value) => {
    setEditChildValue(matchId, childIndex, side, value);
    setEditChildValue(matchId, childIndex, `${side}_unique_key`, '');
    fetchTeamSuggestions(value, `edit_child_${matchId}_${childIndex}_${side}`);
  };

  const selectTeamForEditChild = (matchId, childIndex, side, teamName, uniqueKey) => {
    setEditingRows((prev) => {
      const currentRow = prev[matchId] || {};
      const nextChildren = Array.isArray(currentRow.child_matches) ? [...currentRow.child_matches] : [];
      nextChildren[childIndex] = {
        ...(nextChildren[childIndex] || {}),
        [side]: teamName,
        [`${side}_unique_key`]: uniqueKey,
      };
      return { ...prev, [matchId]: { ...currentRow, child_matches: nextChildren } };
    });
    setTeamSuggestions(prev => ({ ...prev, [`edit_child_${matchId}_${childIndex}_${side}`]: [] }));
  };

  const handleUpdateMatch = async (matchId) => {
    const row = editingRows[matchId];
    if (!row) return;
    setSavingId(matchId);
    setSuccess('');
    setError('');
    try {
      const payload = {
        result_status: row.result_status || 'Bekleniyor',
      };

      if ((row.entry_type || 'daily_match') === 'daily_match') {
        const homeKey = row.home_team_unique_key?.trim() || '';
        const awayKey = row.away_team_unique_key?.trim() || '';
        if (!homeKey || !awayKey) {
          const missing = [!homeKey && 'ev sahibi', !awayKey && 'deplasman'].filter(Boolean).join(' ve ');
          throw new Error(`Önerilen listeden takım seçmediniz (${missing}). Mackolik canlı skoru için zorunlu.`);
        }
        Object.assign(payload, {
          home_team: row.home_team?.trim(),
          away_team: row.away_team?.trim(),
          home_team_unique_key: homeKey,
          away_team_unique_key: awayKey,
          match_date: row.match_date || null,
          match_time: row.match_time?.trim() || null,
          category: row.category || null,
          prediction: row.prediction?.trim() || null,
          analysis: row.analysis?.trim() || null,
          confidence: toNullableInt(row.confidence),
          required_tickets: toRequiredInt(row.required_tickets, 1),
          base_odd: toNullableFloat(row.base_odd),
          analyst_name: row.analyst_name?.trim() || null,
          match_score: row.match_score?.trim() || null,
          is_signature_match: !!row.is_signature_match,
        });
      } else if (row.entry_type === 'player_prediction') {
        Object.assign(payload, {
          player_name: row.player_name?.trim(),
          display_date: row.display_date || null,
          match_time: row.match_time?.trim() || null,
          category: row.category || null,
          prediction: row.prediction?.trim() || null,
          analysis: row.analysis_enabled ? (row.analysis?.trim() || null) : null,
          confidence: toNullableInt(row.confidence),
          required_tickets: toRequiredInt(row.required_tickets, 1),
          odds: toNullableFloat(row.odds),
          is_content_locked: !!row.is_content_locked,
        });
      } else {
        Object.assign(payload, {
          title: row.title?.trim() || null,
          category: row.category || null,
          required_tickets: toRequiredInt(row.required_tickets, 1),
          confidence: toNullableInt(row.confidence),
          start_time: row.start_time?.trim() || null,
          total_odd_iddaa: toNullableFloat(row.total_odd_iddaa),
          total_odd_abroad: toNullableFloat(row.total_odd_abroad),
        });

        if (row.entry_type === 'gunun_kombinesi') {
          payload.kombine_date = row.kombine_date || null;
        }
        if (row.entry_type === 'whatsapp_roll') {
          payload.roll_date = row.roll_date || null;
        }
        if (Array.isArray(row.child_matches)) {
          const childKeyErrors = row.child_matches
            .map((child, idx) => {
              const home = child.home_team?.trim();
              const away = child.away_team?.trim();
              if (!home && !away) return null;
              const homeKey = child.home_team_unique_key?.trim();
              const awayKey = child.away_team_unique_key?.trim();
              if (homeKey && awayKey) return null;
              const missing = [!homeKey && 'ev sahibi', !awayKey && 'deplasman'].filter(Boolean).join(' ve ');
              return `${idx + 1}. alt maç (${missing})`;
            })
            .filter(Boolean);
          if (childKeyErrors.length > 0) {
            throw new Error(`Önerilen listeden takım seçmediniz: ${childKeyErrors.join(', ')}. Mackolik canlı skoru için zorunlu.`);
          }
          payload.child_matches = row.child_matches.map((child) => ({
            id: child.id ?? null,
            home_team: child.home_team?.trim() || null,
            away_team: child.away_team?.trim() || null,
            home_team_unique_key: child.home_team_unique_key?.trim() || null,
            away_team_unique_key: child.away_team_unique_key?.trim() || null,
            prediction: child.prediction?.trim() || null,
            match_time: child.match_time?.trim() || null,
            match_score: child.match_score?.trim() || null,
          }));
        }
      }

      const { data, error: updateError } = await invokeCreateMatchEntry({
        action: 'update_entry',
        payload: {
          id: matchId,
          entry_type: row.entry_type || 'daily_match',
          values: payload,
        },
      });

      if (updateError) throw updateError;
      if (!data?.success) {
        throw new Error(data?.error || 'Güncelleme yapılmadı.');
      }
      setSuccess(`#${matchId} numaralı maç güncellendi. Sonuç: ${payload.result_status}`);
      showFlash('success', `#${matchId} başarıyla kaydedildi.`);
      await loadRecentMatches();
    } catch (err) {
      const message = err?.code
        ? `${err.message} (kod: ${err.code})`
        : (err.message || 'Maç güncellenirken hata oluştu.');
      setError(message);
      showFlash('error', message);
    } finally {
      setSavingId(null);
    }
  };

  return (
    <main className="admin-shell min-h-screen text-white">
      <AnimatePresence>
        {flash && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-x-0 top-4 z-[9999] flex justify-center px-4 pointer-events-none"
          >
            <div className={`max-w-xl px-4 py-3 rounded-xl border shadow-2xl text-sm font-semibold ${
              flash.type === 'success'
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-red-500/15 border-red-500/40 text-red-300'
            }`}>
              {flash.message}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="admin-container max-w-6xl space-y-4 sm:space-y-6">

        {/* Header */}
        <div className="admin-page-header">
          <div className="flex items-start gap-3">
          <Link to="/admin" className="admin-back-button" aria-label="Admin paneline dön">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="admin-page-title">Maç Girişi</h1>
            <p className="admin-page-subtitle">Tekli maç, kombine ve roll kayıtlarını aynı akışla ekleyin; mevcut kayıtları filtreleyip düzenleyin.</p>
          </div>
          </div>
        </div>

        <section className="rounded-[22px] border border-slate-800/90 bg-[linear-gradient(135deg,rgba(15,23,42,0.98),rgba(17,24,39,0.84))] p-2.5 shadow-[0_24px_60px_rgba(2,6,23,0.28)] sm:p-4">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => {
              setModalMode('tekli');
              setSubType('daily_matches');
              setDailyCategory(null);
              setShowCreateModal(true);
            }}
            className="min-h-[62px] rounded-2xl border border-orange-400/40 bg-gradient-to-br from-orange-500/14 to-slate-900/80 px-3.5 py-2.5 text-left text-orange-100 shadow-lg shadow-black/15 transition-all hover:border-orange-300/70 hover:from-orange-500/20"
          >
            <span className="block text-sm font-semibold">+ Tekli Maç Ekle</span>
            <span className="mt-1 block text-[11px] leading-5 text-orange-100/72">Günlük analiz, imza maçı ve tekli maç girişleri.</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setModalMode('kombine');
              setSubType(null);
              setShowCreateModal(true);
            }}
            className="min-h-[62px] rounded-2xl border border-blue-400/40 bg-gradient-to-br from-blue-500/14 to-slate-900/80 px-3.5 py-2.5 text-left text-blue-100 shadow-lg shadow-black/15 transition-all hover:border-blue-300/70 hover:from-blue-500/20"
          >
            <span className="block text-sm font-semibold">+ Kombine Ekle</span>
            <span className="mt-1 block text-[11px] leading-5 text-blue-100/72">Kombine ve roll başlığı ile alt maçlarını tek akışta yönet.</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setModalMode('tekli');
              setSubType('player_predictions');
              setDailyCategory(null);
              setShowCreateModal(true);
            }}
            className="min-h-[62px] rounded-2xl border border-purple-400/40 bg-gradient-to-br from-purple-500/14 to-slate-900/80 px-3.5 py-2.5 text-left text-purple-100 shadow-lg shadow-black/15 transition-all hover:border-purple-300/70 hover:from-purple-500/20"
          >
            <span className="block text-sm font-semibold">+ Oyuncu Bahsi</span>
            <span className="mt-1 block text-[11px] leading-5 text-purple-100/72">Oyuncu özel tahminleri, oranlar ve ticket akışı.</span>
          </button>
        </div>
        </section>

        {/* Inline form removed: create flow is now modal-based */}

        {error ? (
          <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            {error}
          </div>
        ) : null}

        <section className="admin-card mx-auto w-full max-w-6xl space-y-4 p-3 sm:space-y-5 sm:p-6">
          <button
            type="button"
            onClick={() => setShowMatchesPanel((v) => !v)}
            className="w-full flex items-center justify-between gap-3"
          >
            <div className="text-left">
              <h2 className="mb-0 text-lg font-bold text-white sm:text-xl">Girilen Maçlar</h2>
              <p className="mb-0 mt-1 text-xs leading-5 text-slate-400">Kayitlari goruntule, filtrele ve yonet.</p>
            </div>
            <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform ${showMatchesPanel ? 'rotate-180' : ''}`} />
          </button>

          {showMatchesPanel && loadingMatches ? (
            <div className="admin-empty-state">Maçlar yükleniyor...</div>
          ) : showMatchesPanel && matches.length === 0 ? (
            <div className="admin-empty-state flex flex-col items-center gap-3 text-center">
              <span>Kayıt bulunamadı.</span>
              {selectedListDate ? (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedListDate('');
                    setPageIndex(0);
                  }}
                  className="admin-secondary-button min-h-9 px-4 text-xs"
                >
                  ← Takvim aramasına geri dön
                </button>
              ) : null}
            </div>
          ) : showMatchesPanel ? (
            <div className="space-y-3">
              <div className="rounded-2xl border border-slate-800 bg-[linear-gradient(135deg,rgba(15,23,42,0.95),rgba(2,6,23,0.72))] p-3">
                <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                  <div className="flex flex-col justify-center gap-1 xl:min-w-[220px]">
                    <p className="mb-0 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">Filtreler</p>
                    <p className="mb-0 text-[11px] text-slate-500">Listeyi tarih, tip ve sayfa boyutuna gore daralt.</p>
                  </div>
                  <div className="grid grid-cols-1 items-center gap-2 sm:grid-cols-2 xl:grid-cols-[120px_minmax(0,1fr)_150px_auto_auto]">
                    <select
                      value={pageSize}
                      onChange={(e) => { setPageSize(parseInt(e.target.value, 10)); setPageIndex(0); }}
                      className="admin-select min-h-10 w-full text-xs"
                    >
                      <option value={25}>25 maç</option>
                      <option value={50}>50 maç</option>
                      <option value={100}>100 maç</option>
                    </select>
                    <AdminDatePicker
                      value={selectedListDate}
                      onChange={(nextValue) => { setSelectedListDate(nextValue); setPageIndex(0); }}
                      placeholder="Tarihe göre filtrele"
                      className="w-full text-xs"
                    />
                    <select
                      value={listFilter}
                      onChange={(e) => { setListFilter(e.target.value); setPageIndex(0); }}
                      className="admin-select min-h-10 w-full text-xs"
                    >
                      <option value="all">Hepsi</option>
                      <option value="daily_match">Tekli</option>
                      <option value="player_prediction">Oyuncu Bahsi</option>
                      <option value="gunun_kombinesi">Kombine</option>
                      <option value="whatsapp_roll">Roll</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => loadRecentMatches(pageSize, pageIndex)}
                      className="admin-secondary-button min-h-10 w-full px-4 text-xs"
                    >
                      Yenile
                    </button>
                    {selectedListDate && (
                      <button
                        type="button"
                        onClick={() => { setSelectedListDate(''); setPageIndex(0); }}
                        className="admin-secondary-button min-h-10 w-full px-4 text-xs"
                      >
                        Temizle
                      </button>
                    )}
                  </div>
                </div>
              </div>
              {matches.map((m) => {
                const isOpen = expandedId === m.id;
                const edit = editingRows[m.id] || {};
                const entryType = m.entry_type || 'daily_match';
                const isDailyMatch = entryType === 'daily_match';
                const isPlayerPrediction = entryType === 'player_prediction';
                const summaryTitle = isDailyMatch
                  ? `${m.home_team} - ${m.away_team}`
                  : isPlayerPrediction
                    ? (m.player_name || 'Oyuncu Bahsi')
                  : (m.title || (entryType === 'gunun_kombinesi' ? 'Günün Kombinesi' : 'Atilla Özel Roll'));
                const dateValue = isDailyMatch
                  ? (m.match_date || '-')
                  : (isPlayerPrediction ? (m.display_date || '-') : (m.display_date || m.kombine_date || m.roll_date || '-'));
                const timeValue = isDailyMatch ? (m.match_time || '') : (isPlayerPrediction ? (m.match_time || '') : (m.start_time || ''));
                const categoryValue = m.category || '-';
                const ticketValue = !isDailyMatch ? (m.required_tickets ?? '-') : null;
                const resultValue = m.result_status || 'Bekleniyor';
                const resultTone = resultValue === 'Kazandı' ? 'emerald' : resultValue === 'Kaybetti' ? 'red' : resultValue === 'İptal' ? 'amber' : 'blue';
                const typeBadge = isDailyMatch ? 'Tekli' : isPlayerPrediction ? 'Oyuncu' : entryType === 'gunun_kombinesi' ? 'Kombine' : 'Roll';
                const typeTone = isDailyMatch ? 'blue' : isPlayerPrediction ? 'purple' : 'amber';

                return (
                  <div key={m.entry_key || `${m.entry_type || 'daily_match'}_${m.id}`} className="rounded-2xl border border-slate-700/70 bg-[linear-gradient(180deg,rgba(15,23,42,0.88),rgba(15,23,42,0.72))] overflow-hidden shadow-lg shadow-black/10">
                    <div className="flex items-start gap-2 p-2.5 sm:p-4">
                      <HoverCard openDelay={140} closeDelay={90}>
                        <HoverCardTrigger asChild>
                          <button
                            type="button"
                            onClick={() => toggleExpand(m)}
                            className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded-xl px-1.5 py-1 text-left transition-colors hover:bg-slate-950/55 sm:px-2"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-[14px] font-semibold text-white sm:text-[15px]">
                                {summaryTitle}
                              </p>
                              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                <MetaBadge tone={typeTone}>{typeBadge}</MetaBadge>
                                {timeValue ? <MetaBadge tone="amber">{timeValue}</MetaBadge> : null}
                                <MetaBadge tone={resultTone}>Sonuç: {resultValue}</MetaBadge>
                                <MetaBadge tone="purple">{categoryValue}</MetaBadge>
                                {ticketValue !== null ? <MetaBadge tone="amber">Ticket: {ticketValue}</MetaBadge> : null}
                              </div>
                              <p className="mt-1.5 text-[11px] leading-5 text-slate-400 sm:text-[12px]">
                                #{m.id} <span className="mx-1 text-slate-600">•</span> {dateValue}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700 bg-slate-950/60">
                                <ChevronDown className={`h-4 w-4 text-slate-300 transition-transform shrink-0 ${isOpen ? 'rotate-180' : ''}`} />
                              </div>
                            </div>
                          </button>
                        </HoverCardTrigger>
                        <HoverCardContent
                          align="start"
                          side="bottom"
                          sideOffset={14}
                          className="w-auto border border-slate-800 bg-slate-950/95 p-2 shadow-2xl shadow-black/40 backdrop-blur-xl"
                        >
                          <AdminEntryPreviewPopover entry={m} />
                        </HoverCardContent>
                      </HoverCard>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); handleDeleteMatch(m); }}
                        disabled={deletingId === m.id}
                        className="shrink-0 flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700 bg-slate-950/60 text-slate-400 hover:text-red-400 hover:border-red-400/40 hover:bg-red-400/10 transition-colors disabled:opacity-40"
                        title="Maçı sil"
                      >
                        {deletingId === m.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                      </button>
                    </div>

                    {isOpen && (
                      <div className="space-y-4 border-t border-slate-800 p-3 sm:p-4">
                        {isDailyMatch ? (
                          <>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <Input value={edit.home_team || ''} onChange={(e) => handleEditDailyTeamInput(m.id, 'home_team', e.target.value)} className="admin-input" placeholder="Ev Sahibi" />
                                {teamSuggestions[`edit_${m.id}_home_team`]?.length > 0 && (
                                  <div className="mt-1 max-h-40 overflow-y-auto rounded-md border border-slate-700 bg-slate-950/95">
                                    {teamSuggestions[`edit_${m.id}_home_team`].map((s) => (
                                      <button key={`${s.UniqueKey}-${s.TeamName}`} type="button" onClick={() => selectTeamForEditDaily(m.id, 'home_team', s.TeamName, s.UniqueKey)} className="block w-full text-left px-2 py-1 text-xs text-slate-200 hover:bg-slate-800">
                                        {s.TeamName} <span className="text-slate-500">({s.UniqueKey})</span>
                                      </button>
                                    ))}
                                  </div>
                                )}
                                <TeamKeyStatus teamName={edit.home_team} uniqueKey={edit.home_team_unique_key} />
                              </div>
                              <div>
                                <Input value={edit.away_team || ''} onChange={(e) => handleEditDailyTeamInput(m.id, 'away_team', e.target.value)} className="admin-input" placeholder="Deplasman" />
                                {teamSuggestions[`edit_${m.id}_away_team`]?.length > 0 && (
                                  <div className="mt-1 max-h-40 overflow-y-auto rounded-md border border-slate-700 bg-slate-950/95">
                                    {teamSuggestions[`edit_${m.id}_away_team`].map((s) => (
                                      <button key={`${s.UniqueKey}-${s.TeamName}`} type="button" onClick={() => selectTeamForEditDaily(m.id, 'away_team', s.TeamName, s.UniqueKey)} className="block w-full text-left px-2 py-1 text-xs text-slate-200 hover:bg-slate-800">
                                        {s.TeamName} <span className="text-slate-500">({s.UniqueKey})</span>
                                      </button>
                                    ))}
                                  </div>
                                )}
                                <TeamKeyStatus teamName={edit.away_team} uniqueKey={edit.away_team_unique_key} />
                              </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <AdminDatePicker value={edit.match_date || ''} onChange={(nextValue) => setEditValue(m.id, 'match_date', nextValue)} />
                              <Input value={edit.match_time || ''} onChange={(e) => setEditValue(m.id, 'match_time', formatTimeInput(e.target.value))} className="admin-input" placeholder="HH:MM" />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <Input value={edit.prediction || ''} onChange={(e) => setEditValue(m.id, 'prediction', e.target.value)} className="admin-input" placeholder="Tahmin" />
                              <Input type="number" min="0" value={edit.required_tickets ?? ''} onChange={(e) => setEditValue(m.id, 'required_tickets', e.target.value)} className="admin-input" placeholder="Ticket" />
                            </div>
                            <div className="space-y-3">
                              <div className="flex items-center justify-between bg-slate-800 border border-slate-700 rounded-lg px-3 py-2">
                                <span className="text-xs text-slate-300">Analiz Metni</span>
                                <button type="button" onClick={() => setEditValue(m.id, 'analysis_enabled', !edit.analysis_enabled)} className={`relative w-10 h-5 rounded-full transition-colors ${edit.analysis_enabled ? 'bg-green-500' : 'bg-red-500'}`}>
                                  <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full transition-transform ${edit.analysis_enabled ? 'translate-x-5' : ''}`} />
                                </button>
                              </div>
                              <textarea rows={3} value={edit.analysis || ''} onChange={(e) => setEditValue(m.id, 'analysis', e.target.value)} disabled={!edit.analysis_enabled} className={`admin-textarea ${edit.analysis_enabled ? '' : 'opacity-50 cursor-not-allowed'}`} placeholder={edit.analysis_enabled ? 'Analiz metni' : 'Analiz girişi kapalı'} />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                              <Input type="number" value={edit.confidence ?? ''} onChange={(e) => setEditValue(m.id, 'confidence', e.target.value)} className="admin-input" placeholder="Güven" />
                              <Input type="text" inputMode="decimal" value={edit.base_odd ?? ''} onChange={(e) => setEditValue(m.id, 'base_odd', formatOddInput(e.target.value))} className="admin-input" placeholder="Oran" />
                              <Input value={edit.match_score || ''} onChange={(e) => setEditValue(m.id, 'match_score', e.target.value)} className="admin-input" placeholder="Skor" />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <select value={edit.category || ''} onChange={(e) => setEditValue(m.id, 'category', e.target.value)} className="admin-select">
                                <option value="">Kategori</option>
                                {DAILY_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                              </select>
                              <select value={edit.result_status || 'Bekleniyor'} onChange={(e) => setEditValue(m.id, 'result_status', e.target.value)} className="admin-select">
                                {RESULT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                              </select>
                            </div>
                            <Input value={edit.analyst_name || ''} onChange={(e) => setEditValue(m.id, 'analyst_name', e.target.value)} className="admin-input" placeholder="Analist adı" />
                            <div className="flex items-center justify-between bg-slate-800 border border-slate-700 rounded-lg px-3 py-2">
                              <span className="text-xs text-slate-300">İmza Maçı</span>
                              <button type="button" onClick={() => setEditValue(m.id, 'is_signature_match', !edit.is_signature_match)} className={`relative w-10 h-5 rounded-full transition-colors ${edit.is_signature_match ? 'bg-green-500' : 'bg-slate-600'}`}>
                                <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full transition-transform ${edit.is_signature_match ? 'translate-x-5' : ''}`} />
                              </button>
                            </div>
                          </>
                        ) : isPlayerPrediction ? (
                          <>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <Input value={edit.player_name || ''} onChange={(e) => setEditValue(m.id, 'player_name', e.target.value)} className="admin-input" placeholder="Oyuncu Adı" />
                              <AdminDatePicker value={edit.display_date || ''} onChange={(nextValue) => setEditValue(m.id, 'display_date', nextValue)} />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <Input value={edit.match_time || ''} onChange={(e) => setEditValue(m.id, 'match_time', formatTimeInput(e.target.value))} className="admin-input" placeholder="HH:MM" />
                              <Input value={edit.category || ''} readOnly className="admin-input opacity-70" placeholder="Kategori" />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <Input value={edit.prediction || ''} onChange={(e) => setEditValue(m.id, 'prediction', e.target.value)} className="admin-input" placeholder="Bahis Tahmini" />
                              <Input type="text" inputMode="decimal" value={edit.odds ?? ''} onChange={(e) => setEditValue(m.id, 'odds', formatOddInput(e.target.value))} className="admin-input" placeholder="Oran" />
                            </div>
                            <div className="space-y-3">
                              <div className="flex items-center justify-between bg-slate-800 border border-slate-700 rounded-lg px-3 py-2">
                                <span className="text-xs text-slate-300">Analiz Metni</span>
                                <button type="button" onClick={() => setEditValue(m.id, 'analysis_enabled', !edit.analysis_enabled)} className={`relative w-10 h-5 rounded-full transition-colors ${edit.analysis_enabled ? 'bg-green-500' : 'bg-red-500'}`}>
                                  <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full transition-transform ${edit.analysis_enabled ? 'translate-x-5' : ''}`} />
                                </button>
                              </div>
                              <textarea rows={3} value={edit.analysis || ''} onChange={(e) => setEditValue(m.id, 'analysis', e.target.value)} disabled={!edit.analysis_enabled} className={`admin-textarea ${edit.analysis_enabled ? '' : 'opacity-50 cursor-not-allowed'}`} placeholder={edit.analysis_enabled ? 'Analiz metni' : 'Analiz girişi kapalı'} />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                              <Input type="number" value={edit.confidence ?? ''} onChange={(e) => setEditValue(m.id, 'confidence', e.target.value)} className="admin-input" placeholder="Güven" />
                              <Input type="number" min="0" value={edit.required_tickets ?? ''} onChange={(e) => setEditValue(m.id, 'required_tickets', e.target.value)} className="admin-input" placeholder="Ticket" />
                              <select value={edit.result_status || 'Bekleniyor'} onChange={(e) => setEditValue(m.id, 'result_status', e.target.value)} className="admin-select">
                                {RESULT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                              </select>
                            </div>
                            <div className="flex items-center justify-between bg-slate-800 border border-slate-700 rounded-lg px-3 py-2">
                              <span className="text-xs text-slate-300">İçerik Kilitli</span>
                              <button type="button" onClick={() => setEditValue(m.id, 'is_content_locked', !edit.is_content_locked)} className={`relative w-10 h-5 rounded-full transition-colors ${edit.is_content_locked ? 'bg-green-500' : 'bg-slate-600'}`}>
                                <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full transition-transform ${edit.is_content_locked ? 'translate-x-5' : ''}`} />
                              </button>
                            </div>
                          </>
                        ) : (
                          <>
                            <Input value={edit.title || ''} onChange={(e) => setEditValue(m.id, 'title', e.target.value)} className="admin-input" placeholder="Başlık" />
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <AdminDatePicker
                                value={entryType === 'gunun_kombinesi' ? (edit.kombine_date || '') : (edit.roll_date || '')}
                                onChange={(nextValue) => setEditValue(m.id, entryType === 'gunun_kombinesi' ? 'kombine_date' : 'roll_date', nextValue)}
                              />
                              <Input value={edit.start_time || ''} onChange={(e) => setEditValue(m.id, 'start_time', formatTimeInput(e.target.value))} className="admin-input" placeholder="HH:MM" />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <Input type="number" min="0" value={edit.required_tickets ?? ''} onChange={(e) => setEditValue(m.id, 'required_tickets', e.target.value)} className="admin-input" placeholder="Ticket" />
                              <Input type="number" value={edit.confidence ?? ''} onChange={(e) => setEditValue(m.id, 'confidence', e.target.value)} className="admin-input" placeholder="Güven" />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <Input type="number" step="0.01" min="1" value={edit.total_odd_iddaa ?? ''} onChange={(e) => setEditValue(m.id, 'total_odd_iddaa', e.target.value)} className="admin-input" placeholder="İddaa Oranı" />
                              <Input type="number" step="0.01" min="1" value={edit.total_odd_abroad ?? ''} onChange={(e) => setEditValue(m.id, 'total_odd_abroad', e.target.value)} className="admin-input" placeholder="Yurtdışı Oranı" />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <select value={edit.category || ''} onChange={(e) => setEditValue(m.id, 'category', e.target.value)} className="admin-select">
                                <option value="">Kategori</option>
                                {(entryType === 'gunun_kombinesi' ? KOMBINE_CATEGORIES : ROLL_CATEGORIES).map((c) => <option key={c} value={c}>{c}</option>)}
                              </select>
                              <select value={edit.result_status || 'Bekleniyor'} onChange={(e) => setEditValue(m.id, 'result_status', e.target.value)} className="admin-select">
                                {RESULT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                              </select>
                            </div>
                            <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/40 p-3">
                              <div>
                                <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">Alt Maçlar</p>
                                <p className="text-xs text-slate-500">Kombine başlığının altındaki maçları burada düzenleyebilirsin.</p>
                              </div>
                              {Array.isArray(edit.child_matches) && edit.child_matches.length > 0 ? (
                                <div className="space-y-3">
                                  {edit.child_matches.map((child, childIndex) => (
                                    <div key={child.id || `${m.id}-${childIndex}`} className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 space-y-3">
                                      <div className="flex items-center justify-between">
                                        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-300">
                                          {childIndex + 1}. Alt Maç
                                        </span>
                                        {child.score_sync_status ? (
                                          <span className="text-[10px] uppercase tracking-wider text-slate-500">
                                            {child.score_sync_status}
                                          </span>
                                        ) : null}
                                      </div>
                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                          <Input
                                            value={child.home_team || ''}
                                            onChange={(e) => handleEditChildTeamInput(m.id, childIndex, 'home_team', e.target.value)}
                                            className="admin-input"
                                            placeholder="Ev Sahibi"
                                          />
                                          {teamSuggestions[`edit_child_${m.id}_${childIndex}_home_team`]?.length > 0 && (
                                            <div className="mt-1 max-h-40 overflow-y-auto rounded-md border border-slate-700 bg-slate-950/95">
                                              {teamSuggestions[`edit_child_${m.id}_${childIndex}_home_team`].map((s) => (
                                                <button key={`${s.UniqueKey}-${s.TeamName}`} type="button" onClick={() => selectTeamForEditChild(m.id, childIndex, 'home_team', s.TeamName, s.UniqueKey)} className="block w-full text-left px-2 py-1 text-xs text-slate-200 hover:bg-slate-800">
                                                  {s.TeamName} <span className="text-slate-500">({s.UniqueKey})</span>
                                                </button>
                                              ))}
                                            </div>
                                          )}
                                          <TeamKeyStatus teamName={child.home_team} uniqueKey={child.home_team_unique_key} />
                                        </div>
                                        <div>
                                          <Input
                                            value={child.away_team || ''}
                                            onChange={(e) => handleEditChildTeamInput(m.id, childIndex, 'away_team', e.target.value)}
                                            className="admin-input"
                                            placeholder="Deplasman"
                                          />
                                          {teamSuggestions[`edit_child_${m.id}_${childIndex}_away_team`]?.length > 0 && (
                                            <div className="mt-1 max-h-40 overflow-y-auto rounded-md border border-slate-700 bg-slate-950/95">
                                              {teamSuggestions[`edit_child_${m.id}_${childIndex}_away_team`].map((s) => (
                                                <button key={`${s.UniqueKey}-${s.TeamName}`} type="button" onClick={() => selectTeamForEditChild(m.id, childIndex, 'away_team', s.TeamName, s.UniqueKey)} className="block w-full text-left px-2 py-1 text-xs text-slate-200 hover:bg-slate-800">
                                                  {s.TeamName} <span className="text-slate-500">({s.UniqueKey})</span>
                                                </button>
                                              ))}
                                            </div>
                                          )}
                                          <TeamKeyStatus teamName={child.away_team} uniqueKey={child.away_team_unique_key} />
                                        </div>
                                      </div>
                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <Input
                                          value={child.prediction || ''}
                                          onChange={(e) => setEditChildValue(m.id, childIndex, 'prediction', e.target.value)}
                                          className="admin-input"
                                          placeholder="Tahmin"
                                        />
                                        <Input
                                          value={child.match_time || ''}
                                          onChange={(e) => setEditChildValue(m.id, childIndex, 'match_time', formatTimeInput(e.target.value))}
                                          className="admin-input"
                                          placeholder="HH:MM"
                                        />
                                      </div>
                                      <Input
                                        value={child.match_score || ''}
                                        onChange={(e) => setEditChildValue(m.id, childIndex, 'match_score', e.target.value)}
                                        className="admin-input"
                                        placeholder="Skor"
                                      />
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <div className="rounded-lg border border-dashed border-slate-800 px-3 py-4 text-center text-xs text-slate-500">
                                  Bu kombine için alt maç verisi bulunamadı.
                                </div>
                              )}
                            </div>
                          </>
                        )}
                        <div className="flex items-center justify-end gap-2">
                          <button type="button" onClick={() => handleDeleteMatch(m)} disabled={deletingId === m.id} className="admin-danger-button min-h-9 text-xs">
                            {deletingId === m.id ? 'Siliniyor...' : 'Sil'}
                          </button>
                          <button type="button" onClick={() => handleUpdateMatch(m.id)} disabled={savingId === m.id} className="admin-primary-button min-h-9 text-xs">
                            {savingId === m.id ? <><Loader2 className="h-3.5 w-3.5 animate-spin" />Kaydediliyor...</> : 'Kaydet'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
              <div className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-950/35 px-3.5 py-3">
                <p className="mb-0 text-[11px] text-slate-500">Liste sayfalaması</p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
                    disabled={pageIndex === 0}
                    className="admin-secondary-button min-h-10 px-3 text-xs"
                  >
                    ←
                  </button>
                  <span className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-300">Sayfa {pageIndex + 1}</span>
                  <button
                    type="button"
                    onClick={() => setPageIndex((p) => p + 1)}
                    disabled={matches.length < pageSize}
                    className="admin-secondary-button min-h-10 px-3 text-xs"
                  >
                    →
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </section>
      </div>
      <AnimatePresence>
        {confirmDeleteMatch && (
          <motion.div
            className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setConfirmDeleteMatch(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl shadow-black/40"
            >
              <div className="px-5 py-4 border-b border-slate-800">
                <h3 className="mb-0 text-base font-bold text-white">Maçı Sil</h3>
              </div>
              <div className="px-5 py-4">
                <p className="text-sm text-slate-300">
                  <span className="font-semibold text-white">{confirmDeleteMatch.home_team} - {confirmDeleteMatch.away_team}</span> maçını silmek istediğine emin misin?
                </p>
              </div>
              <div className="px-5 py-4 border-t border-slate-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteMatch(null)}
                  className="admin-secondary-button min-h-9 text-xs"
                >
                  Vazgeç
                </button>
                <button
                  type="button"
                  onClick={() => runDeleteMatch(confirmDeleteMatch)}
                  className="admin-danger-button min-h-9 bg-red-600 text-white hover:bg-red-500 text-xs"
                >
                  Evet, Sil
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {showCreateModal && (
          <motion.div
            className="fixed inset-0 z-[110] bg-slate-950/70 backdrop-blur-sm overflow-y-auto"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="min-h-full flex items-start justify-center p-4 pt-20 pb-8">
              <motion.div
                initial={{ opacity: 0, y: 12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, scale: 0.98 }}
                transition={{ duration: 0.18 }}
                className="w-full max-w-5xl rounded-[28px] border border-slate-700 bg-[linear-gradient(180deg,rgba(15,23,42,0.98),rgba(15,23,42,0.92))] shadow-2xl shadow-black/50"
              >
                {/* Header */}
                <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between sticky top-0 bg-slate-900/95 backdrop-blur z-10 rounded-t-2xl">
                  <div className="w-12 shrink-0">
                    {subType && (
                      <button type="button" onClick={() => { setSubType(null); setDailyCategory(null); }}
                        className="text-xs text-slate-400 hover:text-white transition-colors">
                        ← Geri
                      </button>
                    )}
                  </div>
                  <div className="flex-1 flex justify-center">
                    <h3 className="mb-0 text-base font-bold text-white text-center">
                      {!modalMode && 'Yeni Maç Ekle'}
                      {modalMode === 'tekli' && !subType && 'Tekli Maç — Tür Seç'}
                      {modalMode === 'tekli' && subType === 'daily_matches' && !dailyCategory && 'Kategori Seç'}
                      {modalMode === 'tekli' && subType === 'daily_matches' && dailyCategory && 'Tekli Maç Girişi'}
                      {modalMode === 'tekli' && subType === 'player_predictions' && 'Oyuncu Bahsi Girişi'}
                      {modalMode === 'kombine' && !subType && 'Kombine Türü Seç'}
                      {modalMode === 'kombine' && subType === 'gunun_kombinesi' && `Günün Kombinesi (${kombineMatches.length} Maç)`}
                      {modalMode === 'kombine' && subType === 'whatsapp_rolls' && `Atilla Özel Roll (${kombineMatches.length} Maç)`}
                    </h3>
                  </div>
                  <div className="w-12 shrink-0 flex justify-end">
                    <button type="button" onClick={closeCreateModal} className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="p-4 sm:p-6 lg:p-7">
                  {/* ── Step 1: Type selection ── */}
                  {!modalMode && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-4">
                      <button
                        type="button"
                        onClick={() => setModalMode('tekli')}
                        className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-700 bg-[linear-gradient(180deg,rgba(30,41,59,0.72),rgba(15,23,42,0.9))] p-8 hover:border-orange-500/60 hover:bg-orange-500/10 transition-all group"
                      >
                        <span className="text-4xl font-black text-orange-400 group-hover:scale-110 transition-transform">1</span>
                        <span className="text-sm font-semibold text-white">Tekli Maç</span>
                        <span className="text-xs text-slate-400 text-center">Tek bir maç analizi ekle</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setModalMode('kombine')}
                        className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-700 bg-[linear-gradient(180deg,rgba(30,41,59,0.72),rgba(15,23,42,0.9))] p-8 hover:border-blue-500/60 hover:bg-blue-500/10 transition-all group"
                      >
                        <span className="text-4xl font-black text-blue-400 group-hover:scale-110 transition-transform">2+</span>
                        <span className="text-sm font-semibold text-white">Kombine</span>
                        <span className="text-xs text-slate-400 text-center">Birden fazla maç birlikte ekle</span>
                      </button>
                    </div>
                  )}

                  {/* ── Step 2b: Tekli tip seçimi ── */}
                  {modalMode === 'tekli' && !subType && (
                    <div className="grid grid-cols-1 gap-4 py-4">
                      {TEKLI_TYPES.filter(t => t.id !== 'imza_maci_tavsiyesi').map(t => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setSubType(t.id)}
                          className={`flex flex-col items-start gap-2 rounded-2xl border p-4 transition-all text-left shadow-lg shadow-black/10 ${
                            t.id === 'daily_matches'
                              ? 'border-orange-500/45 bg-orange-500/10 hover:bg-orange-500/20'
                              : 'border-purple-500/45 bg-purple-500/10 hover:bg-purple-500/20'
                          }`}
                        >
                          <span className="font-semibold text-white">{t.label}</span>
                          <span className="text-xs text-slate-400">{t.desc}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* ── Step 3a: Daily Matches form ── */}
                  {modalMode === 'tekli' && subType === 'daily_matches' && !dailyCategory && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 py-4">
                      {DAILY_CATEGORIES.map(c => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setDailyCategory(c)}
                          className="rounded-2xl border border-slate-700 bg-slate-800/50 p-3.5 hover:border-blue-500/60 hover:bg-blue-500/10 transition-all text-white text-sm font-medium"
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* ── Step 4a: Tekli Maç form (daily_matches) ── */}
                  {modalMode === 'tekli' && subType === 'daily_matches' && dailyCategory && (
                    <form onSubmit={handleSubmit} className="space-y-5">
                      <MackolikPickerButton onClick={() => openPickerFor('form', form.match_date)} filledTeams={form.home_team && form.away_team} />
                      <FormSection
                        title="Özet ve görünürlük"
                        description="Bu tekli maçın yayında nasıl görüneceğini belirleyen ana bilgiler."
                        accent="orange"
                      >
                        <div className="grid gap-3 sm:grid-cols-4">
                          <CompactStat label="Kategori" value={dailyCategory || 'Tekli maç'} accent="orange" />
                          <CompactStat label="Durum" value={form.result_status || 'Bekleniyor'} accent={form.result_status === 'Kazandı' ? 'green' : form.result_status === 'Kaybetti' ? 'orange' : 'blue'} />
                          <CompactStat label="Ticket" value={String(form.required_tickets || 0)} accent="blue" />
                          <CompactStat label="Oran" value={String(form.base_odd || '-')} accent="purple" />
                        </div>
                      </FormSection>

                      <FormSection
                        title="Maç bilgileri"
                        description="Takımlar, tarih ve yayın kartında görünen ana tahmin verileri."
                        accent="slate"
                      >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Field label="Ev Sahibi" required>
                          <Input placeholder="örn: Galatasaray" value={form.home_team} onChange={e => handleFormTeamInput('home_team', e.target.value)} className="admin-input" required />
                          {(teamSuggestions.form_home_team || []).length > 0 && (
                            <div className="mt-2 max-h-44 overflow-y-auto rounded-lg border border-slate-700 bg-slate-900/95">
                              {(teamSuggestions.form_home_team || []).map((item) => (
                                <button key={`${item.UniqueKey}-home`} type="button" className="block w-full px-3 py-2 text-left text-xs text-slate-200 hover:bg-slate-800" onClick={() => selectTeamForForm('home_team', item.TeamName, item.UniqueKey)}>{item.TeamName}</button>
                              ))}
                            </div>
                          )}
                          <TeamKeyStatus teamName={form.home_team} uniqueKey={form.home_team_unique_key} />
                        </Field>
                        <Field label="Deplasman" required>
                          <Input placeholder="örn: Fenerbahçe" value={form.away_team} onChange={e => handleFormTeamInput('away_team', e.target.value)} className="admin-input" required />
                          {(teamSuggestions.form_away_team || []).length > 0 && (
                            <div className="mt-2 max-h-44 overflow-y-auto rounded-lg border border-slate-700 bg-slate-900/95">
                              {(teamSuggestions.form_away_team || []).map((item) => (
                                <button key={`${item.UniqueKey}-away`} type="button" className="block w-full px-3 py-2 text-left text-xs text-slate-200 hover:bg-slate-800" onClick={() => selectTeamForForm('away_team', item.TeamName, item.UniqueKey)}>{item.TeamName}</button>
                              ))}
                            </div>
                          )}
                          <TeamKeyStatus teamName={form.away_team} uniqueKey={form.away_team_unique_key} />
                        </Field>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Field label="Maç Tarihi" required>
                          <AdminDatePicker value={form.match_date} onChange={nextValue => set('match_date', nextValue)} required />
                        </Field>
                        <Field label="Maç Saati" required>
                          <Input value={form.match_time} onChange={e => set('match_time', formatTimeInput(e.target.value))} placeholder="00:00" maxLength={5} className="admin-input" required />
                        </Field>
                      </div>
                      <Field label="Kategori" required>
                        <select value={form.category} onChange={e => set('category', e.target.value)} required className="admin-select">
                          <option value="">Kategori seçin...</option>
                          {DAILY_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                        </select>
                      </Field>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Field label="Analist" required>
                          <select
                            value={form.analyst_name === 'Atilla Arda Bora' ? 'Atilla Arda Bora' : (form.analyst_name ? 'Diğer' : '')}
                            onChange={(e) => {
                              if (e.target.value === 'Atilla Arda Bora') set('analyst_name', 'Atilla Arda Bora');
                              else set('analyst_name', '');
                            }}
                            required
                            className="admin-select"
                          >
                            <option value="">Seçin...</option>
                            {ANALYST_PRESETS.map((a) => <option key={a} value={a}>{a}</option>)}
                          </select>
                        </Field>
                        <Field label="Analist Adı">
                          <Input placeholder="Manuel isim girin" value={form.analyst_name === 'Atilla Arda Bora' ? '' : (form.analyst_name || '')} onChange={(e) => set('analyst_name', e.target.value)} disabled={form.analyst_name === 'Atilla Arda Bora'} className="admin-input disabled:opacity-50" />
                        </Field>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Field label="Tahmin" required>
                          <Input value={form.prediction} onChange={e => set('prediction', e.target.value)} className="admin-input" required />
                        </Field>
                        <Field label="Oran">
                          <Input type="text" inputMode="decimal" value={form.base_odd} onChange={e => set('base_odd', formatOddInput(e.target.value))} className="admin-input" placeholder="örn: 1.85" />
                        </Field>
                      </div>
                      </FormSection>

                      <FormSection
                        title="Analist ve içerik"
                        description="Analiz metni, güven skoru ve yayındaki analist bilgisini burada yönet."
                        accent="purple"
                      >
                      <Field label="Analiz Metni">
                        <textarea rows={4} placeholder="Detaylı analiz... (ticket sonrası görünür)" value={form.analysis} onChange={e => set('analysis', e.target.value)} className="admin-textarea resize-none" />
                      </Field>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Field label="Güven Skoru">
                          <ConfidenceInput value={form.confidence} onChange={(v) => set('confidence', v)} />
                        </Field>
                        <Field label="Gerekli Ticket" required>
                          <Input type="number" min="0" value={form.required_tickets} onChange={e => set('required_tickets', e.target.value)} className="admin-input" required />
                        </Field>
                      </div>
                      </FormSection>

                      <FormSection
                        title="Sonuç ve yayın durumu"
                        description="Sonuç, skor ve imza maçı görünürlüğünü buradan kontrol et."
                        accent="green"
                      >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Field label="Sonuç Durumu">
                          <select value={form.result_status} onChange={e => set('result_status', e.target.value)} className="admin-select">
                            {RESULT_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                          </select>
                        </Field>
                        <Field label="Maç Skoru">
                          <Input value={form.match_score} onChange={e => set('match_score', e.target.value)} className="admin-input" placeholder="örn: 2-1" />
                        </Field>
                      </div>
                      <ToggleRow
                        title="İmza Maçı"
                        description="Ana sayfada öne çıkan maç olarak göster."
                        enabled={form.is_signature_match}
                        onToggle={() => set('is_signature_match', !form.is_signature_match)}
                      />
                      </FormSection>
                      <div className="flex items-center justify-end gap-2">
                        <button type="button" onClick={closeCreateModal} className="admin-secondary-button text-xs">Vazgeç</button>
                        <button type="submit" disabled={submitting} className="admin-primary-button bg-orange-600 hover:bg-orange-500 text-xs">
                          {submitting ? 'Kaydediliyor...' : 'Kaydet'}
                        </button>
                      </div>
                    </form>
                  )}

                  {modalMode === 'tekli' && subType === 'player_predictions' && (
                    <form onSubmit={handlePlayerSubmit} className="space-y-5">
                      <MackolikPickerButton onClick={() => openPickerFor('playerForm', playerForm.display_date)} filledTeams={false} hint="Oyuncu bahsinde sadece tarih + saat doldurulur" />
                      <FormSection
                        title="Oyuncu bahis özeti"
                        description="Oyuncu tahmini için tarih, durum ve erişim bilgisini tek bakışta düzenle."
                        accent="purple"
                      >
                        <div className="grid gap-3 sm:grid-cols-4">
                          <CompactStat label="Kategori" value={playerForm.category || 'Oyuncu Tahmini'} accent="purple" />
                          <CompactStat label="Durum" value={playerForm.result_status || 'Bekleniyor'} accent="blue" />
                          <CompactStat label="Ticket" value={String(playerForm.required_tickets || 0)} accent="orange" />
                          <CompactStat label="Kilit" value={playerForm.is_content_locked ? 'Kapalı' : 'Açık'} accent="green" />
                        </div>
                      </FormSection>
                      <FormSection
                        title="Temel bilgiler"
                        description="Oyuncu adı, tahmin ve oranı kompakt bir yapıda gir."
                        accent="slate"
                      >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Field label="Oyuncu Adı" required>
                          <Input
                            placeholder="örn: Mauro Icardi"
                            value={playerForm.player_name}
                            onChange={e => setPlayerForm(prev => ({ ...prev, player_name: e.target.value }))}
                            className="admin-input"
                            required
                          />
                        </Field>
                        <Field label="Maç Saati">
                          <Input
                            value={playerForm.match_time}
                            onChange={e => setPlayerForm(prev => ({ ...prev, match_time: formatTimeInput(e.target.value) }))}
                            placeholder="00:00"
                            maxLength={5}
                            className="admin-input"
                          />
                        </Field>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Field label="Tarih" required>
                          <AdminDatePicker
                            value={playerForm.display_date}
                            onChange={nextValue => setPlayerForm(prev => ({ ...prev, display_date: nextValue }))}
                            required
                          />
                        </Field>
                        <Field label="Kategori" required>
                          <Input
                            value={playerForm.category}
                            readOnly
                            className="admin-input"
                            placeholder="Oyuncu Tahmini"
                            required
                          />
                        </Field>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Field label="Bahis Tahmini" required>
                          <Input
                            value={playerForm.prediction}
                            onChange={e => setPlayerForm(prev => ({ ...prev, prediction: e.target.value }))}
                            className="admin-input"
                            placeholder="örn: 2+ şut çeker"
                            required
                          />
                        </Field>
                        <Field label="Oran">
                          <Input
                            type="text"
                            inputMode="decimal"
                            value={playerForm.odds}
                            onChange={e => setPlayerForm(prev => ({ ...prev, odds: formatOddInput(e.target.value) }))}
                            className="admin-input"
                            placeholder="örn: 1.72"
                          />
                        </Field>
                      </div>
                      </FormSection>

                      <FormSection
                        title="Analiz ve erişim"
                        description="Oyuncu analizinin açık olup olmadığını ve yayın erişimini kontrol et."
                        accent="green"
                      >
                      <div className="space-y-3">
                        <ToggleRow
                          title="Analiz Metni"
                          description="Varsayılan kapalı, açınca metin girişi aktif olur."
                          enabled={playerForm.analysis_enabled}
                          enabledColor="bg-green-500"
                          disabledColor="bg-red-500"
                          onToggle={() => setPlayerForm(prev => ({ ...prev, analysis_enabled: !prev.analysis_enabled, analysis: prev.analysis_enabled ? '' : prev.analysis }))}
                        />
                        <textarea
                          rows={4}
                          placeholder={playerForm.analysis_enabled ? 'Oyuncu bahis analizi, istatistik ve yorum...' : 'Analiz girişi kapalı'}
                          value={playerForm.analysis}
                          onChange={e => setPlayerForm(prev => ({ ...prev, analysis: e.target.value }))}
                          disabled={!playerForm.analysis_enabled}
                          className={`admin-textarea resize-none ${playerForm.analysis_enabled ? '' : 'opacity-50 cursor-not-allowed'}`}
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <Field label="Güven Skoru">
                          <ConfidenceInput
                            value={playerForm.confidence}
                            onChange={(v) => setPlayerForm(prev => ({ ...prev, confidence: v }))}
                          />
                        </Field>
                        <Field label="Gerekli Ticket" required>
                          <Input
                            type="number"
                            min="0"
                            value={playerForm.required_tickets}
                            onChange={e => setPlayerForm(prev => ({ ...prev, required_tickets: e.target.value }))}
                            className="admin-input"
                            required
                          />
                        </Field>
                        <Field label="Sonuç Durumu">
                          <select
                            value={playerForm.result_status}
                            onChange={e => setPlayerForm(prev => ({ ...prev, result_status: e.target.value }))}
                            className="admin-select"
                          >
                            {RESULT_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                          </select>
                        </Field>
                      </div>
                      <ToggleRow
                        title="İçerik Kilitli"
                        description="Açmak için ticket gereksin."
                        enabled={playerForm.is_content_locked}
                        onToggle={() => setPlayerForm(prev => ({ ...prev, is_content_locked: !prev.is_content_locked }))}
                      />
                      </FormSection>

                      <div className="flex items-center justify-end gap-2">
                        <button type="button" onClick={closeCreateModal} className="admin-secondary-button text-xs">Vazgeç</button>
                        <button type="submit" disabled={submitting} className="admin-primary-button bg-purple-600 hover:bg-purple-500 text-xs">
                          {submitting ? 'Kaydediliyor...' : 'Oyuncu Bahsini Kaydet'}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* ── Step 2b: Kombine sistem seçimi ── */}
                  {modalMode === 'kombine' && !subType && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-4">
                      <button
                        type="button"
                        onClick={() => setSubType('gunun_kombinesi')}
                        className="flex flex-col items-center justify-center gap-3 p-8 rounded-xl border-2 border-slate-700 bg-slate-800/50 hover:border-blue-500/60 hover:bg-blue-500/10 transition-all group"
                      >
                        <span className="text-3xl">🗂️</span>
                        <span className="text-sm font-semibold text-white">Günün Kombinesi</span>
                        <span className="text-xs text-slate-400 text-center">gunun_kombinesi tablosu</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSubType('whatsapp_rolls')}
                        className="flex flex-col items-center justify-center gap-3 p-8 rounded-xl border-2 border-slate-700 bg-slate-800/50 hover:border-green-500/60 hover:bg-green-500/10 transition-all group"
                      >
                        <span className="text-3xl">📲</span>
                        <span className="text-sm font-semibold text-white">Atilla Özel Roll</span>
                        <span className="text-xs text-slate-400 text-center">whatsapp_special_rolls tablosu</span>
                      </button>
                    </div>
                  )}

                  {/* ── Step 3b: Kombine form ── */}
                  {modalMode === 'kombine' && subType && (
                    <form onSubmit={handleKombineSubmit} className="space-y-5">
                      <FormSection
                        title="Kombine özeti"
                        description="Önce ortak parametreleri belirle, sonra alt maçları daha kompakt kartlar halinde doldur."
                        accent={subType === 'whatsapp_rolls' ? 'green' : 'blue'}
                      >
                        <div className="grid gap-3 sm:grid-cols-4">
                          <CompactStat label="Tür" value={subType === 'whatsapp_rolls' ? 'Atilla Özel Roll' : 'Günün Kombinesi'} accent={subType === 'whatsapp_rolls' ? 'green' : 'blue'} />
                          <CompactStat label="Alt Maç" value={String(kombineMatches.length)} accent="purple" />
                          <CompactStat label="Ticket" value={String(kombineShared.required_tickets || 0)} accent="orange" />
                          <CompactStat label="Yurt Dışı" value={String(kombineShared.total_odd_abroad || '-')} accent="green" />
                        </div>
                      </FormSection>
                      {/* Shared fields */}
                      <FormSection
                        title="Ortak kombine ayarları"
                        description="Tarih, saat, toplam oran ve görünürlük bilgilerini burada belirle."
                        accent={subType === 'whatsapp_rolls' ? 'green' : 'blue'}
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <Field label="Kombine Tarihi" required>
                            <AdminDatePicker value={kombineShared.match_date} onChange={nextValue => setKombineShared(p => ({ ...p, match_date: nextValue }))} required />
                          </Field>
                          <Field label="Başlangıç Saati" required>
                            <Input
                              value={kombineShared.match_time}
                              onChange={e => setKombineShared(p => ({ ...p, match_time: formatTimeInput(e.target.value) }))}
                              placeholder="00:00"
                              maxLength={5}
                              className="admin-input"
                              required
                            />
                          </Field>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <Field label="İddaa Oranı">
                            <Input
                              type="number"
                              step="0.01"
                              min="1"
                              inputMode="decimal"
                              value={subType === 'whatsapp_rolls' ? '1.01' : kombineShared.total_odd_iddaa}
                              onChange={e => {
                                if (subType === 'whatsapp_rolls') return;
                                setKombineShared(p => ({ ...p, total_odd_iddaa: e.target.value }));
                              }}
                              placeholder="örn: 5.40"
                              disabled={subType === 'whatsapp_rolls'}
                              className={`admin-input ${subType === 'whatsapp_rolls' ? 'opacity-40 cursor-not-allowed' : ''}`}
                            />
                          </Field>
                          <Field label="Yurtdışı Oranı (şimdilik kullanılmıyor — boş bırakılabilir)">
                            <Input
                              type="number"
                              step="0.01"
                              min="1"
                              inputMode="decimal"
                              value={kombineShared.total_odd_abroad}
                              onChange={e => setKombineShared(p => ({ ...p, total_odd_abroad: e.target.value }))}
                              placeholder="örn: 6.20"
                              className="admin-input"
                            />
                          </Field>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <Field label="Kategori" required>
                            <select
                              value={kombineShared.category}
                              onChange={e => {
                                const cat = e.target.value;
                                setKombineShared(p => ({ ...p, category: cat, required_tickets: cat === 'Ücretsiz' ? 0 : (p.required_tickets === 0 ? 2 : p.required_tickets) }));
                              }}
                              required
                              className="admin-select"
                            >
                              <option value="">Kategori seçin...</option>
                              {DAILY_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                            </select>
                          </Field>
                          <Field label="Gerekli Ticket" required>
                            <Input
                              type="number"
                              min="0"
                              value={kombineShared.required_tickets}
                              onChange={e => setKombineShared(p => ({ ...p, required_tickets: e.target.value }))}
                              disabled={kombineShared.category === 'Ücretsiz'}
                              className={`admin-input ${kombineShared.category === 'Ücretsiz' ? 'opacity-40 cursor-not-allowed' : ''}`}
                              required
                            />
                          </Field>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <Field label="Analist" required>
                            <select
                              value={kombineShared.analyst_name === 'Atilla Arda Bora' ? 'Atilla Arda Bora' : (kombineShared.analyst_name ? 'Diğer' : '')}
                              onChange={e => setKombineShared(p => ({ ...p, analyst_name: e.target.value === 'Atilla Arda Bora' ? 'Atilla Arda Bora' : '' }))}
                              required
                              className="admin-select"
                            >
                              <option value="">Seçin...</option>
                              {ANALYST_PRESETS.map(a => <option key={a} value={a}>{a}</option>)}
                            </select>
                          </Field>
                          <Field label="Güven Skoru">
                            <ConfidenceInput
                              value={kombineShared.confidence}
                              onChange={(v) => setKombineShared(p => ({ ...p, confidence: v }))}
                            />
                          </Field>
                        </div>
                      </FormSection>

                      {/* Per-match cards */}
                      <div className="space-y-4">
                        {kombineMatches.map((m, idx) => (
                          <div key={idx} className="rounded-2xl border border-slate-700 bg-slate-950/45 overflow-hidden">
                            <div className="flex items-center justify-between px-4 py-3 bg-slate-900/80 border-b border-slate-700">
                              <span className="text-xs font-bold text-blue-300 uppercase tracking-widest">{idx + 1}. Maç</span>
                              {idx > 0 && (
                                <button type="button" onClick={() => setKombineMatches(p => p.filter((_, i) => i !== idx))} className="p-1 rounded text-slate-500 hover:text-red-400 hover:bg-red-400/10 transition-colors">
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                            <div className="p-4 space-y-4">
                              <MackolikPickerButton
                                onClick={() => openPickerFor({ kombineIdx: idx }, kombineShared.match_date || '')}
                                filledTeams={Boolean(m.home_team && m.away_team)}
                                compact
                              />
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <Field label="Ev Sahibi" required>
                                  <Input placeholder="örn: Galatasaray" value={m.home_team} onChange={e => handleKombineTeamInput(idx, 'home_team', e.target.value)} className="admin-input" required />
                                  {(teamSuggestions[`kombine_${idx}_home_team`] || []).length > 0 && (
                                    <div className="mt-2 max-h-44 overflow-y-auto rounded-lg border border-slate-700 bg-slate-900/95">
                                      {(teamSuggestions[`kombine_${idx}_home_team`] || []).map((item) => (
                                        <button key={`${item.UniqueKey}-k-home-${idx}`} type="button" className="block w-full px-3 py-2 text-left text-xs text-slate-200 hover:bg-slate-800" onClick={() => selectTeamForKombine(idx, 'home_team', item.TeamName, item.UniqueKey)}>{item.TeamName}</button>
                                      ))}
                                    </div>
                                  )}
                                  <TeamKeyStatus teamName={m.home_team} uniqueKey={m.home_team_unique_key} />
                                </Field>
                                <Field label="Deplasman" required>
                                  <Input placeholder="örn: Fenerbahçe" value={m.away_team} onChange={e => handleKombineTeamInput(idx, 'away_team', e.target.value)} className="admin-input" required />
                                  {(teamSuggestions[`kombine_${idx}_away_team`] || []).length > 0 && (
                                    <div className="mt-2 max-h-44 overflow-y-auto rounded-lg border border-slate-700 bg-slate-900/95">
                                      {(teamSuggestions[`kombine_${idx}_away_team`] || []).map((item) => (
                                        <button key={`${item.UniqueKey}-k-away-${idx}`} type="button" className="block w-full px-3 py-2 text-left text-xs text-slate-200 hover:bg-slate-800" onClick={() => selectTeamForKombine(idx, 'away_team', item.TeamName, item.UniqueKey)}>{item.TeamName}</button>
                                      ))}
                                    </div>
                                  )}
                                  <TeamKeyStatus teamName={m.away_team} uniqueKey={m.away_team_unique_key} />
                                </Field>
                              </div>
                              <Field label="Tahmin" required>
                                <Input value={m.prediction} onChange={e => setKombineMatches(p => p.map((x, i) => i === idx ? { ...x, prediction: e.target.value } : x))} className="admin-input" required />
                              </Field>
                              {idx > 0 && (
                                <Field label="Maç Saati" required>
                                  <Input
                                    value={m.match_time || ''}
                                    onChange={e => setKombineMatches(p => p.map((x, i) => i === idx ? { ...x, match_time: formatTimeInput(e.target.value) } : x))}
                                    placeholder="00:00"
                                    maxLength={5}
                                    className="admin-input"
                                    required
                                  />
                                </Field>
                              )}
                            </div>
                          </div>
                        ))}

                        {/* Add match button */}
                        <button
                          type="button"
                          onClick={() => setKombineMatches(p => [...p, defaultKombineMatch()])}
                          className="w-full flex items-center justify-center gap-2 py-4 rounded-lg border-2 border-dashed border-slate-600 hover:border-blue-500/60 hover:bg-blue-500/5 transition-all text-slate-400 hover:text-blue-300 group"
                        >
                          <span className="text-2xl font-bold leading-none group-hover:scale-110 transition-transform">+</span>
                          <span className="text-sm font-semibold">{kombineMatches.length + 1}. Maç Ekle</span>
                        </button>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-2">
                        <button type="button" onClick={closeCreateModal} className="admin-secondary-button text-xs">Vazgeç</button>
                        <button type="submit" disabled={submitting} className="admin-primary-button text-xs">
                          {submitting ? 'Kaydediliyor...' : `${kombineMatches.length} Maç Kaydet`}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <MatchPickerWizard
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        onSelect={handlePickedMatch}
        defaultDate={pickerDefaultDate}
      />
    </main>
  );
}

// MackolikPickerButton imported from './mac-girisi/components/FormPrimitives'.
