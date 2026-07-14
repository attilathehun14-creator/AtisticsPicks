import { useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabaseClient.js';

// Subscribe to a content-free "this row changed" Broadcast ping for the
// match tables that back the homepage sections, and invoke `onChange` (with
// a small debounce) whenever a relevant change comes through. The caller
// owns the actual refetch; this hook only signals "data is stale, please
// refresh". That way the existing per-section fetch logic stays in place
// (including auth-gated daily picks) and we just shrink the maximum staleness
// window from "next 30s poll tick" to a few hundred ms.
//
// `tables` is an array of postgres table names that, when changed, should
// trigger a refetch. Pass the tables the section already reads from.
//
// This listens on Realtime Broadcast (not postgres_changes). The DB side
// (trg_broadcast_homepage_ping, see supabase/migrations/20260711123000_
// broadcast_homepage_section_ping.sql) sends `{table, id}` only — no row
// content — to the shared 'homepage-section-changes' topic on every
// insert/update/delete. postgres_changes was retired because it required a
// table-level SELECT grant to anon/authenticated to deliver anything, which
// is exactly what let the locked `prediction` column leak via direct
// PostgREST table access (see the 20260711120000 migration). Broadcast
// carries no column data at all, so there's nothing to leak, and it doesn't
// need that grant.
//
// We use one channel per hook instance, subscribed to the same topic.
// Supabase Realtime debounces are handled by the broadcast layer; we add a
// small local debounce so a burst of inserts (e.g. 8 daily_matches all
// flipping to MS within a second) only triggers one refetch.

const HOMEPAGE_SECTION_TOPIC = 'homepage-section-changes';

export function useHomepageSectionRealtime(tables, onChange) {
  const onChangeRef = useRef(onChange);
  useEffect(() => { onChangeRef.current = onChange; }, [onChange]);

  useEffect(() => {
    if (!Array.isArray(tables) || tables.length === 0) return undefined;

    let debounceHandle = null;
    const scheduleRefetch = () => {
      if (debounceHandle) return;
      debounceHandle = setTimeout(() => {
        debounceHandle = null;
        try { onChangeRef.current?.(); } catch { /* swallow */ }
      }, 300);
    };

    const channel = supabase.channel(HOMEPAGE_SECTION_TOPIC);
    channel.on('broadcast', { event: 'change' }, ({ payload }) => {
      if (payload?.table && tables.includes(payload.table)) {
        scheduleRefetch();
      }
    });
    channel.subscribe();

    return () => {
      if (debounceHandle) clearTimeout(debounceHandle);
      supabase.removeChannel(channel);
    };
  }, [JSON.stringify(tables)]);
}
