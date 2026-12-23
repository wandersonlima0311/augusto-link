export type ThemePresetId = 'obsidian' | 'navy' | 'emerald' | 'editorial';
export type RadiusStyle = 'sharp' | 'balanced' | 'soft';
export type PrimaryCtaMode = 'lead_form' | 'url';
export type WhatsappButtonStyle = 'solid' | 'outline' | 'soft';
export type WhatsappButtonPosition = 'inline' | 'below' | 'floating';
export type HeroPhotoMode = 'blend' | 'cutout';
export type HeroPosition = 'top' | 'center' | 'bottom';
export type AnalyticsEventType =
  | 'page_view'
  | 'cta_click'
  | 'whatsapp_click'
  | 'link_click'
  | 'social_click';
export type LinkCategory =
  | 'Diagnóstico'
  | 'Escala'
  | 'Talentos'
  | 'Ventures'
  | 'Conteúdo'
  | 'Contato';
export type SocialPlatform = 'instagram' | 'linkedin' | 'youtube' | 'whatsapp' | 'website' | 'email';
export type LeadStatus = 'new' | 'contacted' | 'qualified' | 'archived';

export const REVENUE_RANGES = [
  "Abaixo de 30 mil",
  "Entre 30 e 100 mil",
  "Entre 100 e 200 mil",
  "Entre 200 e 400 mil",
  "Entre 400 mil e 1 milhão",
  "Entre 1 e 5 milhões",
  "Entre 5 e 20 milhões",
  "Entre 20 e 50 milhões",
  "Acima de 50 milhões"
] as const;

export type RevenueRange = string;

export interface LeadFormConfig {
  eyebrow: string;
  title: string;
  nameLabel: string;
  namePlaceholder: string;
  companyLabel: string;
  companyPlaceholder: string;
  whatsappLabel: string;
  whatsappPlaceholder: string;
  emailLabel: string;
  emailPlaceholder: string;
  revenueLabel: string;
  revenuePlaceholder: string;
  revenueOptions: string[];
  challengeLabel: string;
  challengePlaceholder: string;
  challengeRequired: boolean;
  submitLabel: string;
  successTitle: string;
  successMessage: string;
  successWhatsappLabel: string;
  successBackLabel: string;
}

export const LINK_CATEGORIES: LinkCategory[] = [
  'Diagnóstico',
  'Escala',
  'Talentos',
  'Ventures',
  'Conteúdo',
  'Contato',
];

export const LIMITS = {
  displayName: 80,
  role: 100,
  location: 80,
  headline: 160,
  bio: 400,
  brandName: 60,
  url: 500,
  avatarData: 100000,
  coverData: 240000,
  logoData: 100000,
  cardImageData: 160000,
  heroImageData: 240000,
  heroEyebrow: 50,
  heroTopLine: 60,
  heroHighlight: 60,
  heroBottomLine: 60,
  heroHandle: 50,
  ctaLabel: 60,
  ctaSublabel: 120,
  whatsappNumber: 24,
  whatsappLabel: 60,
  whatsappMessage: 300,
  maxMetrics: 4,
  maxSocials: 8,
  linkTitle: 80,
  linkSubtitle: 160,
  leadName: 100,
  leadContact: 120,
  leadCompany: 120,
  leadChallenge: 500,
  leadInterest: 80,
  analyticsLabel: 100,
  utmSource: 80,
  utmMedium: 80,
  utmContent: 120,
} as const;

export const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;
export const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
export const DATA_IMAGE_REGEX = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

export interface MetricItem {
  id: string;
  value: string;
  label: string;
}

export interface SocialItem {
  id: string;
  platform: SocialPlatform;
  label: string;
  url: string;
}

export interface BioPageConfig {
  displayName: string;
  role: string;
  location: string;
  headline: string;
  bio: string;
  avatarUrl: string;
  coverUrl: string;
  logoUrl: string;
  brandName: string;
  showVerifiedBadge: boolean;
  themePreset: ThemePresetId;
  bgColor: string;
  surfaceColor: string;
  textColor: string;
  mutedColor: string;
  accentColor: string;
  accentTextColor: string;
  radiusStyle: RadiusStyle;
  primaryCtaLabel: string;
  primaryCtaSublabel: string;
  primaryCtaMode: PrimaryCtaMode;
  primaryCtaUrl: string;
  whatsappNumber: string;
  whatsappEnabled: boolean;
  whatsappLabel: string;
  whatsappMessage: string;
  whatsappStyle: WhatsappButtonStyle;
  whatsappColor: string;
  whatsappTextColor: string;
  whatsappPosition: WhatsappButtonPosition;
  heroEyebrow: string;
  heroTopLine: string;
  heroHighlight: string;
  heroBottomLine: string;
  heroHandle: string;
  heroPhotoMode: HeroPhotoMode;
  heroPosition: HeroPosition;
  heroImageUrl: string;
  heroPosX: number;
  heroPosY: number;
  heroZoom: number;
  leadForm: LeadFormConfig;
  metrics: MetricItem[];
  socials: SocialItem[];
  updatedAt?: unknown;
  updatedBy?: string;
}

export interface BioLinkItem {
  id: string;
  pageId: string;
  title: string;
  subtitle: string;
  category: LinkCategory;
  url: string;
  actionType: PrimaryCtaMode;
  imageUrl: string;
  isFeatured: boolean;
  isActive: boolean;
  order: number;
  updatedAt?: unknown;
}

export interface LeadItem {
  id: string;
  name: string;
  contact?: string; // Legacy combined contact
  whatsapp?: string;
  email?: string;
  company: string;
  revenueRange: RevenueRange;
  challenge: string;
  interest: string;
  status: LeadStatus;
  utmSource: string;
  utmMedium: string;
  utmContent: string;
  createdAt?: { seconds: number; nanoseconds: number } | null;
  updatedAt?: { seconds: number; nanoseconds: number } | null;
}

export interface AnalyticsEventItem {
  id: string;
  type: AnalyticsEventType;
  label: string;
  targetId?: string;
  utmSource: string;
  utmMedium?: string;
  createdAt?: { seconds: number; nanoseconds: number } | null;
}

export interface ThemePreset {
  id: ThemePresetId;
  name: string;
  description: string;
  bgColor: string;
  surfaceColor: string;
  textColor: string;
  mutedColor: string;
  accentColor: string;
  accentTextColor: string;
}
