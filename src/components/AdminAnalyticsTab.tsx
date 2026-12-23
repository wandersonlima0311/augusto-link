import { useEffect, useMemo, useRef, useState } from 'react';
import type { DragEvent } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Columns3,
  Mail,
  Search,
  X,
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
  mode: 'dashboard' | 'kanban';
  onOpenKanban: () => void;
  onOpenDashboard: () => void;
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
  const clickRate = views > 0 ? Math.round((totalClicks / views) * 100) : 0;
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
  mode,
  onOpenKanban,
  onOpenDashboard,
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
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [dragged, setDragged] = useState<string | null>(null);
  const [dropStage, setDropStage] = useState<LeadStatus | null>(null);
  const selectedLead = leads.find((lead) => lead.id === selectedId);
  const searchedLeads = useMemo(() => {
    const term = search.trim().toLowerCase();
    return term ? leads.filter((lead) => {
      const c = getLeadContacts(lead);
      return [lead.name, lead.company, c.email, c.whatsapp, c.legacy, lead.revenueRange, lead.challenge, lead.interest].some((v) => String(v || '').toLowerCase().includes(term));
    }) : leads;
  }, [leads, search]);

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
    if (busyId || lead.status === status) return;
    setErrorMsg('');
    if (isDemoMode) {
      onLeadsChange(leads.map((l) => (l.id === lead.id ? { ...l, status, updatedAt: { seconds: Math.floor(Date.now() / 1000), nanoseconds: 0 } } : l)));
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
    if (!ts?.seconds) return 'Não registrado';
    return new Date(ts.seconds * 1000).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const loading = eventsLoading || leadsLoading;
  const modal = selectedLead && <LeadDetails lead={selectedLead} busy={!!busyId} error={errorMsg} formatDate={formatDate}
    onClose={() => { setSelectedId(null); setErrorMsg(''); }}
    onStatus={(status) => void handleStatusChange(selectedLead, status)}
    onDelete={() => void handleDeleteLead(selectedLead)} />;

  if (mode === 'kanban') {
    return (
      <div className="space-y-6 min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <button type="button" onClick={onOpenDashboard} className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white mb-3"><ArrowLeft className="w-4 h-4" /> Analytics</button>
            <h1 className="text-3xl font-semibold tracking-tight text-white">Kanban de leads</h1>
            <p className="text-sm text-slate-400 mt-2">Acompanhe todos os contatos e arraste os cards para mudar a etapa. Clique para abrir os detalhes.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {!isDemoMode && <button type="button" onClick={onRefresh} disabled={loading || !!busyId} className={ACTION_CLASS}><RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Atualizar</button>}
            <button type="button" onClick={() => exportLeadsToCsv(searchedLeads)} disabled={!searchedLeads.length} className={ACTION_CLASS}><Download className="w-4 h-4" /> Exportar CSV</button>
          </div>
        </div>
        <div className="flex flex-wrap gap-3 items-center justify-between">
          <label className="flex items-center gap-2 w-full sm:max-w-md rounded-lg border border-white/10 bg-[#101521] px-3 py-2.5">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input aria-label="Buscar leads" placeholder="Buscar por nome, empresa, e-mail ou WhatsApp" value={search} onChange={(e) => setSearch(e.target.value)} className="min-w-0 w-full bg-transparent text-sm outline-none text-white placeholder:text-slate-500" />
          </label>
          <span className="text-sm text-slate-400">{searchedLeads.length} de {leads.length} contatos{leadsLoading ? ' · Atualizando...' : ''}</span>
        </div>
        {errorMsg && !selectedLead && <p role="alert" className="rounded-lg bg-rose-500/10 p-3 text-sm text-rose-300">{errorMsg}</p>}
        <div className="-mx-1 px-1 overflow-x-auto pb-4">
          <div className="grid grid-cols-4 gap-4 min-w-[1050px]">
            {(Object.keys(STATUS_LABELS) as LeadStatus[]).map((stage) => {
              const stageLeads = searchedLeads.filter((lead) => lead.status === stage);
              return <section key={stage} aria-label={STATUS_LABELS[stage]} 
                onDragOver={(e) => { if (dragged && !busyId) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setDropStage(stage); } }}
                onDragLeave={(e) => { if (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget)) setDropStage(null); }}
                onDrop={(e) => { e.preventDefault(); const lead = leads.find((l) => l.id === dragged); setDragged(null); setDropStage(null); if (lead) void handleStatusChange(lead, stage); }}
                className={`min-w-0 rounded-xl border bg-[#101521] p-3 min-h-[65vh] transition-colors ${dropStage === stage ? 'border-[#FF772E] bg-orange-500/5' : 'border-white/10'}`}>
                <div className="flex items-center justify-between gap-2 px-2 py-3 mb-2 border-b border-white/10">
                  <h2 className={`font-semibold text-sm flex items-center gap-2 ${STATUS_TEXT_COLORS[stage]}`}><span className="w-2 h-2 rounded-full bg-current" />{STATUS_LABELS[stage]}</h2>
                  <span className="rounded-md bg-white/5 px-2 py-1 text-xs text-slate-300 tabular-nums">{stageLeads.length}</span>
                </div>
                <div className="space-y-3">
                  {stageLeads.map((lead) => <LeadCard key={lead.id} lead={lead} formatDate={formatDate} onClick={() => { setErrorMsg(''); setSelectedId(lead.id); }} draggable={!busyId} onDragStart={(e) => { e.dataTransfer.setData('text/plain', lead.id); e.dataTransfer.effectAllowed = 'move'; setDragged(lead.id); }} onDragEnd={() => { setDragged(null); setDropStage(null); }} />)}
                  {!stageLeads.length && <div className="rounded-xl border border-dashed border-white/10 px-3 py-8 text-center text-sm text-slate-500">{leadsLoading ? 'Carregando...' : 'Nenhum lead nesta etapa'}</div>}
                </div>
              </section>;
            })}
          </div>
        </div>
        {modal}
      </div>
    );
  }

  const viewsDelta = prevStats ? formatDelta(stats.views, prevStats.views) : null;
  const clicksDelta = prevStats ? formatDelta(stats.totalClicks, prevStats.totalClicks) : null;
  const ctrDelta = prevStats ? formatDelta(stats.clickRate, prevStats.clickRate, 'pp') : null;
  const leadsDelta = prevStats ? formatDelta(stats.leadCount, prevStats.leadCount) : null;

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-white">Dashboard</h1>
          <p className="text-sm text-slate-400 mt-2">
            Desempenho da bio, cliques e conversão de leads
          </p>
        </div>

        <div className="flex gap-2 flex-wrap">
          <button type="button" onClick={onOpenKanban} className="min-h-[42px] rounded-lg bg-[#FF772E] text-[#110D20] px-4 text-sm font-semibold inline-flex gap-2 items-center hover:bg-[#FF9C36]"><Columns3 className="w-4 h-4" /> Abrir Kanban</button>
        {!isDemoMode && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading || !!busyId}
            aria-label="Atualizar analytics"
            title="Atualizar dados"
            className={ACTION_CLASS}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Atualizar
          </button>
        )}
        </div>
      </div>

      {/* Smart Date Range Filter */}
      <div className="rounded-xl p-4 bg-[#101521] border border-white/10">
      <SmartDateFilter
        value={dateRange}
        onChange={setDateRange}
        compareEnabled={compareEnabled}
        onCompareChange={setCompareEnabled}
      />
      <p className="text-xs text-slate-500 mt-3">Indicadores de tráfego calculados sobre os 250 eventos mais recentes.</p>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl border border-white/10 bg-[#101521]">
          <p className="text-xs text-slate-400">Visitas na bio</p>
          <p
            className="text-4xl font-semibold text-slate-100 mt-2 tabular-nums"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {stats.views}
          </p>
          {viewsDelta && (
            <p className={`text-[11px] mt-0.5 tabular-nums ${viewsDelta.tone}`}>{viewsDelta.text}</p>
          )}
        </div>

        <div className="p-5 rounded-xl border border-white/10 bg-[#101521]">
          <p className="text-xs text-slate-400">Cliques totais</p>
          <p
            className="text-4xl font-semibold text-slate-100 mt-2 tabular-nums"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {stats.totalClicks}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            {stats.whatsappClicks} no WhatsApp
            {clicksDelta ? ` · ${clicksDelta.text}` : ''}
          </p>
        </div>

        <div className="p-5 rounded-xl border border-white/10 bg-[#101521]">
          <p className="text-xs text-slate-400">Cliques por visita (%)</p>
          <p
            className="text-4xl font-semibold text-slate-100 mt-2 tabular-nums"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {stats.clickRate}%
          </p>
          {ctrDelta && (
            <p className={`text-[11px] mt-0.5 tabular-nums ${ctrDelta.tone}`}>{ctrDelta.text}</p>
          )}
        </div>

        <div className="p-5 rounded-xl border border-white/10 bg-[#101521]">
          <p className="text-xs text-slate-400">Contatos</p>
          <p
            className="text-4xl font-semibold text-slate-100 mt-2 tabular-nums"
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* Funnel Section */}
      <div className="p-5 rounded-xl border border-white/10 bg-[#101521] space-y-5">
        <h4 className="text-base font-semibold text-slate-100">Funil da jornada</h4>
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
      <div className="p-5 rounded-xl border border-white/10 bg-[#101521] space-y-5">
        <h4 className="text-base font-semibold text-slate-100">Links e botões mais clicados</h4>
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
      <div className="p-5 rounded-xl border border-white/10 bg-[#101521] space-y-5">
        <h4 className="text-base font-semibold text-slate-100">Origem do tráfego (UTM)</h4>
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
                    <span className="text-xs text-slate-400 tabular-nums">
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

      </div>
      {/* Organized Lead Records Sub-Section */}
      <div className="pt-3 border-t border-white/10 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowLeads((v) => !v)}
            className="inline-flex items-center gap-1.5 text-base font-semibold text-slate-200 hover:text-white cursor-pointer"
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
              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
                {visibleLeads.map((lead) => <LeadCard key={lead.id} lead={lead} formatDate={formatDate} onClick={() => { setErrorMsg(''); setSelectedId(lead.id); }} />)}
              </div>
            )}
          </div>
        )}
      </div>
      {modal}
    </div>
  );
}

