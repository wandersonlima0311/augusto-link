import { useState } from 'react';
import type { CSSProperties } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  MessageCircle,
} from 'lucide-react';
import { EditorialHero } from './EditorialHero';
import { SocialIcon } from './SocialIcons';
import {
  buildWhatsappUrl,
  getContrastBorder,
  getRadiusValues,
  getSubtleSurface,
  hexWithAlpha,
  isLightColor,
  normalizeExternalUrl,
} from '../lib/validation';
import type { AnalyticsEventType, BioLinkItem, BioPageConfig } from '../types';

interface BioViewProps {
  config: BioPageConfig;
  links: BioLinkItem[];
  onOpenLeadForm: (interest?: string) => void;
  onTrackEvent?: (type: AnalyticsEventType, label: string, targetId?: string) => void;
  onAdjustHeroPosition?: (patch: { heroPosX?: number; heroPosY?: number; heroZoom?: number }) => void;
  isPreview?: boolean;
  previewDevice?: 'mobile' | 'desktop';
}

export function getWhatsappButtonStyle(config: BioPageConfig, isLightSurface: boolean): CSSProperties {
  const color = config.whatsappColor || '#25D366';
  const textColor = config.whatsappTextColor || '#052E16';
  if (config.whatsappStyle === 'solid') {
    return {
      backgroundColor: color,
      color: textColor,
      border: `1px solid ${color}`,
    };
  }
  if (config.whatsappStyle === 'soft') {
    return {
      backgroundColor: hexWithAlpha(color, isLightSurface ? 0.14 : 0.16),
      color: isLightSurface ? '#064E3B' : color,
      border: `1px solid ${hexWithAlpha(color, 0.35)}`,
    };
  }
  return {
    backgroundColor: 'transparent',
    color: isLightSurface ? '#065F46' : color,
    border: `1px solid ${hexWithAlpha(color, 0.6)}`,
  };
}

