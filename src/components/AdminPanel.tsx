import { useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BarChart3,
  Check,
  Eye,
  EyeOff,
  Link2,
  ClipboardList,
  Columns3,
  LogOut,
  Maximize2,
  MessageCircle,
  Monitor,
  Palette,
  Plus,
  Save,
  Smartphone,
  Star,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { BioView, getWhatsappButtonStyle } from './BioView';
import { VorpLogo } from './VorpLogo';
import { LeadFormEditor } from './LeadFormEditor';
import { AdminAnalyticsTab } from './AdminAnalyticsTab';
import { HeroPositionEditor } from './HeroPositionEditor';
import { ImageUploadField } from './ImageUploadField';
import { SOCIAL_PLATFORM_LABELS } from './SocialIcons';
import { IMAGE_PRESETS, PAGE_ID, THEME_PRESETS } from '../data/defaults';
import { LINK_CATEGORIES, LIMITS } from '../types';
import type {
  AnalyticsEventItem,
  AnalyticsEventType,
  BioLinkItem,
  BioPageConfig,
  HeroPhotoMode,
  LeadItem,
  LinkCategory,
  PrimaryCtaMode,
  RadiusStyle,
  SocialPlatform,
  ThemePreset,
  WhatsappButtonPosition,
  WhatsappButtonStyle,
} from '../types';
import { getRadiusValues, isLightColor, sanitizeId } from '../lib/validation';

type AdminTab = 'profile' | 'theme' | 'links' | 'form' | 'analytics' | 'kanban';

interface AdminPanelProps {
  config: BioPageConfig;
  links: BioLinkItem[];
  leads: LeadItem[];
  leadsLoading: boolean;
  events: AnalyticsEventItem[];
  eventsLoading: boolean;
  onRefreshAnalytics: () => void;
  onLeadsChange: (leads: LeadItem[]) => void;
  onPublish: (nextConfig: BioPageConfig, nextLinks: BioLinkItem[], deletedLinkIds: string[]) => Promise<void>;
  onBackToPublic: () => void;
  onSignOut: () => void;
  userEmail: string | null;
  isAuthorizedAdmin: boolean;
  isDemoMode: boolean;
  onOpenLeadPreview: (interest?: string) => void;
  onTrackEvent?: (type: AnalyticsEventType, label: string, targetId?: string) => void;
}

const INPUT_CLASS =
  'w-full min-h-[40px] px-3 py-2 text-sm bg-[#090D19] text-slate-100 border border-white/12 rounded-lg focus:outline-none focus:border-[#FF772E] transition-colors';

const LABEL_CLASS = 'block text-xs font-medium text-slate-300 mb-1.5';

const WA_COLOR_SWATCHES = [
  { label: 'WhatsApp', color: '#25D366', text: '#052E16' },
  { label: 'Verde escuro', color: '#128C7E', text: '#FFFFFF' },
  { label: 'Azul Vorp', color: '#2563EB', text: '#FFFFFF' },
  { label: 'Branco', color: '#F8FAFC', text: '#0F172A' },
];

export function AdminPanel({
  config,
  links,
  leads,
  leadsLoading,
  events,
  eventsLoading,
  onRefreshAnalytics,
  onLeadsChange,
  onPublish,
  onBackToPublic,
  onSignOut,
  userEmail,
  isAuthorizedAdmin,
  isDemoMode,
  onOpenLeadPreview,
  onTrackEvent,
}: AdminPanelProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('profile');
  const [draftConfig, setDraftConfig] = useState<BioPageConfig>(config);
  const [draftLinks, setDraftLinks] = useState<BioLinkItem[]>(() =>
    [...links].sort((a, b) => a.order - b.order)
  );
  const [deletedLinkIds, setDeletedLinkIds] = useState<string[]>([]);
  const [previewDevice, setPreviewDevice] = useState<'mobile' | 'desktop'>('desktop');
  const [showMobilePreview, setShowMobilePreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [heroAdjustModalOpen, setHeroAdjustModalOpen] = useState(false);

  const handleAdjustHeroPosition = (patch: {
    heroPosX?: number;
    heroPosY?: number;
    heroZoom?: number;
  }) => {
    setDraftConfig((prev) => {
      const nextPosY = patch.heroPosY ?? prev.heroPosY ?? 0;
      return {
        ...prev,
        ...patch,
        heroPosition: nextPosY <= 25 ? 'top' : nextPosY >= 75 ? 'bottom' : 'center',
      };
    });
    setSavedNotice(false);
  };

  const updateConfig = <K extends keyof BioPageConfig>(key: K, value: BioPageConfig[K]) => {
    setDraftConfig((prev) => ({ ...prev, [key]: value }));
    setSavedNotice(false);
  };

  const applyPreset = (preset: ThemePreset) => {
    setDraftConfig((prev) => ({
      ...prev,
      themePreset: preset.id,
      bgColor: preset.bgColor,
      surfaceColor: preset.surfaceColor,
      textColor: preset.textColor,
      mutedColor: preset.mutedColor,
      accentColor: preset.accentColor,
      accentTextColor: preset.accentTextColor,
    }));
    setSavedNotice(false);
  };

  const handleSave = async () => {
    setSaveError('');
    setSavedNotice(false);
    setSaving(true);
    try {
      const normalizedLinks = draftLinks.map((l, idx) => ({ ...l, order: idx + 1 }));
      await onPublish(draftConfig, normalizedLinks, deletedLinkIds);
      setDraftLinks(normalizedLinks);
      setDeletedLinkIds([]);
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 3000);
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : 'Não foi possível salvar as alterações. Tente novamente.'
      );
    } finally {
      setSaving(false);
    }
  };

  const addLink = () => {
    const id = sanitizeId(`link-${Date.now()}`);
    const newLink: BioLinkItem = {
      id,
      pageId: PAGE_ID,
      title: 'Nova frente ou link',
      subtitle: 'Descreva em uma linha o que o cliente ganha ao clicar.',
      category: 'Escala',
      url: 'https://www.grupovorp.com',
      actionType: 'url',
      imageUrl: '',
      isFeatured: false,
      isActive: true,
      order: draftLinks.length + 1,
    };
    setDraftLinks((prev) => [...prev, newLink]);
    setSavedNotice(false);
  };

  const updateLink = <K extends keyof BioLinkItem>(id: string, key: K, value: BioLinkItem[K]) => {
    setDraftLinks((prev) => prev.map((l) => (l.id === id ? { ...l, [key]: value } : l)));
    setSavedNotice(false);
  };

  const moveLink = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= draftLinks.length) return;
    setDraftLinks((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next.map((item, idx) => ({ ...item, order: idx + 1 }));
    });
    setSavedNotice(false);
  };

  const removeLink = (id: string) => {
    setDraftLinks((prev) => prev.filter((l) => l.id !== id));
    setDeletedLinkIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setSavedNotice(false);
  };

  const addSocial = () => {
    if (draftConfig.socials.length >= LIMITS.maxSocials) return;
    updateConfig('socials', [
      ...draftConfig.socials,
      {
        id: `s-${Date.now()}`,
        platform: 'instagram',
        label: 'Instagram',
        url: 'https://instagram.com/',
      },
    ]);
  };

  const updateSocial = (id: string, patch: Partial<{ platform: SocialPlatform; label: string; url: string }>) => {
    updateConfig(
      'socials',
      draftConfig.socials.map((s) => (s.id === id ? { ...s, ...patch } : s))
    );
  };

  const removeSocial = (id: string) => {
    updateConfig(
      'socials',
      draftConfig.socials.filter((s) => s.id !== id)
    );
  };

  const addMetric = () => {
    if (draftConfig.metrics.length >= 3) return;
    updateConfig('metrics', [
      ...draftConfig.metrics,
      { id: `m-${Date.now()}`, value: '+100', label: 'clientes ativos' },
    ]);
  };

  const updateMetric = (id: string, patch: Partial<{ value: string; label: string }>) => {
    updateConfig(
      'metrics',
      draftConfig.metrics.map((m) => (m.id === id ? { ...m, ...patch } : m))
    );
  };

  const removeMetric = (id: string) => {
    updateConfig(
      'metrics',
      draftConfig.metrics.filter((m) => m.id !== id)
    );
  };

  const tabs: { id: AdminTab; label: string; icon: typeof User }[] = [
    { id: 'profile', label: 'Perfil', icon: User },
    { id: 'theme', label: 'Cores', icon: Palette },
    { id: 'links', label: 'CTAs & Links', icon: Link2 },
    { id: 'form', label: 'Formulário', icon: ClipboardList },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'kanban', label: 'Kanban', icon: Columns3 },
  ];

  const fullWorkspace = activeTab === 'analytics' || activeTab === 'kanban';
  const waPreviewRadius = getRadiusValues(draftConfig.radiusStyle).button;
  const waPreviewStyle = getWhatsappButtonStyle(draftConfig, isLightColor(draftConfig.bgColor));

  return (
    <div className="min-h-screen bg-[#090D19] text-[#FFF5EB] flex flex-col">
      {/* Top Studio Header */}
      <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 border-b border-white/10 bg-[#101521]/95 backdrop-blur-md flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackToPublic}
            className="min-h-[38px] px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white border border-white/10 rounded-lg hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Ver página</span>
          </button>
          <span className="hidden sm:block min-w-0">
            <VorpLogo logoUrl={draftConfig.logoUrl} brandName={draftConfig.brandName} textColor="#FFF5EB" accentColor="#FF772E" size="sm" />
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!fullWorkspace && <button
            type="button"
            onClick={() => setShowMobilePreview((v) => !v)}
            className="lg:hidden min-h-[38px] px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-200 border border-white/10 rounded-lg hover:bg-white/5 cursor-pointer whitespace-nowrap"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{showMobilePreview ? 'Editar' : 'Prévia'}</span>
          </button>}

          {userEmail && (
            <button
              type="button"
              onClick={onSignOut}
              title={`Sair (${userEmail})`}
              className="hidden sm:inline-flex min-h-[38px] px-2.5 items-center justify-center text-slate-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="min-h-[38px] px-4 inline-flex items-center gap-1.5 text-xs font-semibold bg-[#FF772E] text-[#110D20] rounded-lg hover:bg-[#FF9C36] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {savedNotice ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Salvo</span>
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Salvando...' : isDemoMode ? 'Aplicar prévia' : 'Publicar alterações'}</span>
              </>
            )}
          </button>
        </div>
      </header>

      {isDemoMode && (
        <div className="px-4 sm:px-6 py-2.5 bg-amber-500/10 border-b border-amber-500/20 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-2">
          <span>
            Modo demonstração local: as alterações ficam visíveis apenas nesta sessão. Para publicar no ar, entre com uma das contas autorizadas.
          </span>
          {!isAuthorizedAdmin && userEmail && (
            <span className="text-amber-300/80">Conectado como {userEmail}</span>
          )}
        </div>
      )}

      {saveError && (
        <div className="px-4 sm:px-6 py-2.5 bg-rose-500/10 border-b border-rose-500/20 text-xs text-rose-300" role="alert">
          {saveError}
        </div>
      )}

      {/* Workspace Split */}
      <div className={fullWorkspace ? "flex-1 min-w-0" : "flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0"}>
        {/* Left: Controls */}
        <aside
          className={fullWorkspace ? 'min-w-0 flex flex-col min-h-[calc(100vh-64px)] bg-[#090D19]' : `lg:col-span-5 xl:col-span-4 min-w-0 border-r border-white/10 bg-[#101521] flex flex-col min-h-0 ${showMobilePreview ? 'hidden lg:flex' : 'flex'}`}
        >
          {/* Tabs */}
          <nav
            className="flex overflow-x-auto border-b border-white/10 px-2 pt-2 gap-1 shrink-0 bg-[#101521]"
            aria-label="Seções do editor"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => { setActiveTab(tab.id); setShowMobilePreview(false); }}
                  className={`min-h-[42px] flex-1 min-w-max px-2 py-2 flex items-center justify-center gap-1.5 text-xs font-medium rounded-t-lg whitespace-nowrap cursor-pointer transition-colors border-b-2 ${
                    active
                      ? 'text-white border-[#FF772E] bg-white/[0.04]'
                      : 'text-slate-400 border-transparent hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Tab Body */}
          <div className={fullWorkspace ? "flex-1 min-w-0 p-4 sm:p-6 lg:p-8" : "flex-1 overflow-y-auto p-5 space-y-6"}>
            {activeTab === 'profile' && (
              <>
                <div className="space-y-4">
                  <div>
                    <label htmlFor="ed-display-name" className={LABEL_CLASS}>Nome exibido</label>
                    <input
                      id="ed-display-name"
                      type="text"
                      maxLength={LIMITS.displayName}
                      className={INPUT_CLASS}
                      value={draftConfig.displayName}
                      onChange={(e) => updateConfig('displayName', e.target.value)}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="ed-role" className={LABEL_CLASS}>Cargo</label>
                      <input
                        id="ed-role"
                        type="text"
                        maxLength={LIMITS.role}
                        className={INPUT_CLASS}
                        value={draftConfig.role}
                        onChange={(e) => updateConfig('role', e.target.value)}
                      />
                    </div>
                    <div>
                      <label htmlFor="ed-brand" className={LABEL_CLASS}>Empresa</label>
                      <input
                        id="ed-brand"
                        type="text"
                        maxLength={LIMITS.brandName}
                        className={INPUT_CLASS}
                        value={draftConfig.brandName}
                        onChange={(e) => updateConfig('brandName', e.target.value)}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="ed-headline" className={LABEL_CLASS}>Frase principal (headline)</label>
                    <textarea
                      id="ed-headline"
                      rows={2}
                      maxLength={LIMITS.headline}
                      className={`${INPUT_CLASS} resize-none`}
                      value={draftConfig.headline}
                      onChange={(e) => updateConfig('headline', e.target.value)}
                    />
                  </div>

                  <div>
                    <label htmlFor="ed-bio" className={LABEL_CLASS}>Apresentação curta</label>
                    <textarea
                      id="ed-bio"
                      rows={3}
                      maxLength={LIMITS.bio}
                      className={`${INPUT_CLASS} resize-none`}
                      value={draftConfig.bio}
                      onChange={(e) => updateConfig('bio', e.target.value)}
                    />
                  </div>

                  <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={draftConfig.showVerifiedBadge}
                      onChange={(e) => updateConfig('showVerifiedBadge', e.target.checked)}
                      className="w-4 h-4 accent-[#FF772E] rounded cursor-pointer"
                    />
                    <span>Exibir selo de perfil oficial ao lado do nome</span>
                  </label>
                </div>

                {/* First Fold Artwork Upload Controls */}
                <div className="pt-5 border-t border-white/10 space-y-4">
                  <div>
                    <h3 className="text-xs font-semibold text-slate-200">Imagem da primeira dobra</h3>
                    <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                      Suba sua arte já pronta com a frase. Tamanho ideal:{' '}
                      <strong className="text-slate-200 font-medium">1080 × 1350 px (proporção 4:5)</strong>, deixando um pequeno respiro na base para o degradê.
                    </p>
                  </div>

                  <ImageUploadField
                    label="Enviar imagem (JPG, PNG ou WebP)"
                    helper="Ao enviar, você pode arrastar horizontal e verticalmente para enquadrar dentro"
                    value={draftConfig.heroImageUrl}
                    profile="hero"
                    aspect="square"
                    onChange={(val) => {
                      setDraftConfig((prev) => ({
                        ...prev,
                        heroImageUrl: val,
                        ...(val
                          ? { heroPosX: 50, heroPosY: 0, heroZoom: 1, heroPosition: 'top' }
                          : {}),
                      }));
                      setSavedNotice(false);
                      if (val) {
                        setHeroAdjustModalOpen(true);
                      }
                    }}
                  />

                  {draftConfig.heroImageUrl ? (
                    <div className="space-y-3">
                      <HeroPositionEditor
                        imageUrl={draftConfig.heroImageUrl}
                        bgColor={draftConfig.bgColor}
                        posX={draftConfig.heroPosX ?? 50}
                        posY={draftConfig.heroPosY ?? 0}
                        zoom={draftConfig.heroZoom ?? 1}
                        photoMode={draftConfig.heroPhotoMode}
                        onChange={handleAdjustHeroPosition}
                      />
                      <button
                        type="button"
                        onClick={() => setHeroAdjustModalOpen(true)}
                        className="w-full min-h-[36px] px-3 inline-flex items-center justify-center gap-1.5 text-xs font-medium rounded-lg border border-white/12 text-slate-200 hover:bg-white/5 cursor-pointer transition-colors"
                      >
                        <Maximize2 className="w-3.5 h-3.5 text-[#FF9C62]" />
                        <span>Ajustar em tela ampliada</span>
                      </button>
                    </div>
                  ) : (
                    <div className="p-3 rounded-lg border border-dashed border-white/10 bg-white/[0.02] text-[11px] text-slate-400">
                      Capa padrão Nordeste Anti-Crise ativa. Ao enviar uma nova imagem, o ajuste interativo abrirá automaticamente.
                    </div>
                  )}

                  <div>
                    <span className={LABEL_CLASS}>Acabamento das laterais</span>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          ['blend', 'Suavizar laterais'],
                          ['cutout', 'Bordas limpas'],
                        ] as [HeroPhotoMode, string][]
                      ).map(([mode, label]) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => updateConfig('heroPhotoMode', mode)}
                          className={`min-h-[36px] text-xs font-medium rounded-lg border cursor-pointer transition-colors ${
                            draftConfig.heroPhotoMode === mode
                              ? 'border-[#FF772E] bg-[#FF772E]/15 text-white'
                              : 'border-white/10 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Logo Upload */}
                <div className="pt-5 border-t border-white/10 space-y-4">
                  <h3 className="text-xs font-semibold text-slate-200">Logo da marca</h3>

                  <ImageUploadField
                    label="Logo (opcional)"
                    helper="Se vazio, exibe o monograma oficial Vorp"
                    value={draftConfig.logoUrl}
                    profile="logo"
                    aspect="logo"
                    onChange={(val) => updateConfig('logoUrl', val)}
                  />
                </div>

                {/* Metrics */}
                <div className="pt-5 border-t border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-slate-200">Números de prova (até 3)</h3>
                    {draftConfig.metrics.length < 3 && (
                      <button
                        type="button"
                        onClick={addMetric}
                        className="inline-flex items-center gap-1 text-xs text-[#FF9C62] hover:text-[#FFB486] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Adicionar</span>
                      </button>
                    )}
                  </div>
                  {draftConfig.metrics.map((m) => (
                    <div key={m.id} className="grid grid-cols-[1fr_1.6fr_auto] gap-2 items-center">
                      <input
                        type="text"
                        maxLength={24}
                        className={INPUT_CLASS}
                        value={m.value}
                        placeholder="600+"
                        onChange={(e) => updateMetric(m.id, { value: e.target.value })}
                      />
                      <input
                        type="text"
                        maxLength={48}
                        className={INPUT_CLASS}
                        value={m.label}
                        placeholder="empresas atendidas"
                        onChange={(e) => updateMetric(m.id, { label: e.target.value })}
                      />
                      <button
                        type="button"
                        onClick={() => removeMetric(m.id)}
                        aria-label="Remover métrica"
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center text-slate-400 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}

            {activeTab === 'theme' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-xs font-semibold text-slate-200 mb-3">Paletas prontas</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {THEME_PRESETS.map((preset) => {
                      const active = draftConfig.themePreset === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => applyPreset(preset)}
                          className={`p-3 text-left rounded-xl border transition-colors cursor-pointer ${
                            active
                              ? 'border-[#FF772E] bg-[#FF772E]/10'
                              : 'border-white/10 bg-white/[0.02] hover:bg-white/[0.05]'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 mb-2">
                            <span
                              className="w-4 h-4 rounded-sm border border-white/20"
                              style={{ backgroundColor: preset.bgColor }}
                            />
                            <span
                              className="w-4 h-4 rounded-sm border border-white/20"
                              style={{ backgroundColor: preset.surfaceColor }}
                            />
                            <span
                              className="w-4 h-4 rounded-sm border border-white/20"
                              style={{ backgroundColor: preset.accentColor }}
                            />
                          </div>
                          <div className="text-xs font-semibold text-slate-100">{preset.name}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">{preset.description}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-5 border-t border-white/10 space-y-3">
                  <h3 className="text-xs font-semibold text-slate-200">Ajuste fino das cores</h3>
                  <div className="grid grid-cols-2 gap-3">
                    {(
                      [
                        ['bgColor', 'Fundo principal'],
                        ['surfaceColor', 'Cartões'],
                        ['textColor', 'Texto principal'],
                        ['mutedColor', 'Texto secundário'],
                        ['accentColor', 'Cor de destaque'],
                        ['accentTextColor', 'Texto do botão'],
                      ] as const
                    ).map(([key, label]) => (
                      <label key={key} className="block">
                        <span className="block text-[11px] text-slate-400 mb-1.5">{label}</span>
                        <div className="flex items-center gap-2 border border-white/12 rounded-lg p-1.5 bg-[#090D19]">
                          <input
                            type="color"
                            value={draftConfig[key]}
                            onChange={(e) => updateConfig(key, e.target.value)}
                            className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                          />
                          <input
                            type="text"
                            maxLength={7}
                            value={draftConfig[key]}
                            onChange={(e) => updateConfig(key, e.target.value)}
                            className="w-full text-xs font-mono text-slate-200 bg-transparent focus:outline-none uppercase"
                          />
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="pt-5 border-t border-white/10">
                  <h3 className="text-xs font-semibold text-slate-200 mb-3">Formato dos cantos</h3>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ['sharp', 'Sóbrio'],
                        ['balanced', 'Equilibrado'],
                        ['soft', 'Arredondado'],
                      ] as [RadiusStyle, string][]
                    ).map(([style, label]) => (
                      <button
                        key={style}
                        type="button"
                        onClick={() => updateConfig('radiusStyle', style)}
                        className={`min-h-[38px] text-xs font-medium rounded-lg border cursor-pointer transition-colors ${
                          draftConfig.radiusStyle === style
                            ? 'border-[#FF772E] bg-[#FF772E]/15 text-white'
                            : 'border-white/10 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'links' && (
              <div className="space-y-6">
                {/* Primary CTA */}
                <div className="space-y-3">
                  <h3 className="text-xs font-semibold text-slate-200">CTA principal (topo da bio)</h3>
                  <div>
                    <label htmlFor="ed-cta-label" className={LABEL_CLASS}>Texto do botão</label>
                    <input
                      id="ed-cta-label"
                      type="text"
                      maxLength={LIMITS.ctaLabel}
                      className={INPUT_CLASS}
                      value={draftConfig.primaryCtaLabel}
                      onChange={(e) => updateConfig('primaryCtaLabel', e.target.value)}
                    />
                  </div>
                  <div>
                    <label htmlFor="ed-cta-sub" className={LABEL_CLASS}>Texto de apoio</label>
                    <input
                      id="ed-cta-sub"
                      type="text"
                      maxLength={LIMITS.ctaSublabel}
                      className={INPUT_CLASS}
                      value={draftConfig.primaryCtaSublabel}
                      onChange={(e) => updateConfig('primaryCtaSublabel', e.target.value)}
                    />
                  </div>
                  <div>
                    <span className={LABEL_CLASS}>Ao clicar no botão principal</span>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          ['lead_form', 'Abrir formulário'],
                          ['url', 'Abrir link externo'],
                        ] as [PrimaryCtaMode, string][]
                      ).map(([mode, label]) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => updateConfig('primaryCtaMode', mode)}
                          className={`min-h-[38px] text-xs font-medium rounded-lg border cursor-pointer transition-colors ${
                            draftConfig.primaryCtaMode === mode
                              ? 'border-[#FF772E] bg-[#FF772E]/15 text-white'
                              : 'border-white/10 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                  {draftConfig.primaryCtaMode === 'url' && (
                    <div>
                      <label htmlFor="ed-cta-url" className={LABEL_CLASS}>URL de destino</label>
                      <input
                        id="ed-cta-url"
                        type="text"
                        maxLength={LIMITS.url}
                        placeholder="https://..."
                        className={INPUT_CLASS}
                        value={draftConfig.primaryCtaUrl}
                        onChange={(e) => updateConfig('primaryCtaUrl', e.target.value)}
                      />
                    </div>
                  )}
                </div>

                {/* Visual WhatsApp Button Customizer */}
                <div className="pt-5 border-t border-white/10 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-slate-200">Botão do WhatsApp</h3>
                    <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draftConfig.whatsappEnabled}
                        onChange={(e) => updateConfig('whatsappEnabled', e.target.checked)}
                        className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
                      />
                      <span>{draftConfig.whatsappEnabled ? 'Ativo' : 'Oculto'}</span>
                    </label>
                  </div>

                  {draftConfig.whatsappEnabled && (
                    <div className="space-y-3.5 p-3.5 rounded-xl border border-white/10 bg-white/[0.02]">
                      {/* Mini Live Button Preview */}
                      <div
                        className="p-4 rounded-lg flex items-center justify-center border border-white/10"
                        style={{ backgroundColor: draftConfig.bgColor }}
                      >
                        <span
                          className={`min-h-[44px] px-5 py-2.5 inline-flex items-center justify-center gap-2 text-sm font-semibold ${waPreviewRadius}`}
                          style={waPreviewStyle}
                        >
                          <MessageCircle className="w-4 h-4 shrink-0" />
                          <span>{draftConfig.whatsappLabel || 'Chamar no WhatsApp'}</span>
                        </span>
                      </div>

                      <div>
                        <label htmlFor="ed-wa" className={LABEL_CLASS}>Número com DDI e DDD (apenas dígitos)</label>
                        <input
                          id="ed-wa"
                          type="text"
                          maxLength={LIMITS.whatsappNumber}
                          placeholder="5585999999999"
                          className={INPUT_CLASS}
                          value={draftConfig.whatsappNumber}
                          onChange={(e) => updateConfig('whatsappNumber', e.target.value.replace(/\D/g, ''))}
                        />
                      </div>

                      <div>
                        <label htmlFor="ed-wa-label" className={LABEL_CLASS}>Texto do botão</label>
                        <input
                          id="ed-wa-label"
                          type="text"
                          maxLength={LIMITS.whatsappLabel}
                          placeholder="Chamar no WhatsApp"
                          className={INPUT_CLASS}
                          value={draftConfig.whatsappLabel}
                          onChange={(e) => updateConfig('whatsappLabel', e.target.value)}
                        />
                      </div>

                      <div>
                        <label htmlFor="ed-wa-msg" className={LABEL_CLASS}>Mensagem inicial automática</label>
                        <textarea
                          id="ed-wa-msg"
                          rows={2}
                          maxLength={LIMITS.whatsappMessage}
                          placeholder="Olá! Vim pelo link da bio..."
                          className={`${INPUT_CLASS} resize-none`}
                          value={draftConfig.whatsappMessage}
                          onChange={(e) => updateConfig('whatsappMessage', e.target.value)}
                        />
                      </div>

                      <div>
                        <span className={LABEL_CLASS}>Estilo visual</span>
                        <div className="grid grid-cols-3 gap-2">
                          {(
                            [
                              ['solid', 'Sólido'],
                              ['outline', 'Contorno'],
                              ['soft', 'Suave'],
                            ] as [WhatsappButtonStyle, string][]
                          ).map(([style, label]) => (
                            <button
                              key={style}
                              type="button"
                              onClick={() => updateConfig('whatsappStyle', style)}
                              className={`min-h-[36px] text-xs font-medium rounded-lg border cursor-pointer transition-colors ${
                                draftConfig.whatsappStyle === style
                                  ? 'border-[#FF772E] bg-[#FF772E]/15 text-white'
                                  : 'border-white/10 text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <span className={LABEL_CLASS}>Posição na página</span>
                        <div className="grid grid-cols-3 gap-2">
                          {(
                            [
                              ['inline', 'Ao lado'],
                              ['below', 'Abaixo'],
                              ['floating', 'Flutuante'],
                            ] as [WhatsappButtonPosition, string][]
                          ).map(([pos, label]) => (
                            <button
                              key={pos}
                              type="button"
                              onClick={() => updateConfig('whatsappPosition', pos)}
                              className={`min-h-[36px] text-xs font-medium rounded-lg border cursor-pointer transition-colors ${
                                draftConfig.whatsappPosition === pos
                                  ? 'border-[#FF772E] bg-[#FF772E]/15 text-white'
                                  : 'border-white/10 text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <span className={LABEL_CLASS}>Cores rápidas</span>
                        <div className="flex flex-wrap items-center gap-2 mb-2.5">
                          {WA_COLOR_SWATCHES.map((sw) => (
                            <button
                              key={sw.color}
                              type="button"
                              onClick={() => {
                                updateConfig('whatsappColor', sw.color);
                                updateConfig('whatsappTextColor', sw.text);
                              }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] rounded-md border border-white/12 bg-white/[0.03] hover:bg-white/[0.07] text-slate-200 cursor-pointer"
                            >
                              <span
                                className="w-3 h-3 rounded-full border border-white/20"
                                style={{ backgroundColor: sw.color }}
                              />
                              <span>{sw.label}</span>
                            </button>
                          ))}
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <label className="block">
                            <span className="block text-[11px] text-slate-400 mb-1">Cor do botão</span>
                            <div className="flex items-center gap-2 border border-white/12 rounded-lg p-1.5 bg-[#090D19]">
                              <input
                                type="color"
                                value={draftConfig.whatsappColor}
                                onChange={(e) => updateConfig('whatsappColor', e.target.value)}
                                className="w-6 h-6 rounded cursor-pointer bg-transparent border-0"
                              />
                              <input
                                type="text"
                                maxLength={7}
                                value={draftConfig.whatsappColor}
                                onChange={(e) => updateConfig('whatsappColor', e.target.value)}
                                className="w-full text-xs font-mono text-slate-200 bg-transparent focus:outline-none uppercase"
                              />
                            </div>
                          </label>

                          <label className="block">
                            <span className="block text-[11px] text-slate-400 mb-1">Cor do texto (sólido)</span>
                            <div className="flex items-center gap-2 border border-white/12 rounded-lg p-1.5 bg-[#090D19]">
                              <input
                                type="color"
                                value={draftConfig.whatsappTextColor}
                                onChange={(e) => updateConfig('whatsappTextColor', e.target.value)}
                                className="w-6 h-6 rounded cursor-pointer bg-transparent border-0"
                              />
                              <input
                                type="text"
                                maxLength={7}
                                value={draftConfig.whatsappTextColor}
                                onChange={(e) => updateConfig('whatsappTextColor', e.target.value)}
                                className="w-full text-xs font-mono text-slate-200 bg-transparent focus:outline-none uppercase"
                              />
                            </div>
                          </label>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Links List */}
                <div className="pt-5 border-t border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-slate-200">Links e frentes</h3>
                    <button
                      type="button"
                      onClick={addLink}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#FF9C62] hover:text-[#FFB486] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Novo link</span>
                    </button>
                  </div>

                  <div className="space-y-3">
                    {draftLinks.map((link, idx) => (
                      <div
                        key={link.id}
                        className={`p-3.5 rounded-xl border space-y-3 ${
                          link.isActive
                            ? 'border-white/12 bg-white/[0.025]'
                            : 'border-white/6 bg-white/[0.01] opacity-65'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-medium text-slate-400 tabular-nums">
                            {idx + 1}. {link.category}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => updateLink(link.id, 'isFeatured', !link.isFeatured)}
                              title={link.isFeatured ? 'Remover destaque' : 'Destacar como cartão visual'}
                              className={`p-1.5 rounded cursor-pointer ${
                                link.isFeatured ? 'text-amber-400' : 'text-slate-500 hover:text-slate-200'
                              }`}
                            >
                              <Star className="w-3.5 h-3.5" fill={link.isFeatured ? 'currentColor' : 'none'} />
                            </button>
                            <button
                              type="button"
                              onClick={() => updateLink(link.id, 'isActive', !link.isActive)}
                              title={link.isActive ? 'Ocultar link' : 'Mostrar link'}
                              className="p-1.5 rounded text-slate-400 hover:text-white cursor-pointer"
                            >
                              {link.isActive ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => moveLink(idx, -1)}
                              disabled={idx === 0}
                              aria-label="Mover para cima"
                              className="p-1.5 rounded text-slate-400 hover:text-white cursor-pointer disabled:opacity-30"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveLink(idx, 1)}
                              disabled={idx === draftLinks.length - 1}
                              aria-label="Mover para baixo"
                              className="p-1.5 rounded text-slate-400 hover:text-white cursor-pointer disabled:opacity-30"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeLink(link.id)}
                              aria-label="Excluir link"
                              className="p-1.5 rounded text-slate-400 hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <input
                          type="text"
                          maxLength={LIMITS.linkTitle}
                          className={INPUT_CLASS}
                          placeholder="Título do link"
                          value={link.title}
                          onChange={(e) => updateLink(link.id, 'title', e.target.value)}
                        />
                        <input
                          type="text"
                          maxLength={LIMITS.linkSubtitle}
                          className={INPUT_CLASS}
                          placeholder="Descrição curta (1 linha)"
                          value={link.subtitle}
                          onChange={(e) => updateLink(link.id, 'subtitle', e.target.value)}
                        />

                        <div className="grid grid-cols-2 gap-2">
                          <select
                            className={INPUT_CLASS}
                            value={link.category}
                            onChange={(e) => updateLink(link.id, 'category', e.target.value as LinkCategory)}
                          >
                            {LINK_CATEGORIES.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                          <select
                            className={INPUT_CLASS}
                            value={link.actionType}
                            onChange={(e) => updateLink(link.id, 'actionType', e.target.value as PrimaryCtaMode)}
                          >
                            <option value="url">Abrir link</option>
                            <option value="lead_form">Abrir formulário</option>
                          </select>
                        </div>

                        {link.actionType === 'url' && (
                          <input
                            type="text"
                            maxLength={LIMITS.url}
                            className={INPUT_CLASS}
                            placeholder="https://..."
                            value={link.url}
                            onChange={(e) => updateLink(link.id, 'url', e.target.value)}
                          />
                        )}

                        <ImageUploadField
                          label="Imagem do card"
                          value={link.imageUrl}
                          profile="card"
                          aspect="wide"
                          compact
                          onChange={(val) => updateLink(link.id, 'imageUrl', val)}
                          presets={IMAGE_PRESETS.cards}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Social Links */}
                <div className="pt-5 border-t border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-slate-200">Redes sociais</h3>
                    {draftConfig.socials.length < LIMITS.maxSocials && (
                      <button
                        type="button"
                        onClick={addSocial}
                        className="inline-flex items-center gap-1 text-xs text-[#FF9C62] hover:text-[#FFB486] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Adicionar</span>
                      </button>
                    )}
                  </div>
                  {draftConfig.socials.map((social) => (
                    <div key={social.id} className="space-y-2 p-3 rounded-lg border border-white/10 bg-white/[0.02]">
                      <div className="grid grid-cols-[1fr_1fr_auto] gap-2 items-center">
                        <select
                          className={INPUT_CLASS}
                          value={social.platform}
                          onChange={(e) => {
                            const platform = e.target.value as SocialPlatform;
                            updateSocial(social.id, {
                              platform,
                              label: SOCIAL_PLATFORM_LABELS[platform],
                            });
                          }}
                        >
                          {(Object.keys(SOCIAL_PLATFORM_LABELS) as SocialPlatform[]).map((p) => (
                            <option key={p} value={p}>
                              {SOCIAL_PLATFORM_LABELS[p]}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          maxLength={40}
                          className={INPUT_CLASS}
                          value={social.label}
                          onChange={(e) => updateSocial(social.id, { label: e.target.value })}
                        />
                        <button
                          type="button"
                          onClick={() => removeSocial(social.id)}
                          aria-label="Remover rede social"
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center text-slate-400 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <input
                        type="text"
                        maxLength={LIMITS.url}
                        className={INPUT_CLASS}
                        placeholder="https://..."
                        value={social.url}
                        onChange={(e) => updateSocial(social.id, { url: e.target.value })}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'form' && (
              <LeadFormEditor config={draftConfig} onChange={(form) => updateConfig('leadForm', form)} />
            )}

            {fullWorkspace && (
              <AdminAnalyticsTab
                mode={activeTab === 'kanban' ? 'kanban' : 'dashboard'}
                onOpenKanban={() => setActiveTab('kanban')}
                onOpenDashboard={() => setActiveTab('analytics')}
                events={events}
                eventsLoading={eventsLoading}
                leads={leads}
                leadsLoading={leadsLoading}
                onRefresh={onRefreshAnalytics}
                onLeadsChange={onLeadsChange}
                isDemoMode={isDemoMode}
              />
            )}
          </div>
        </aside>

        {/* Right: Live Preview */}
        {!fullWorkspace && <section
          aria-label="Pré-visualização em tempo real"
          className={`lg:col-span-7 xl:col-span-8 min-w-0 bg-[#090D19] flex flex-col min-h-0 ${
            showMobilePreview ? 'flex' : 'hidden lg:flex'
          }`}
        >
          <div className="h-12 px-5 border-b border-white/10 flex items-center justify-between gap-4 shrink-0">
            <span className="text-xs text-slate-400">Prévia ao vivo</span>
            <div className="flex items-center gap-1 p-0.5 bg-white/5 rounded-lg">
              <button
                type="button"
                onClick={() => setPreviewDevice('mobile')}
                className={`px-2.5 py-1 inline-flex items-center gap-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                  previewDevice === 'mobile' ? 'bg-[#FF772E] text-[#110D20]' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Celular</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice('desktop')}
                className={`px-2.5 py-1 inline-flex items-center gap-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                  previewDevice === 'desktop' ? 'bg-white/12 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>Desktop</span>
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 sm:p-6 flex justify-center items-start">
            <div
              className={`w-full overflow-hidden border border-white/12 shadow-2xl transition-all duration-200 ${
                previewDevice === 'mobile' ? 'max-w-[400px] rounded-[28px]' : 'max-w-full rounded-xl'
              }`}
            >
              <BioView
                config={draftConfig.heroImageUrl ? draftConfig : { ...draftConfig, heroImageUrl: '/anticrise.jpeg' }}
                links={draftLinks}
                onOpenLeadForm={onOpenLeadPreview}
                onTrackEvent={onTrackEvent}
                onAdjustHeroPosition={draftConfig.heroImageUrl ? handleAdjustHeroPosition : undefined}
                isPreview
                previewDevice={previewDevice}
              />
            </div>
          </div>
        </section>}
      </div>

      {/* Interactive Crop / Reposition Modal opened right when a photo is added */}
      {heroAdjustModalOpen && draftConfig.heroImageUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="hero-adjust-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#101521] p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="hero-adjust-title" className="text-base font-semibold text-white">
                  Ajustar foto na primeira dobra
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Arraste horizontal e verticalmente para enquadrar dentro do espaço.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHeroAdjustModalOpen(false)}
                aria-label="Fechar ajuste"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <HeroPositionEditor
              imageUrl={draftConfig.heroImageUrl}
              bgColor={draftConfig.bgColor}
              posX={draftConfig.heroPosX ?? 50}
              posY={draftConfig.heroPosY ?? 0}
              zoom={draftConfig.heroZoom ?? 1}
              photoMode={draftConfig.heroPhotoMode}
              onChange={handleAdjustHeroPosition}
            />

            <button
              type="button"
              onClick={() => setHeroAdjustModalOpen(false)}
              className="w-full min-h-[44px] px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#FF772E] hover:bg-[#FF9C36] text-[#110D20] transition-colors cursor-pointer"
            >
              Concluir enquadramento
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