const ACTION_CLASS = 'min-h-[42px] px-3.5 inline-flex items-center gap-2 text-sm font-medium text-slate-200 border border-white/10 bg-[#101521] rounded-lg hover:bg-white/5 transition-colors cursor-pointer disabled:opacity-40';

type FormatLeadDate = (ts?: { seconds: number } | null) => string;

function LeadCard({ lead, formatDate, onClick, draggable, onDragStart, onDragEnd }: {
  lead: LeadItem;
  formatDate: FormatLeadDate;
  onClick: () => void;
  draggable?: boolean;
  onDragStart?: (event: DragEvent<HTMLButtonElement>) => void;
  onDragEnd?: () => void;
}) {
  const contacts = getLeadContacts(lead);
  return (
    <button type="button" onClick={onClick} draggable={draggable} onDragStart={onDragStart} onDragEnd={onDragEnd}
      className="w-full text-left rounded-xl border border-white/10 bg-[#181E2C] p-4 space-y-3 hover:border-[#FF772E]/60 hover:bg-[#1D2433] focus-visible:outline-2 focus-visible:outline-[#FF772E] transition-colors cursor-pointer">
      <div className="flex justify-between items-start gap-3">
        <span className={`text-xs font-medium ${STATUS_TEXT_COLORS[lead.status]}`}>{STATUS_LABELS[lead.status]}</span>
        <ArrowUpRight className="w-4 h-4 shrink-0 text-slate-500" />
      </div>
      <div>
        <h3 className="font-semibold text-white break-words">{lead.name || 'Sem nome'}</h3>
        <p className="text-sm text-slate-400 mt-1 break-words">{lead.company || 'Empresa não informada'}</p>
      </div>
      <p className="text-sm text-slate-200 break-words">{lead.revenueRange || 'Faturamento não informado'}</p>
      {(contacts.email || contacts.whatsapp || contacts.legacy) && <div className="text-xs text-slate-400 truncate">{contacts.email || contacts.whatsapp || contacts.legacy}</div>}
      <div className="flex flex-wrap items-center justify-between gap-1 pt-3 border-t border-white/10 text-xs text-slate-500">
        <span>{normalizeSource(lead.utmSource)}</span><span>{formatDate(lead.createdAt)}</span>
      </div>
    </button>
  );
}

