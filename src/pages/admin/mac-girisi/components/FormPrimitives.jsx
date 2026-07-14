import React from 'react';

// Small presentational primitives for the mac-girisi forms. Lifted out of
// AdminMacGirisiPage so per-form components (Daily, Player, Imza, Kombine,
// Roll) can render them without depending on the page module.

export function Field({ label, required, children }) {
  return (
    <div className="space-y-2">
      <label className="text-xs font-bold text-slate-400 uppercase tracking-[0.12em]">
        {label} {required && <span className="text-red-400">*</span>}
      </label>
      {children}
    </div>
  );
}

const FORM_SECTION_ACCENTS = {
  slate: 'border-slate-800 bg-[linear-gradient(180deg,rgba(15,23,42,0.98),rgba(15,23,42,0.78))]',
  orange: 'border-orange-500/20 bg-[linear-gradient(180deg,rgba(41,24,11,0.55),rgba(15,23,42,0.86))]',
  purple: 'border-purple-500/20 bg-[linear-gradient(180deg,rgba(39,20,57,0.52),rgba(15,23,42,0.86))]',
  blue: 'border-blue-500/20 bg-[linear-gradient(180deg,rgba(17,37,70,0.5),rgba(15,23,42,0.86))]',
  green: 'border-emerald-500/20 bg-[linear-gradient(180deg,rgba(11,45,34,0.5),rgba(15,23,42,0.86))]',
};

export function FormSection({ title, description, accent = 'slate', children }) {
  return (
    <section className={`rounded-2xl border p-4 sm:p-5 shadow-[0_20px_60px_rgba(2,6,23,0.22)] ${FORM_SECTION_ACCENTS[accent] || FORM_SECTION_ACCENTS.slate}`}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="space-y-1">
          <h4 className="text-sm font-semibold tracking-tight text-white">{title}</h4>
          {description ? <p className="text-xs leading-5 text-slate-400">{description}</p> : null}
        </div>
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

const COMPACT_STAT_ACCENTS = {
  slate: 'border-slate-800 bg-slate-950/55 text-slate-100',
  orange: 'border-orange-500/20 bg-orange-500/10 text-orange-100',
  purple: 'border-purple-500/20 bg-purple-500/10 text-purple-100',
  blue: 'border-blue-500/20 bg-blue-500/10 text-blue-100',
  green: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-100',
};

export function CompactStat({ label, value, accent = 'slate' }) {
  return (
    <div className={`rounded-xl border px-3 py-2 ${COMPACT_STAT_ACCENTS[accent] || COMPACT_STAT_ACCENTS.slate}`}>
      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">{label}</p>
      <p className="mt-1 text-sm font-semibold">{value}</p>
    </div>
  );
}

export function ToggleRow({ title, description, enabled, onToggle, enabledColor = 'bg-green-500', disabledColor = 'bg-slate-600' }) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/55 px-4 py-3">
      <div>
        <p className="text-sm font-semibold text-white">{title}</p>
        {description ? <p className="text-xs text-slate-500">{description}</p> : null}
      </div>
      <button
        type="button"
        onClick={onToggle}
        className={`relative h-6 w-11 rounded-full transition-colors ${enabled ? enabledColor : disabledColor}`}
      >
        <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${enabled ? 'translate-x-5' : ''}`} />
      </button>
    </div>
  );
}

const META_BADGE_TONES = {
  slate: 'border-slate-700 bg-slate-900/80 text-slate-300',
  blue: 'border-blue-500/25 bg-blue-500/10 text-blue-200',
  purple: 'border-purple-500/25 bg-purple-500/10 text-purple-200',
  emerald: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-200',
  amber: 'border-amber-500/25 bg-amber-500/10 text-amber-200',
  red: 'border-red-500/25 bg-red-500/10 text-red-200',
};

export function MetaBadge({ children, tone = 'slate' }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[10px] font-semibold tracking-[0.04em] ${META_BADGE_TONES[tone] || META_BADGE_TONES.slate}`}>
      {children}
    </span>
  );
}

export function TeamKeyStatus({ teamName, uniqueKey }) {
  const hasName = Boolean(String(teamName || '').trim());
  if (!hasName) return null;
  const hasKey = Boolean(String(uniqueKey || '').trim());
  return (
    <p className={`mt-1 text-[11px] ${hasKey ? 'text-emerald-400' : 'text-amber-400'}`}>
      {hasKey ? `✓ Mackolik takımı bağlı (${uniqueKey})` : '⚠ Listeden takım seçmediniz — canlı skor çalışmaz'}
    </p>
  );
}

export function MackolikPickerButton({ onClick, filledTeams, compact = false, hint }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group flex w-full items-center justify-between gap-3 rounded-xl border border-dashed transition-all
        ${filledTeams
          ? 'border-emerald-500/50 bg-emerald-500/5 hover:bg-emerald-500/10'
          : 'border-orange-500/50 bg-orange-500/5 hover:bg-orange-500/10 hover:border-orange-500/80'}
        ${compact ? 'px-3 py-2' : 'px-4 py-3'}`}
    >
      <div className="flex items-center gap-2 text-left">
        <span className={`flex h-7 w-7 items-center justify-center rounded-full text-base
          ${filledTeams ? 'bg-emerald-500/20 text-emerald-300' : 'bg-orange-500/20 text-orange-300'}`}>
          🎯
        </span>
        <div className="flex flex-col">
          <span className={`text-sm font-semibold ${filledTeams ? 'text-emerald-200' : 'text-orange-200'}`}>
            {filledTeams ? "Mackolik'ten yeniden seç" : "Mackolik'ten Maç Seç"}
          </span>
          <span className="text-[11px] text-slate-400">
            {hint || 'Tarih → Ülke → Maç (otomatik doldurur)'}
          </span>
        </div>
      </div>
      <span className={`text-xs font-medium opacity-70 group-hover:opacity-100 transition-opacity
        ${filledTeams ? 'text-emerald-300' : 'text-orange-300'}`}>
        Aç →
      </span>
    </button>
  );
}
