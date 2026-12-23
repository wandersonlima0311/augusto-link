import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  MessageCircle,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { getLeadContacts } from '../lib/leadForm';
import { buildWhatsappUrl, exportLeadsToCsv } from '../lib/validation';
import {
  buildPresetRange,
  getPreviousRange,
  SmartDateFilter,
} from './SmartDateFilter';
import type { DateRangeValue } from './SmartDateFilter';
import type { AnalyticsEventItem, LeadItem, LeadStatus } from '../types';

interface AdminAnalyticsTabProps {
  events: AnalyticsEventItem[];
  eventsLoading: boolean;
  leads: LeadItem[];
  leadsLoading: boolean;
  onRefresh: () => void;
  onLeadsChange: (leads: LeadItem[]) => void;
  isDemoMode: boolean;
}

const STATUS_LABELS: Record<LeadStatus, string> = {
  new: 'Novo',
  contacted: 'Em contato',
  qualified: 'Qualificado',
  archived: 'Arquivado',
};

const STATUS_TEXT_COLORS: Record<LeadStatus, string> = {
  new: 'text-blue-400',
  contacted: 'text-amber-400',
  qualified: 'text-emerald-400',
  archived: 'text-slate-400',
};

function normalizeSource(raw: string): string {
  const s = (raw || 'direto').trim().toLowerCase();
  if (s === 'ig' || s === 'instagram') return 'Instagram';
  if (s === 'in' || s === 'li' || s === 'linkedin') return 'LinkedIn';
  if (s === 'yt' || s === 'youtube') return 'YouTube';
  if (s === 'wa' || s === 'whatsapp') return 'WhatsApp';
  if (s === 'fb' || s === 'facebook') return 'Facebook';
  if (s === 'direto' || s === '') return 'Acesso direto';
  return raw;
}

function inRange(sec: number | undefined, startSec: number, endSec: number): boolean {
  if (!startSec || !endSec) return true;
  const value = sec ?? Math.floor(Date.now() / 1000);
  return value >= startSec && value <= endSec;
}

function computeStats(events: AnalyticsEventItem[], leads: LeadItem[]) {
  const views = events.filter((e) => e.type === 'page_view').length;
  const ctaClicks = events.filter((e) => e.type === 'cta_click').length;
  const whatsappClicks = events.filter((e) => e.type === 'whatsapp_click').length;
  const linkClicks = events.filter((e) => e.type === 'link_click').length;
  const socialClicks = events.filter((e) => e.type === 'social_click').length;
  const totalClicks = ctaClicks + whatsappClicks + linkClicks + socialClicks;
  const leadCount = leads.length;
  const clickRate = views > 0 ? Math.min(100, Math.round((totalClicks / views) * 100)) : 0;
  const conversionBase = views > 0 ? views : totalClicks;
  const conversionRate =
    conversionBase > 0 ? Math.min(100, Math.round((leadCount / conversionBase) * 100)) : 0;

  return {
    views,
    ctaClicks,
    whatsappClicks,
    linkClicks,
    socialClicks,
    totalClicks,
    leadCount,
    clickRate,
    conversionRate,
  };
}

function formatDelta(current: number, previous: number, suffix = ''): { text: string; tone: string } {
  const diff = current - previous;
  if (diff === 0) return { text: 'igual ao período anterior', tone: 'text-slate-500' };
  if (suffix === 'pp') {
    const sign = diff > 0 ? '+' : '';
    return {
      text: `${sign}${diff} p.p. vs anterior`,
      tone: diff > 0 ? 'text-emerald-400' : 'text-rose-400',
    };
  }
  if (previous === 0 && current > 0) {
    return { text: `+${current} novo vs anterior`, tone: 'text-emerald-400' };
  }
  const pct = Math.round((diff / previous) * 100);
  const sign = pct > 0 ? '+' : '';
  return {
    text: `${sign}${pct}% vs anterior`,
    tone: pct > 0 ? 'text-emerald-400' : 'text-rose-400',
  };
}

