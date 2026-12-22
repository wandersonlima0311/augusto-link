import { useEffect, useRef, useState } from 'react';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';

export type DatePresetKey =
  | 'today'
  | 'yesterday'
  | '7d'
  | '14d'
  | '30d'
  | 'this_month'
  | 'last_month'
  | 'all'
  | 'custom';

export interface DateRangeValue {
  preset: DatePresetKey;
  /** Unix timestamp in seconds (inclusive start of local day), 0 means unbounded */
  startSec: number;
  /** Unix timestamp in seconds (inclusive end of local day), 0 means unbounded */
  endSec: number;
  label: string;
}

const PRESET_OPTIONS: { key: Exclude<DatePresetKey, 'custom'>; label: string }[] = [
  { key: 'today', label: 'Hoje' },
  { key: 'yesterday', label: 'Ontem' },
  { key: '7d', label: 'Últimos 7 dias' },
  { key: '14d', label: 'Últimos 14 dias' },
  { key: '30d', label: 'Últimos 30 dias' },
  { key: 'this_month', label: 'Este mês' },
  { key: 'last_month', label: 'Mês passado' },
  { key: 'all', label: 'Todo o período' },
];

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
}

function endOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);
}

function toInputDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseInputDate(str: string): Date | null {
  const [y, m, d] = str.split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

function formatShortDate(sec: number): string {
  return new Date(sec * 1000).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
  });
}

export function buildPresetRange(preset: Exclude<DatePresetKey, 'custom'>): DateRangeValue {
  const now = new Date();
  const todayStart = startOfDay(now);
  const todayEnd = endOfDay(now);

  switch (preset) {
    case 'today':
      return {
        preset,
        startSec: Math.floor(todayStart.getTime() / 1000),
        endSec: Math.floor(todayEnd.getTime() / 1000),
        label: 'Hoje',
      };
    case 'yesterday': {
      const y = new Date(todayStart);
      y.setDate(y.getDate() - 1);
      return {
        preset,
        startSec: Math.floor(startOfDay(y).getTime() / 1000),
        endSec: Math.floor(endOfDay(y).getTime() / 1000),
        label: 'Ontem',
      };
    }
    case '7d': {
      const start = new Date(todayStart);
      start.setDate(start.getDate() - 6);
      return {
        preset,
        startSec: Math.floor(start.getTime() / 1000),
        endSec: Math.floor(todayEnd.getTime() / 1000),
        label: 'Últimos 7 dias',
      };
    }
    case '14d': {
      const start = new Date(todayStart);
      start.setDate(start.getDate() - 13);
      return {
        preset,
        startSec: Math.floor(start.getTime() / 1000),
        endSec: Math.floor(todayEnd.getTime() / 1000),
        label: 'Últimos 14 dias',
      };
    }
    case '30d': {
      const start = new Date(todayStart);
      start.setDate(start.getDate() - 29);
      return {
        preset,
        startSec: Math.floor(start.getTime() / 1000),
        endSec: Math.floor(todayEnd.getTime() / 1000),
        label: 'Últimos 30 dias',
      };
    }
    case 'this_month': {
      const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      return {
        preset,
        startSec: Math.floor(start.getTime() / 1000),
        endSec: Math.floor(todayEnd.getTime() / 1000),
        label: 'Este mês',
      };
    }
    case 'last_month': {
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
      const end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      return {
        preset,
        startSec: Math.floor(start.getTime() / 1000),
        endSec: Math.floor(end.getTime() / 1000),
        label: 'Mês passado',
      };
    }
    case 'all':
    default:
      return {
        preset: 'all',
        startSec: 0,
        endSec: 0,
        label: 'Todo o período',
      };
  }
}

export function getPreviousRange(range: DateRangeValue): { startSec: number; endSec: number } | null {
  if (!range.startSec || !range.endSec) return null;
  const spanSec = range.endSec - range.startSec + 1;
  const prevEndSec = range.startSec - 1;
  const prevStartSec = prevEndSec - spanSec + 1;
  return { startSec: prevStartSec, endSec: prevEndSec };
}