function LeadDetails({ lead, busy, error, formatDate, onClose, onStatus, onDelete }: {
  lead: LeadItem; busy: boolean; error: string; formatDate: FormatLeadDate;
  onClose: () => void; onStatus: (status: LeadStatus) => void; onDelete: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => { if (dialog?.open) dialog.close(); };
  }, []);
  const contacts = getLeadContacts(lead);
  const digits = contacts.whatsapp.replace(/\D/g, '');
  const waLink = digits.length >= 10 ? buildWhatsappUrl(digits.startsWith('55') ? digits : `55${digits}`, `Olá ${lead.name}, recebi seu contato pela bio do Grupo Vorp. Podemos conversar sobre a ${lead.company}?`) : '';
  const fields = [
    ['Nome', lead.name], ['Empresa', lead.company], ['WhatsApp', contacts.whatsapp],
    ['E-mail', contacts.email], ['Faturamento mensal', lead.revenueRange], ['Interesse', lead.interest],
    ['Origem do tráfego', normalizeSource(lead.utmSource)], ['UTM Source', lead.utmSource],
    ['UTM Medium', lead.utmMedium], ['UTM Content', lead.utmContent],
    ['Recebido em', formatDate(lead.createdAt)], ['Última atualização', formatDate(lead.updatedAt)],
    ...(contacts.legacy ? [['Contato anterior', contacts.legacy]] : []),
  ];
  return (
    <dialog ref={dialogRef} aria-labelledby="lead-details-title" onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="fixed inset-0 m-auto w-[calc(100%-32px)] max-w-2xl max-h-[90dvh] p-0 overflow-y-auto rounded-2xl border border-white/15 bg-[#101521] text-white shadow-2xl backdrop:bg-black/75 backdrop:backdrop-blur-sm">
      <div className="p-5 sm:p-7 space-y-6">
        <header className="flex justify-between items-start gap-4">
          <div className="min-w-0">
            <p className={`text-xs font-semibold mb-2 ${STATUS_TEXT_COLORS[lead.status]}`}>{STATUS_LABELS[lead.status]}</p>
            <h2 id="lead-details-title" className="text-2xl font-semibold break-words">{lead.name || 'Detalhes do lead'}</h2>
            <p className="text-sm text-slate-400 mt-1 break-words">{lead.company}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar detalhes do lead" className="shrink-0 p-2 rounded-lg bg-white/5 hover:bg-white/10"><X className="w-5 h-5" /></button>
        </header>
        <div className="flex flex-wrap gap-2">
          {waLink && <a href={waLink} target="_blank" rel="noopener noreferrer" className="min-h-[40px] inline-flex items-center gap-2 rounded-lg bg-emerald-500/15 text-emerald-300 px-4 text-sm font-medium hover:bg-emerald-500/25"><MessageCircle className="w-4 h-4" /> WhatsApp</a>}
          {contacts.email && <a href={`mailto:${contacts.email}`} className={ACTION_CLASS}><Mail className="w-4 h-4" /> Enviar e-mail</a>}
        </div>
        <div className="rounded-xl border border-white/10 bg-[#090D19] p-4">
          <label htmlFor="lead-stage" className="block text-sm font-medium text-slate-300 mb-2">Etapa do lead</label>
          <select id="lead-stage" value={lead.status} disabled={busy} onChange={(e) => onStatus(e.target.value as LeadStatus)} className="w-full bg-[#181E2C] border border-white/15 rounded-lg px-3 py-2.5 text-sm text-white">
            {(Object.keys(STATUS_LABELS) as LeadStatus[]).map((status) => <option key={status} value={status}>{STATUS_LABELS[status]}</option>)}
          </select>
          {busy && <p className="text-xs text-slate-400 mt-2">Salvando...</p>}
          {error && <p role="alert" className="text-sm text-rose-300 mt-2">{error}</p>}
        </div>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
          {fields.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-xs text-slate-400 mb-1">{label}</dt><dd className="text-sm text-slate-100 break-words whitespace-pre-wrap">{value || 'Não informado'}</dd></div>)}
          <div className="sm:col-span-2 rounded-xl border border-white/10 p-4"><dt className="text-xs text-slate-400 mb-2">Principal gargalo / respostas do formulário</dt><dd className="text-sm leading-relaxed whitespace-pre-wrap break-words">{lead.challenge || 'Não informado'}</dd></div>
        </dl>
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
          <button type="button" disabled={busy} onClick={onDelete} className="text-rose-400 hover:text-rose-300 inline-flex gap-2 items-center text-sm disabled:opacity-50"><Trash2 className="w-4 h-4" /> Excluir contato</button>
          <button type="button" onClick={onClose} className="rounded-lg bg-[#FF772E] hover:bg-[#FF9C36] px-5 py-2.5 text-sm font-semibold text-[#110D20]">Fechar</button>
        </footer>
      </div>
    </dialog>
  );
}