export function AdminAnalyticsTab({
  events,
  eventsLoading,
  leads,
  leadsLoading,
  onRefresh,
  onLeadsChange,
  isDemoMode,
}: AdminAnalyticsTabProps) {
  const [dateRange, setDateRange] = useState<DateRangeValue>(() => buildPresetRange('30d'));
  const [compareEnabled, setCompareEnabled] = useState(true);
  const [showLeads, setShowLeads] = useState(true);
  const [leadFilter, setLeadFilter] = useState<'all' | LeadStatus>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const previousRange = useMemo(
    () => (compareEnabled ? getPreviousRange(dateRange) : null),
    [dateRange, compareEnabled]
  );

  const filteredEvents = useMemo(
    () => events.filter((e) => inRange(e.createdAt?.seconds, dateRange.startSec, dateRange.endSec)),
    [events, dateRange]
  );

  const filteredLeadsByPeriod = useMemo(
    () => leads.filter((l) => inRange(l.createdAt?.seconds, dateRange.startSec, dateRange.endSec)),
    [leads, dateRange]
  );

  const prevEvents = useMemo(
    () =>
      previousRange
        ? events.filter((e) => inRange(e.createdAt?.seconds, previousRange.startSec, previousRange.endSec))
        : [],
    [events, previousRange]
  );

  const prevLeads = useMemo(
    () =>
      previousRange
        ? leads.filter((l) => inRange(l.createdAt?.seconds, previousRange.startSec, previousRange.endSec))
        : [],
    [leads, previousRange]
  );

  const stats = useMemo(
    () => computeStats(filteredEvents, filteredLeadsByPeriod),
    [filteredEvents, filteredLeadsByPeriod]
  );

  const prevStats = useMemo(
    () => (previousRange ? computeStats(prevEvents, prevLeads) : null),
    [previousRange, prevEvents, prevLeads]
  );

  const topSources = useMemo(() => {
    const map = new Map<string, { label: string; views: number; actions: number; leads: number }>();
    const ensure = (raw: string) => {
      const label = normalizeSource(raw);
      if (!map.has(label)) map.set(label, { label, views: 0, actions: 0, leads: 0 });
      return map.get(label)!;
    };

    filteredEvents.forEach((e) => {
      const bucket = ensure(e.utmSource);
      if (e.type === 'page_view') bucket.views += 1;
      else bucket.actions += 1;
    });

    filteredLeadsByPeriod.forEach((l) => {
      const bucket = ensure(l.utmSource);
      bucket.leads += 1;
    });

    return Array.from(map.values())
      .sort((a, b) => b.views + b.actions + b.leads - (a.views + a.actions + a.leads))
      .slice(0, 5);
  }, [filteredEvents, filteredLeadsByPeriod]);

  const topItems = useMemo(() => {
    const map = new Map<string, { label: string; kind: string; count: number }>();
    filteredEvents
      .filter((e) => e.type !== 'page_view')
      .forEach((e) => {
        const key = `${e.type}:${e.label}`;
        const kind =
          e.type === 'whatsapp_click'
            ? 'WhatsApp'
            : e.type === 'cta_click'
            ? 'CTA principal'
            : e.type === 'social_click'
            ? 'Rede social'
            : 'Link';
        if (!map.has(key)) map.set(key, { label: e.label || kind, kind, count: 0 });
        map.get(key)!.count += 1;
      });
    return Array.from(map.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [filteredEvents]);

  const maxSourceTotal = Math.max(1, ...topSources.map((s) => s.views + s.actions + s.leads));
  const maxItemCount = Math.max(1, ...topItems.map((i) => i.count));
  const maxFunnel = Math.max(1, stats.views, stats.totalClicks, stats.leadCount);

  const visibleLeads =
    leadFilter === 'all'
      ? filteredLeadsByPeriod
      : filteredLeadsByPeriod.filter((l) => l.status === leadFilter);

  const handleStatusChange = async (lead: LeadItem, status: LeadStatus) => {
    setErrorMsg('');
    if (isDemoMode) {
      onLeadsChange(leads.map((l) => (l.id === lead.id ? { ...l, status } : l)));
      return;
    }

    setBusyId(lead.id);
    try {
      await updateDoc(doc(db, 'leads', lead.id), {
        status,
        updatedAt: serverTimestamp(),
      });
      onLeadsChange(leads.map((l) => (l.id === lead.id ? { ...l, status } : l)));
    } catch (err) {
      setErrorMsg('Não foi possível atualizar o status deste contato.');
      try {
        handleFirestoreError(err, OperationType.UPDATE, `leads/${lead.id}`);
      } catch {
        // Logged
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteLead = async (lead: LeadItem) => {
    setErrorMsg('');
    if (isDemoMode) {
      onLeadsChange(leads.filter((l) => l.id !== lead.id));
      return;
    }

    setBusyId(lead.id);
    try {
      await deleteDoc(doc(db, 'leads', lead.id));
      onLeadsChange(leads.filter((l) => l.id !== lead.id));
    } catch (err) {
      setErrorMsg('Não foi possível excluir este contato.');
      try {
        handleFirestoreError(err, OperationType.DELETE, `leads/${lead.id}`);
      } catch {
        // Logged
      }
    } finally {
      setBusyId(null);
    }
  };

  const formatDate = (ts?: { seconds: number } | null) => {
    if (!ts?.seconds) return 'Agora';
    return new Date(ts.seconds * 1000).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const looksLikePhone = (contact: string) => contact.replace(/\D/g, '').length >= 10;
  const loading = eventsLoading || leadsLoading;

  const viewsDelta = prevStats ? formatDelta(stats.views, prevStats.views) : null;
  const clicksDelta = prevStats ? formatDelta(stats.totalClicks, prevStats.totalClicks) : null;
  const ctrDelta = prevStats ? formatDelta(stats.clickRate, prevStats.clickRate, 'pp') : null;
  const leadsDelta = prevStats ? formatDelta(stats.leadCount, prevStats.leadCount) : null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">Analytics</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Desempenho real da bio, cliques e contatos
          </p>
        </div>

        {!isDemoMode && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            aria-label="Atualizar analytics"
            title="Atualizar dados"
            className="min-h-[34px] px-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-200 border border-white/10 rounded-lg hover:bg-white/5 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        )}
      </div>

      {/* Smart Date Range Filter */}
      <SmartDateFilter
        value={dateRange}
        onChange={setDateRange}
        compareEnabled={compareEnabled}
        onCompareChange={setCompareEnabled}
      />

      {/* KPI Grid */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="p-3.5 rounded-xl border border-white/10 bg-white/[0.025]">
          <p className="text-[11px] text-slate-400">Visitas na bio</p>
          <p
            className="text-2xl font-semibold text-slate-100 mt-1 tabular-nums"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {stats.views}
          </p>
          {viewsDelta && (
            <p className={`text-[11px] mt-0.5 tabular-nums ${viewsDelta.tone}`}>{viewsDelta.text}</p>
          )}
        </div>

        <div className="p-3.5 rounded-xl border border-white/10 bg-white/[0.025]">
          <p className="text-[11px] text-slate-400">Cliques totais</p>
          <p
            className="text-2xl font-semibold text-slate-100 mt-1 tabular-nums"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {stats.totalClicks}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            {stats.whatsappClicks} no WhatsApp
            {clicksDelta ? ` · ${clicksDelta.text}` : ''}
          </p>
        </div>

        <div className="p-3.5 rounded-xl border border-white/10 bg-white/[0.025]">
          <p className="text-[11px] text-slate-400">Taxa de clique</p>
          <p
            className="text-2xl font-semibold text-slate-100 mt-1 tabular-nums"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {stats.clickRate}%
          </p>
          {ctrDelta && (
            <p className={`text-[11px] mt-0.5 tabular-nums ${ctrDelta.tone}`}>{ctrDelta.text}</p>
          )}
        </div>

        <div className="p-3.5 rounded-xl border border-white/10 bg-white/[0.025]">
          <p className="text-[11px] text-slate-400">Contatos</p>
          <p
            className="text-2xl font-semibold text-slate-100 mt-1 tabular-nums"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {stats.leadCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            {stats.conversionRate}% conversão
            {leadsDelta ? ` · ${leadsDelta.text}` : ''}
          </p>
        </div>
      </div>

      {/* Funnel Section */}
      <div className="p-4 rounded-xl border border-white/10 bg-white/[0.02] space-y-3">
        <h4 className="text-xs font-semibold text-slate-200">Funil da jornada</h4>
        <div className="space-y-2.5">
          {[
            { label: 'Visitas', value: stats.views, color: '#64748B' },
            { label: 'Cliques em links e CTAs', value: stats.totalClicks, color: '#2563EB' },
            { label: 'Contatos enviados', value: stats.leadCount, color: '#10B981' },
          ].map((step) => {
            const pct = Math.max(step.value > 0 ? 6 : 0, Math.round((step.value / maxFunnel) * 100));
            return (
              <div key={step.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300">{step.label}</span>
                  <span className="text-slate-200 font-medium tabular-nums">{step.value}</span>
                </div>
                <div className="h-2 w-full rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${pct}%`, backgroundColor: step.color }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Top Clicked Links & Buttons */}
      <div className="p-4 rounded-xl border border-white/10 bg-white/[0.02] space-y-3">
        <h4 className="text-xs font-semibold text-slate-200">Links e botões mais clicados</h4>
        {topItems.length === 0 ? (
          <p className="text-xs text-slate-400">
            Nenhum clique registrado neste período.
          </p>
        ) : (
          <div className="space-y-2.5">
            {topItems.map((item) => {
              const pct = Math.max(8, Math.round((item.count / maxItemCount) * 100));
              return (
                <div key={`${item.kind}-${item.label}`} className="space-y-1">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <span className="text-slate-200 truncate block">{item.label}</span>
                      <span className="text-[11px] text-slate-500">{item.kind}</span>
                    </div>
                    <span className="text-slate-200 font-medium tabular-nums shrink-0">
                      {item.count}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-blue-500 transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Origins / UTM */}
      <div className="p-4 rounded-xl border border-white/10 bg-white/[0.02] space-y-3">
        <h4 className="text-xs font-semibold text-slate-200">Origem do tráfego (UTM)</h4>
        {topSources.length === 0 ? (
          <p className="text-xs text-slate-400">
            Nenhuma visita registrada neste período.
          </p>
        ) : (
          <div className="space-y-2.5">
            {topSources.map((src) => {
              const total = src.views + src.actions + src.leads;
              const pct = Math.max(8, Math.round((total / maxSourceTotal) * 100));
              return (
                <div key={src.label} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-200">{src.label}</span>
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      {src.views} visitas · {src.actions} cliques · {src.leads} leads
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-slate-300/70 transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Organized Lead Records Sub-Section */}
      <div className="pt-3 border-t border-white/10 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowLeads((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200 hover:text-white cursor-pointer"
          >
            {showLeads ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>Contatos recentes ({filteredLeadsByPeriod.length})</span>
          </button>

          <button
            type="button"
            onClick={() => exportLeadsToCsv(visibleLeads)}
            disabled={visibleLeads.length === 0}
            className="min-h-[32px] px-2.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-300 border border-white/10 rounded-lg hover:bg-white/5 transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
          >
            <Download className="w-3 h-3" />
            <span>CSV</span>
          </button>
        </div>

        {showLeads && (
          <div className="space-y-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {(['all', 'new', 'contacted', 'qualified', 'archived'] as const).map((key) => {
                const active = leadFilter === key;
                const label = key === 'all' ? 'Todos' : STATUS_LABELS[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setLeadFilter(key)}
                    className={`min-h-[30px] px-2.5 text-[11px] font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active ? 'bg-blue-600 text-white' : 'bg-white/5 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {errorMsg && (
              <p className="text-xs text-rose-400" role="alert">
                {errorMsg}
              </p>
            )}

            {visibleLeads.length === 0 ? (
              <div className="border border-white/10 rounded-xl p-5 text-center bg-white/[0.02]">
                <p className="text-xs text-slate-400">
                  Nenhum contato registrado neste filtro.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {visibleLeads.map((lead) => {
                  const contacts = getLeadContacts(lead);
                  const digits = contacts.whatsapp.replace(/\D/g, '');
                  const waNumber = digits.startsWith('55') ? digits : `55${digits}`;
                  const waLink = looksLikePhone(contacts.whatsapp)
                    ? buildWhatsappUrl(
                        waNumber,
                        `Olá ${lead.name}, recebi seu contato pela bio do Grupo Vorp sobre ${lead.interest || 'diagnóstico comercial'}. Podemos conversar rápido sobre a ${lead.company}?`
                      )
                    : '';

                  return (
                    <div
                      key={lead.id}
                      className="border border-white/10 rounded-xl p-3.5 bg-white/[0.02] space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-slate-400 mb-0.5">
                            <span className={STATUS_TEXT_COLORS[lead.status]}>
                              {STATUS_LABELS[lead.status]}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{formatDate(lead.createdAt)}</span>
                          </div>
                          <h5 className="text-xs font-semibold text-slate-100 truncate">{lead.name}</h5>
                          <p className="text-[11px] text-slate-400 truncate">
                            {lead.company} · {lead.revenueRange}
                          </p>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <select
                            aria-label={`Status de ${lead.name}`}
                            value={lead.status}
                            disabled={busyId === lead.id}
                            onChange={(e) => handleStatusChange(lead, e.target.value as LeadStatus)}
                            className="min-h-[30px] px-2 text-[11px] bg-[#0A0D12] text-slate-200 border border-white/15 rounded-md cursor-pointer"
                          >
                            {(Object.keys(STATUS_LABELS) as LeadStatus[]).map((s) => (
                              <option key={s} value={s}>
                                {STATUS_LABELS[s]}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => handleDeleteLead(lead)}
                            disabled={busyId === lead.id}
                            aria-label={`Excluir ${lead.name}`}
                            className="min-h-[30px] min-w-[30px] flex items-center justify-center rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer disabled:opacity-40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="text-[11px] text-slate-400 space-y-0.5">
                        {contacts.whatsapp && <p>WhatsApp: {contacts.whatsapp}</p>}
                        {contacts.email && <p>E-mail: <a className="underline" href={`mailto:${contacts.email}`}>{contacts.email}</a></p>}
                        {contacts.legacy && <p>Contato anterior: {contacts.legacy}</p>}
                        {lead.challenge && <p className="leading-relaxed text-slate-300">{lead.challenge}</p>}
                      </div>

                      {waLink && (
                        <a
                          href={waLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-400 hover:text-emerald-300"
                        >
                          <MessageCircle className="w-3 h-3" />
                          <span>Responder no WhatsApp</span>
                        </a>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