export function describeRangeSpan(range: DateRangeValue): string {
  if (!range.startSec || !range.endSec) return 'Todos os registros disponíveis';
  const startLabel = formatShortDate(range.startSec);
  const endLabel = formatShortDate(range.endSec);
  return startLabel === endLabel ? startLabel : `${startLabel} – ${endLabel}`;
}

interface SmartDateFilterProps {
  value: DateRangeValue;
  onChange: (next: DateRangeValue) => void;
  compareEnabled: boolean;
  onCompareChange: (enabled: boolean) => void;
}

export function SmartDateFilter({
  value,
  onChange,
  compareEnabled,
  onCompareChange,
}: SmartDateFilterProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const todayStr = toInputDate(new Date());
  const [fromStr, setFromStr] = useState(() =>
    value.startSec ? toInputDate(new Date(value.startSec * 1000)) : todayStr
  );
  const [toStr, setToStr] = useState(() =>
    value.endSec ? toInputDate(new Date(value.endSec * 1000)) : todayStr
  );
  const [dateError, setDateError] = useState('');

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const handleOpenToggle = () => {
    if (!open) {
      const now = new Date();
      setFromStr(value.startSec ? toInputDate(new Date(value.startSec * 1000)) : toInputDate(now));
      setToStr(value.endSec ? toInputDate(new Date(value.endSec * 1000)) : toInputDate(now));
      setDateError('');
    }
    setOpen((v) => !v);
  };

  const handleSelectPreset = (preset: Exclude<DatePresetKey, 'custom'>) => {
    const next = buildPresetRange(preset);
    onChange(next);
    setDateError('');
    setOpen(false);
  };

  const handleApplyCustom = () => {
    const startDate = parseInputDate(fromStr);
    const endDate = parseInputDate(toStr);
    if (!startDate || !endDate) {
      setDateError('Selecione as duas datas.');
      return;
    }
    if (startDate > endDate) {
      setDateError('A data inicial deve ser anterior ou igual à final.');
      return;
    }
    const startSec = Math.floor(startOfDay(startDate).getTime() / 1000);
    const endSec = Math.floor(endOfDay(endDate).getTime() / 1000);
    const label = `${formatShortDate(startSec)} – ${formatShortDate(endSec)}`;
    onChange({ preset: 'custom', startSec, endSec, label });
    setDateError('');
    setOpen(false);
  };

  const shiftWindow = (direction: -1 | 1) => {
    if (!value.startSec || !value.endSec) return;
    const spanSec = value.endSec - value.startSec + 1;
    const nextStart = value.startSec + direction * spanSec;
    const nextEnd = value.endSec + direction * spanSec;
    const todayEndSec = Math.floor(endOfDay(new Date()).getTime() / 1000);
    if (direction === 1 && nextStart > todayEndSec) return;
    const clampedEnd = Math.min(nextEnd, todayEndSec);
    const label =
      formatShortDate(nextStart) === formatShortDate(clampedEnd)
        ? formatShortDate(nextStart)
        : `${formatShortDate(nextStart)} – ${formatShortDate(clampedEnd)}`;
    onChange({
      preset: 'custom',
      startSec: nextStart,
      endSec: clampedEnd,
      label,
    });
  };

  const canShift = Boolean(value.startSec && value.endSec);
  const todayEndSec = Math.floor(endOfDay(new Date()).getTime() / 1000);
  const canShiftForward = canShift && value.endSec < todayEndSec;
  const previousRange = getPreviousRange(value);

  return (
    <div ref={containerRef} className="relative space-y-2">
      <div className="flex items-center gap-1.5">
        {canShift && (
          <button
            type="button"
            onClick={() => shiftWindow(-1)}
            aria-label="Período anterior"
            title="Período anterior"
            className="min-h-[36px] min-w-[32px] flex items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07] hover:text-white transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        )}

        <button
          type="button"
          onClick={handleOpenToggle}
          aria-expanded={open}
          className="flex-1 min-h-[36px] px-3 py-1.5 inline-flex items-center justify-between gap-2 text-xs font-medium rounded-lg border border-white/12 bg-[#090D19] text-slate-100 hover:border-white/25 transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            <Calendar className="w-3.5 h-3.5 text-[#FF9C62] shrink-0" />
            <span className="truncate">{value.label}</span>
          </span>
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-150 ${
              open ? 'rotate-180' : ''
            }`}
          />
        </button>

        {canShift && (
          <button
            type="button"
            onClick={() => shiftWindow(1)}
            disabled={!canShiftForward}
            aria-label="Próximo período"
            title="Próximo período"
            className="min-h-[36px] min-w-[32px] flex items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07] hover:text-white transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Quiet contextual span & comparison caption */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-slate-500">
        <span className="tabular-nums">
          {describeRangeSpan(value)}
          {compareEnabled && previousRange && (
            <>
              {' · vs '}
              {formatShortDate(previousRange.startSec)} – {formatShortDate(previousRange.endSec)}
            </>
          )}
        </span>

        {previousRange && (
          <label className="inline-flex items-center gap-1.5 text-slate-400 cursor-pointer hover:text-slate-200 transition-colors">
            <input
              type="checkbox"
              checked={compareEnabled}
              onChange={(e) => onCompareChange(e.target.checked)}
              className="w-3.5 h-3.5 accent-[#FF772E] rounded cursor-pointer"
            />
            <span>Comparar</span>
          </label>
        )}
      </div>

      {/* Popover Panel */}
      {open && (
        <div
          role="dialog"
          aria-label="Escolher período"
          className="absolute left-0 right-0 z-30 mt-1 p-3.5 rounded-xl border border-white/15 bg-[#101620] shadow-2xl space-y-3.5"
        >
          <div>
            <p className="text-[11px] font-medium text-slate-400 mb-2">Atalhos rápidos</p>
            <div className="grid grid-cols-2 gap-1.5">
              {PRESET_OPTIONS.map((opt) => {
                const active = value.preset === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => handleSelectPreset(opt.key)}
                    className={`min-h-[34px] px-2.5 text-left text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#FF772E] text-[#110D20]'
                        : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.09] hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-white/10 space-y-2.5">
            <p className="text-[11px] font-medium text-slate-400">Intervalo personalizado</p>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="block text-[11px] text-slate-500 mb-1">De</span>
                <input
                  type="date"
                  max={todayStr}
                  value={fromStr}
                  onChange={(e) => {
                    setFromStr(e.target.value);
                    setDateError('');
                  }}
                  className="w-full min-h-[36px] px-2 text-xs bg-[#090D19] text-slate-100 border border-white/12 rounded-lg focus:outline-none focus:border-[#FF772E] tabular-nums scheme-dark"
                />
              </label>
              <label className="block">
                <span className="block text-[11px] text-slate-500 mb-1">Até</span>
                <input
                  type="date"
                  max={todayStr}
                  value={toStr}
                  onChange={(e) => {
                    setToStr(e.target.value);
                    setDateError('');
                  }}
                  className="w-full min-h-[36px] px-2 text-xs bg-[#090D19] text-slate-100 border border-white/12 rounded-lg focus:outline-none focus:border-[#FF772E] tabular-nums scheme-dark"
                />
              </label>
            </div>

            {dateError && (
              <p className="text-[11px] text-rose-400" role="alert">
                {dateError}
              </p>
            )}

            <button
              type="button"
              onClick={handleApplyCustom}
              className="w-full min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#FF772E] text-[#110D20] hover:bg-[#FF9C36] transition-colors cursor-pointer"
            >
              Aplicar intervalo
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
