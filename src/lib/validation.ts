import { getLeadContacts, normalizeLeadForm } from './leadForm';
import { DATA_IMAGE_REGEX, HEX_COLOR_REGEX, LIMITS, VALID_ID_REGEX } from '../types';
import type { BioLinkItem, BioPageConfig, LeadItem, RadiusStyle } from '../types';

export function isValidHex(color: string): boolean {
  return HEX_COLOR_REGEX.test(color.trim());
}

export function isSafeUrl(raw: string): boolean {
  const val = raw.trim();
  if (!val) return true;
  if (val.length > LIMITS.url) return false;
  return (
    val.startsWith('https://') ||
    val.startsWith('http://') ||
    val.startsWith('mailto:') ||
    val.startsWith('tel:') ||
    val.startsWith('/src/assets/images/')
  );
}

export function isSafeImageValue(raw: string, maxLen: number): boolean {
  const val = raw.trim();
  if (!val) return true;
  if (val.length > maxLen) return false;
  return (
    val.startsWith('https://') ||
    val.startsWith('http://') ||
    val.startsWith('/src/assets/images/') ||
    DATA_IMAGE_REGEX.test(val)
  );
}

export function normalizeExternalUrl(raw: string): string {
  const val = raw.trim();
  if (!val) return '';
  if (
    val.startsWith('https://') ||
    val.startsWith('http://') ||
    val.startsWith('mailto:') ||
    val.startsWith('tel:') ||
    val.startsWith('/src/assets/images/') ||
    val.startsWith('#')
  ) {
    return val;
  }
  return `https://${val}`;
}

export function sanitizeId(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  if (cleaned && VALID_ID_REGEX.test(cleaned)) return cleaned;
  return `link-${Date.now()}`;
}

export function clampStr(val: string, max: number): string {
  return val.trim().slice(0, max);
}