export function BioView({
  config,
  links,
  onOpenLeadForm,
  onTrackEvent,
  onAdjustHeroPosition,
  isPreview = false,
  previewDevice = 'desktop',
}: BioViewProps) {
  const [activeCategory, setActiveCategory] = useState<string>('Todos');

  const radius = getRadiusValues(config.radiusStyle);
  const borderColor = getContrastBorder(config.bgColor);
  const subtleBg = getSubtleSurface(config.bgColor);
  const isLight = isLightColor(config.bgColor);

  const visibleLinks = [...links]
    .filter((l) => l.isActive)
    .sort((a, b) => a.order - b.order);

  const categories = [
    'Todos',
    ...Array.from(new Set(visibleLinks.map((l) => l.category))),
  ];

  const filteredLinks =
    activeCategory === 'Todos'
      ? visibleLinks
      : visibleLinks.filter((l) => l.category === activeCategory);

  const featuredLinks = filteredLinks.filter((l) => l.isFeatured);
  const listLinks = filteredLinks.filter((l) => !l.isFeatured);

  const isCompact = isPreview && previewDevice === 'mobile';

  const whatsappUrl =
    config.whatsappEnabled && config.whatsappNumber
      ? buildWhatsappUrl(
          config.whatsappNumber,
          config.whatsappMessage || 'Olá! Vim pelo link da bio do Grupo Vorp.'
        )
      : '';

  const showWhatsappInline = Boolean(whatsappUrl) && config.whatsappPosition === 'inline';
  const showWhatsappBelow = Boolean(whatsappUrl) && config.whatsappPosition === 'below';
  const showWhatsappFloating = Boolean(whatsappUrl) && config.whatsappPosition === 'floating';
  const whatsappBtnStyle = getWhatsappButtonStyle(config, isLight);

  const handlePrimaryCta = () => {
    onTrackEvent?.('cta_click', config.primaryCtaLabel, 'primary-cta');
    if (config.primaryCtaMode === 'url' && config.primaryCtaUrl) {
      const target = normalizeExternalUrl(config.primaryCtaUrl);
      if (target) {
        window.open(target, '_blank', 'noopener,noreferrer');
      }
      return;
    }
    onOpenLeadForm(config.primaryCtaLabel);
  };

  const handleWhatsappClick = () => {
    onTrackEvent?.('whatsapp_click', config.whatsappLabel || 'WhatsApp', 'whatsapp-cta');
  };

  const handleLinkClick = (link: BioLinkItem) => {
    onTrackEvent?.('link_click', link.title, link.id);
    if (link.actionType === 'lead_form') {
      onOpenLeadForm(link.title);
      return;
    }
    const target = normalizeExternalUrl(link.url);
    if (target) {
      window.open(target, '_blank', 'noopener,noreferrer');
    }
  };

  const cssVars = {
    '--vorp-accent': config.accentColor,
    '--bio-bg': config.bgColor,
    backgroundColor: config.bgColor,
    color: config.textColor,
  } as CSSProperties;

  const metricCount = Math.min(3, config.metrics.length);
  const metricColsClass =
    metricCount === 1 ? 'grid-cols-1' : metricCount === 2 ? 'grid-cols-2' : 'grid-cols-3';

  return (
    <div
      className={
        isPreview
          ? 'relative min-h-full w-full overflow-x-clip'
          : 'relative min-h-screen w-full overflow-x-clip'
      }
      style={cssVars}
    >
      {/* Main Layout */}
      <main className={`w-full pb-12 sm:pb-20 ${!isPreview && !config.heroImageUrl ? 'bio-cover' : ''}`}>
        {/* First Fold: Full-Bleed Responsive Hero + Mobile-First Identity & Conversion */}
        <section
          aria-label="Apresentação do executivo"
          className={`w-full mb-10 sm:mb-14 ${
            isCompact || (!config.heroImageUrl && !isPreview)
              ? 'grid grid-cols-1'
              : 'grid grid-cols-1 lg:grid-cols-12 items-center'
          }`}
        >
          {/* Hero Image Column — edge-to-edge on mobile/tablet, flush left on desktop */}
          {(config.heroImageUrl || isPreview) && (
            <div className={isCompact ? 'w-full' : 'w-full lg:col-span-6'}>
              <EditorialHero
                config={config}
                isCompact={isCompact}
                isPreview={isPreview}
                onAdjustPosition={onAdjustHeroPosition}
              />
            </div>
          )}

          {/* Identity & Direct Conversion Column */}
          <div
            className={
              isCompact
                ? `px-4 ${config.heroImageUrl ? '-mt-9 relative z-10' : 'pt-7'} text-center`
                : !config.heroImageUrl && !isPreview
                ? 'px-4 sm:px-8 pt-9 sm:pt-14 max-w-xl mx-auto w-full text-center'
                : `px-4 sm:px-8 lg:pl-10 lg:pr-12 xl:pr-20 lg:col-span-6 lg:max-w-2xl text-center lg:text-left ${
                    config.heroImageUrl ? '-mt-10 sm:-mt-12 lg:mt-0 relative z-10' : 'pt-8 lg:py-10'
                  }`
            }
          >
            <div
              className={`flex items-center gap-1.5 mb-1 ${
                isCompact || !config.heroImageUrl
                  ? 'justify-center'
                  : 'justify-center lg:justify-start'
              }`}
            >
              <h1
                className={`font-semibold tracking-tight ${
                  isCompact ? 'text-2xl' : 'text-[26px] sm:text-3xl'
                }`}
                style={{ color: config.textColor }}
              >
                {config.displayName}
              </h1>
              {config.showVerifiedBadge && (
                <svg
                  viewBox="0 0 24 24"
                  className="w-5 h-5 shrink-0"
                  role="img"
                  aria-label="Perfil verificado"
                >
                  <path
                    fill="#0095F6"
                    d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"
                  />
                  <path
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="m9 12 2 2 4-4"
                  />
                </svg>
              )}
            </div>

            <p className="text-[13px] sm:text-sm font-medium mb-4" style={{ color: config.mutedColor }}>
              {config.role}
            </p>

            <p
              className={`font-semibold tracking-tight leading-[1.25] mb-3 mx-auto lg:mx-0 max-w-[32ch] ${
                isCompact ? 'text-lg' : 'text-[21px] sm:text-2xl'
              }`}
              style={{ color: config.textColor, fontFamily: 'var(--font-display)' }}
            >
              {config.headline}
            </p>

            {config.bio && (
              <p
                className="text-sm sm:text-[15px] leading-relaxed mb-6 mx-auto lg:mx-0 max-w-[50ch]"
                style={{ color: config.mutedColor }}
              >
                {config.bio}
              </p>
            )}

            {/* Primary Conversion CTA + Customizable WhatsApp Button */}
            <div className="mb-6">
              <div
                className={`flex gap-2.5 ${
                  showWhatsappBelow || isCompact
                    ? 'flex-col'
                    : 'flex-col sm:flex-row sm:flex-wrap sm:justify-center lg:justify-start'
                }`}
              >
                <button
                  type="button"
                  onClick={handlePrimaryCta}
                  className={`${
                    showWhatsappBelow || isCompact ? 'w-full' : 'w-full sm:w-auto'
                  } min-h-[52px] px-6 py-3.5 inline-flex items-center justify-center gap-2.5 text-sm font-semibold ${radius.button} transition-all duration-150 hover:opacity-95 active:scale-[0.985] cursor-pointer vorp-focus`}
                  style={{
                    background: config.themePreset === 'obsidian' && config.accentColor === '#FF772E' ? 'linear-gradient(175deg, #FF9C36, #F56320)' : config.accentColor,
                    color: config.accentTextColor,
                    boxShadow: `0 10px 26px -8px ${hexWithAlpha(config.accentColor, 0.5)}`,
                  }}
                >
                  <span className="whitespace-nowrap">{config.primaryCtaLabel}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>

                {(showWhatsappInline || showWhatsappBelow) && (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={handleWhatsappClick}
                    className={`${
                      showWhatsappBelow || isCompact ? 'w-full' : 'w-full sm:w-auto'
                    } min-h-[52px] px-5 py-3.5 inline-flex items-center justify-center gap-2 text-sm font-semibold ${radius.button} transition-all duration-150 hover:opacity-90 active:scale-[0.985] vorp-focus`}
                    style={whatsappBtnStyle}
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span className="whitespace-nowrap">
                      {config.whatsappLabel || 'Chamar no WhatsApp'}
                    </span>
                  </a>
                )}
              </div>

              {config.primaryCtaSublabel && (
                <p
                  className="text-xs mt-2.5 leading-relaxed max-w-md mx-auto lg:mx-0"
                  style={{ color: config.mutedColor }}
                >
                  {config.primaryCtaSublabel}
                </p>
              )}
            </div>

            {/* Minimalist Centered Social Icons */}
            {config.socials.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 mb-7">
                {config.socials.map((social) => (
                  <a
                    key={social.id}
                    href={normalizeExternalUrl(social.url)}
                    target={social.platform === 'email' ? undefined : '_blank'}
                    rel={social.platform === 'email' ? undefined : 'noopener noreferrer'}
                    onClick={() => onTrackEvent?.('social_click', social.label, social.id)}
                    aria-label={social.label}
                    title={social.label}
                    className={`w-11 h-11 inline-flex items-center justify-center rounded-full opacity-75 hover:opacity-100 active:scale-95 transition-all duration-150 vorp-focus ${
                      isLight ? 'hover:bg-black/[0.05]' : 'hover:bg-white/[0.07]'
                    }`}
                    style={{ color: config.textColor }}
                  >
                    <SocialIcon platform={social.platform} className="w-[19px] h-[19px] shrink-0" />
                  </a>
                ))}
              </div>
            )}

            {/* Credibility Metrics */}
            {config.metrics.length > 0 && (
              <div
                className={`pt-5 grid ${metricColsClass} gap-3 sm:gap-5`}
                style={{ borderTop: `1px solid ${borderColor}` }}
              >
                {config.metrics.slice(0, 3).map((metric) => (
                  <div key={metric.id} className="min-w-0">
                    <div
                      className={`font-semibold tabular-nums tracking-tight ${
                        isCompact ? 'text-lg' : 'text-lg sm:text-2xl'
                      }`}
                      style={{ fontFamily: 'var(--font-mono)', color: config.textColor }}
                    >
                      {metric.value}
                    </div>
                    <div
                      className="text-[11px] sm:text-xs mt-1 leading-snug"
                      style={{ color: config.mutedColor }}
                    >
                      {metric.label}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Customer Journey CTA Cards & Solutions */}
        <section
          aria-label="Soluções e links"
          className={`mx-auto px-4 sm:px-8 pt-8 sm:pt-10 ${isCompact ? 'max-w-full' : 'max-w-6xl'}`}
          style={{ borderTop: `1px solid ${borderColor}` }}
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5 sm:mb-6">
            <div>
              <h2
                className="text-lg sm:text-xl font-semibold tracking-tight"
                style={{ color: config.textColor }}
              >
                Como posso ajudar sua empresa
              </h2>
              <p className="text-xs sm:text-sm mt-0.5" style={{ color: config.mutedColor }}>
                Escolha o caminho mais direto para o seu momento.
              </p>
            </div>

            {/* Interactive Journey Filter Controls */}
            {categories.length > 2 && (
              <div
                className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 max-w-[calc(100%+2rem)] sm:max-w-full"
                role="tablist"
                aria-label="Filtrar por frente"
              >
                {categories.map((category) => {
                  const active = activeCategory === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveCategory(category)}
                      className={`min-h-[40px] sm:min-h-[36px] px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors vorp-focus ${radius.button}`}
                      style={{
                        backgroundColor: active ? config.accentColor : subtleBg,
                        color: active ? config.accentTextColor : config.mutedColor,
                      }}
                    >
                      {category}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Featured Visual CTA Cards */}
          {featuredLinks.length > 0 && (
            <div
              className={`grid gap-4 mb-4 sm:mb-5 ${
                isCompact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
              }`}
            >
              {featuredLinks.map((link) => (
                <FeaturedLinkCard
                  key={link.id}
                  link={link}
                  config={config}
                  borderColor={borderColor}
                  radius={radius}
                  isLight={isLight}
                  onClick={() => handleLinkClick(link)}
                />
              ))}
            </div>
          )}

          {/* Elevated Mobile-First CTA Rows */}
          {listLinks.length > 0 && (
            <div
              className={`grid gap-3 ${
                isCompact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'
              }`}
            >
              {listLinks.map((link) => (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => handleLinkClick(link)}
                  className={`group w-full min-h-[82px] text-left flex items-center gap-3.5 sm:gap-4 p-4 sm:p-5 transition-all duration-150 cursor-pointer hover:-translate-y-0.5 active:scale-[0.99] vorp-focus ${radius.card}`}
                  style={{
                    backgroundColor: config.surfaceColor,
                    border: `1px solid ${borderColor}`,
                  }}
                >
                  {link.imageUrl && (
                    <div
                      className={`w-16 h-16 sm:w-[72px] sm:h-[72px] overflow-hidden shrink-0 ${radius.media}`}
                      style={{
                        backgroundColor: subtleBg,
                        border: `1px solid ${borderColor}`,
                      }}
                    >
                      <img
                        src={link.imageUrl}
            style={link.imageUrl?.endsWith('/vorp-comercial.jpg') ? { objectPosition: '50% 36%' } : undefined}
                        alt={link.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                      />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <p
                      className="text-[11px] font-medium mb-0.5"
                      style={{ color: config.mutedColor }}
                    >
                      {link.category}
                    </p>
                    <h3
                      className="text-[15px] sm:text-base font-semibold tracking-tight leading-snug"
                      style={{ color: config.textColor }}
                    >
                      {link.title}
                    </h3>
                    {link.subtitle && (
                      <p
                        className="text-xs sm:text-[13px] mt-1 leading-relaxed line-clamp-2"
                        style={{ color: config.mutedColor }}
                      >
                        {link.subtitle}
                      </p>
                    )}
                  </div>

                  <div
                    className={`w-10 h-10 flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105 ${radius.button}`}
                    style={{
                      backgroundColor: hexWithAlpha(config.accentColor, isLight ? 0.1 : 0.14),
                      color: config.accentColor,
                    }}
                  >
                    {link.actionType === 'lead_form' ? (
                      <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                    ) : (
                      <ArrowUpRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}

          {filteredLinks.length === 0 && (
            <div
              className={`p-8 text-center ${radius.card}`}
              style={{ backgroundColor: config.surfaceColor, border: `1px solid ${borderColor}` }}
            >
              <p className="text-sm" style={{ color: config.mutedColor }}>
                Nenhum link ativo nesta categoria.
              </p>
            </div>
          )}

          {/* Direct Conversion Closing CTA Card */}
          <div
            className={`mt-7 sm:mt-8 p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-6 ${radius.card}`}
            style={{
              background: `linear-gradient(135deg, ${hexWithAlpha(
                config.accentColor,
                isLight ? 0.08 : 0.13
              )} 0%, ${config.surfaceColor} 65%)`,
              border: `1px solid ${borderColor}`,
            }}
          >
            <div className="max-w-md">
              <h3
                className="text-base sm:text-lg font-semibold tracking-tight mb-1"
                style={{ color: config.textColor }}
              >
                Quer conversar direto sobre crescimento comercial?
              </h3>
              <p className="text-xs sm:text-sm leading-relaxed" style={{ color: config.mutedColor }}>
                Envie o cenário da sua empresa e nosso time indica o próximo passo mais eficiente.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onTrackEvent?.('cta_click', 'Falar com especialista', 'closing-cta');
                onOpenLeadForm('Conversa com o time comercial');
              }}
              className={`w-full sm:w-auto min-h-[48px] px-5 py-3 inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all hover:opacity-92 active:scale-[0.985] vorp-focus ${radius.button}`}
              style={{
                background: config.themePreset === 'obsidian' && config.accentColor === '#FF772E' ? 'linear-gradient(175deg, #FF9C36, #F56320)' : config.accentColor,
                color: config.accentTextColor,
              }}
            >
              <span>Falar com especialista</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer
        className={`w-full ${showWhatsappFloating ? 'pb-16 sm:pb-0' : ''}`}
        style={{ borderTop: `1px solid ${borderColor}` }}
      >
        <div
          className={`mx-auto px-4 sm:px-8 py-6 flex items-center justify-center text-xs text-center ${
            isCompact ? 'max-w-full' : 'max-w-6xl'
          }`}
          style={{ color: config.mutedColor }}
        >
          <span>
            © {new Date().getFullYear()} {config.brandName}. Todos os direitos reservados.
          </span>
        </div>
      </footer>

      {/* Optional Floating WhatsApp Button */}
      {showWhatsappFloating && (
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleWhatsappClick}
          aria-label={config.whatsappLabel || 'Chamar no WhatsApp'}
          className={`${
            isPreview
              ? 'sticky float-right mr-4 mb-4 bottom-4'
              : 'fixed right-4 bottom-4 sm:right-5 sm:bottom-5'
          } z-40 min-h-[52px] min-w-[52px] px-3.5 sm:px-4 py-3 inline-flex items-center justify-center gap-2 text-sm font-semibold shadow-xl transition-transform duration-150 hover:scale-[1.03] active:scale-[0.98] rounded-full vorp-focus`}
          style={whatsappBtnStyle}
        >
          <MessageCircle className="w-5 h-5 shrink-0" />
          <span className={isCompact ? 'hidden' : 'hidden sm:inline whitespace-nowrap'}>
            {config.whatsappLabel || 'WhatsApp'}
          </span>
        </a>
      )}
    </div>
  );
}

interface FeaturedLinkCardProps {
  link: BioLinkItem;
  config: BioPageConfig;
  borderColor: string;
  radius: ReturnType<typeof getRadiusValues>;
  isLight: boolean;
  onClick: () => void;
}

function FeaturedLinkCard({
  link,
  config,
  borderColor,
  radius,
  isLight,
  onClick,
}: FeaturedLinkCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(link.imageUrl) && !imgFailed;
  const actionLabel = link.actionType === 'lead_form' ? 'Solicitar diagnóstico' : 'Acessar solução';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group text-left overflow-hidden flex flex-col h-full transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.99] cursor-pointer vorp-focus ${radius.card}`}
      style={{
        backgroundColor: config.surfaceColor,
        border: `1px solid ${borderColor}`,
      }}
    >
      {showImage ? (
        <div className="relative w-full aspect-[16/9] overflow-hidden shrink-0">
          <img
            src={link.imageUrl}
            style={link.imageUrl?.endsWith('/vorp-comercial.jpg') ? { objectPosition: '50% 36%' } : undefined}
            alt={link.title}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(180deg, transparent 35%, ${hexWithAlpha(
                config.surfaceColor,
                0.55
              )} 78%, ${config.surfaceColor} 100%)`,
            }}
          />
        </div>
      ) : null}

      <div className={`p-4 sm:p-5 flex flex-col flex-1 w-full ${showImage ? '-mt-2 relative z-10' : ''}`}>
        <span className="text-[11px] font-medium mb-1" style={{ color: config.mutedColor }}>
          {link.category}
        </span>

        <h3
          className="text-base sm:text-[17px] font-semibold tracking-tight leading-snug mb-1.5"
          style={{ color: config.textColor }}
        >
          {link.title}
        </h3>

        {link.subtitle && (
          <p
            className="text-xs sm:text-[13px] leading-relaxed mb-4"
            style={{ color: config.mutedColor }}
          >
            {link.subtitle}
          </p>
        )}

        <div
          className="mt-auto pt-3 flex items-center justify-between gap-3 w-full"
          style={{ borderTop: `1px solid ${borderColor}` }}
        >
          <span className="text-xs font-semibold" style={{ color: config.textColor }}>
            {actionLabel}
          </span>
          <span
            className={`w-8 h-8 flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105 ${radius.button}`}
            style={{
              backgroundColor: hexWithAlpha(config.accentColor, isLight ? 0.1 : 0.16),
              color: config.accentColor,
            }}
          >
            {link.actionType === 'lead_form' ? (
              <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5" />
            ) : (
              <ArrowUpRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            )}
          </span>
        </div>
      </div>
    </button>
  );
}