export function getRadiusValues(style: RadiusStyle) {
  switch (style) {
    case 'sharp':
      return { card: 'rounded-sm', button: 'rounded-sm', avatar: 'rounded-md', media: 'rounded-sm' };
    case 'soft':
      return { card: 'rounded-3xl', button: 'rounded-2xl', avatar: 'rounded-full', media: 'rounded-2xl' };
    case 'balanced':
    default:
      return { card: 'rounded-xl', button: 'rounded-lg', avatar: 'rounded-2xl', media: 'rounded-lg' };
  }
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  if (!isValidHex(hex)) return null;
  const clean = hex.slice(1);
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

export function hexWithAlpha(hex: string, alpha: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return `rgba(37, 211, 102, ${alpha})`;
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}

export function isLightColor(hex: string): boolean {
  const rgb = hexToRgb(hex);
  if (!rgb) return false;
  const luminance = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
  return luminance > 0.6;
}

export function getContrastBorder(bgHex: string): string {
  return isLightColor(bgHex) ? 'rgba(15, 23, 42, 0.10)' : 'rgba(255, 255, 255, 0.09)';
}

export function getSubtleSurface(bgHex: string): string {
  return isLightColor(bgHex) ? 'rgba(15, 23, 42, 0.04)' : 'rgba(255, 255, 255, 0.04)';
}

export function sanitizePageForSave(config: BioPageConfig, uid: string) {
  return {
    displayName: clampStr(config.displayName, LIMITS.displayName) || 'Grupo Vorp',
    role: clampStr(config.role, LIMITS.role) || 'CEO',
    location: clampStr(config.location, LIMITS.location),
    headline: clampStr(config.headline, LIMITS.headline) || 'Grupo Vorp',
    bio: clampStr(config.bio, LIMITS.bio),
    avatarUrl: isSafeImageValue(config.avatarUrl, LIMITS.avatarData) ? config.avatarUrl.trim() : '',
    coverUrl: isSafeImageValue(config.coverUrl, LIMITS.coverData) ? config.coverUrl.trim() : '',
    logoUrl: isSafeImageValue(config.logoUrl, LIMITS.logoData) ? config.logoUrl.trim() : '',
    brandName: clampStr(config.brandName, LIMITS.brandName) || 'Grupo Vorp',
    showVerifiedBadge: Boolean(config.showVerifiedBadge),
    themePreset: config.themePreset,
    bgColor: isValidHex(config.bgColor) ? config.bgColor : '#0A0D12',
    surfaceColor: isValidHex(config.surfaceColor) ? config.surfaceColor : '#121720',
    textColor: isValidHex(config.textColor) ? config.textColor : '#F3F5F8',
    mutedColor: isValidHex(config.mutedColor) ? config.mutedColor : '#94A3B8',
    accentColor: isValidHex(config.accentColor) ? config.accentColor : '#2563EB',
    accentTextColor: isValidHex(config.accentTextColor) ? config.accentTextColor : '#FFFFFF',
    radiusStyle: config.radiusStyle,
    primaryCtaLabel: clampStr(config.primaryCtaLabel, LIMITS.ctaLabel) || 'Falar com o time',
    primaryCtaSublabel: clampStr(config.primaryCtaSublabel, LIMITS.ctaSublabel),
    primaryCtaMode: config.primaryCtaMode,
    primaryCtaUrl: isSafeUrl(config.primaryCtaUrl) ? normalizeExternalUrl(config.primaryCtaUrl) : '',
    whatsappNumber: config.whatsappNumber.replace(/\D/g, '').slice(0, LIMITS.whatsappNumber),
    whatsappEnabled: Boolean(config.whatsappEnabled),
    whatsappLabel: clampStr(config.whatsappLabel, LIMITS.whatsappLabel) || 'Chamar no WhatsApp',
    whatsappMessage: clampStr(config.whatsappMessage, LIMITS.whatsappMessage),
    whatsappStyle: config.whatsappStyle,
    whatsappColor: isValidHex(config.whatsappColor) ? config.whatsappColor : '#25D366',
    whatsappTextColor: isValidHex(config.whatsappTextColor) ? config.whatsappTextColor : '#052E16',
    whatsappPosition: config.whatsappPosition,
    heroEyebrow: clampStr(config.heroEyebrow, LIMITS.heroEyebrow),
    heroTopLine: clampStr(config.heroTopLine, LIMITS.heroTopLine),
    heroHighlight: clampStr(config.heroHighlight, LIMITS.heroHighlight),
    heroBottomLine: clampStr(config.heroBottomLine, LIMITS.heroBottomLine),
    heroHandle: clampStr(config.heroHandle, LIMITS.heroHandle),
    heroPhotoMode: (config.heroPhotoMode === 'cutout' ? 'cutout' : 'blend') as 'cutout' | 'blend',
    heroPosition: (config.heroPosition === 'center' || config.heroPosition === 'bottom'
      ? config.heroPosition
      : 'top') as 'top' | 'center' | 'bottom',
    heroImageUrl: isSafeImageValue(config.heroImageUrl, LIMITS.heroImageData) ? config.heroImageUrl.trim() : '',
    heroPosX: Number.isFinite(config.heroPosX) ? Math.min(100, Math.max(0, Math.round(config.heroPosX * 10) / 10)) : 50,
    heroPosY: Number.isFinite(config.heroPosY) ? Math.min(100, Math.max(0, Math.round(config.heroPosY * 10) / 10)) : 0,
    heroZoom: Number.isFinite(config.heroZoom) ? Math.min(2.5, Math.max(1, Math.round(config.heroZoom * 100) / 100)) : 1,
    leadForm: normalizeLeadForm(config.leadForm),
    metrics: config.metrics.slice(0, LIMITS.maxMetrics).map((m, idx) => ({
      id: sanitizeId(m.id || `m-${idx}`),
      value: clampStr(m.value, 24),
      label: clampStr(m.label, 48),
    })),
    socials: config.socials
      .slice(0, LIMITS.maxSocials)
      .filter((s) => s.url.trim().length > 0 && isSafeUrl(normalizeExternalUrl(s.url)))
      .map((s, idx) => ({
        id: sanitizeId(s.id || `s-${idx}`),
        platform: s.platform,
        label: clampStr(s.label, 40),
        url: normalizeExternalUrl(s.url).slice(0, LIMITS.url),
      })),
    updatedBy: uid,
  };
}

export function sanitizeLinkForSave(link: BioLinkItem, pageId: string, order: number) {
  const normalizedUrl =
    link.actionType === 'lead_form'
      ? '#diagnostico'
      : normalizeExternalUrl(link.url) || 'https://www.grupovorp.com';
  return {
    pageId,
    title: clampStr(link.title, LIMITS.linkTitle) || 'Link',
    subtitle: clampStr(link.subtitle, LIMITS.linkSubtitle),
    category: link.category,
    url: normalizedUrl.slice(0, LIMITS.url),
    actionType: link.actionType,
    imageUrl: isSafeImageValue(link.imageUrl, LIMITS.cardImageData) ? link.imageUrl.trim() : '',
    isFeatured: Boolean(link.isFeatured),
    isActive: Boolean(link.isActive),
    order,
  };
}

export function buildWhatsappUrl(phoneDigits: string, message: string): string {
  const digits = phoneDigits.replace(/\D/g, '');
  if (!digits) return '';
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function getUtmParams() {
  if (typeof window === 'undefined') {
    return { utmSource: '', utmMedium: '', utmContent: '' };
  }
  const params = new URLSearchParams(window.location.search);
  return {
    utmSource: clampStr(params.get('utm_source') || 'direto', LIMITS.utmSource),
    utmMedium: clampStr(params.get('utm_medium') || '', LIMITS.utmMedium),
    utmContent: clampStr(params.get('utm_content') || '', LIMITS.utmContent),
  };
}

export function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

export function exportLeadsToCsv(leads: LeadItem[]) {
  const headers = ['Data', 'Nome', 'WhatsApp', 'E-mail', 'Contato anterior', 'Empresa', 'Faturamento', 'Interesse', 'Desafio', 'Status', 'Origem UTM'];
  const escape = (v: string) => `"${(v || '').replace(/"/g, '""')}"`;
  const rows = leads.map((lead) => {
    const date = lead.createdAt?.seconds
      ? new Date(lead.createdAt.seconds * 1000).toLocaleString('pt-BR')
      : '';
    const contacts = getLeadContacts(lead);
    return [
      escape(date),
      escape(lead.name),
      escape(contacts.whatsapp),
      escape(contacts.email),
      escape(contacts.legacy),
      escape(lead.company),
      escape(lead.revenueRange),
      escape(lead.interest),
      escape(lead.challenge),
      escape(lead.status),
      escape(lead.utmSource),
    ].join(',');
  });
  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `leads-grupo-vorp-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
