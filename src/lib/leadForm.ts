import { REVENUE_RANGES } from '../types';
import type { LeadFormConfig, LeadItem } from '../types';

export const DEFAULT_LEAD_FORM: LeadFormConfig = {
  eyebrow: "",
  title: "Conte rápido sobre sua operação",
  nameLabel: "Seu nome",
  namePlaceholder: "Ex.: Mariana Souza",
  companyLabel: "Empresa",
  companyPlaceholder: "Nome da empresa",
  whatsappLabel: "WhatsApp",
  whatsappPlaceholder: "(85) 99999-9999",
  emailLabel: "E-mail corporativo",
  emailPlaceholder: "nome@empresa.com",
  revenueLabel: "Em média, qual o faturamento mensal da sua empresa?",
  revenuePlaceholder: "Selecione uma opção",
  challengeLabel: "Principal gargalo hoje",
  challengePlaceholder: "Ex.: previsibilidade de vendas, contratação de closers, estruturação de CRM...",
  challengeRequired: false,
  submitLabel: "Solicitar contato",
  successTitle: "Solicitação recebida",
  successMessage: "Nossa equipe comercial recebeu seus dados e entrará em contato em breve.",
  successWhatsappLabel: "Continuar no WhatsApp",
  successBackLabel: "Voltar para a bio",
  revenueOptions: [...REVENUE_RANGES],
};

export function normalizeLeadForm(raw: unknown): LeadFormConfig {
  const data = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
  const result = { ...DEFAULT_LEAD_FORM, revenueOptions: [...REVENUE_RANGES] as string[] };
  for (const key of Object.keys(DEFAULT_LEAD_FORM) as (keyof LeadFormConfig)[]) {
    if (key === 'revenueOptions' || key === 'challengeRequired') continue;
    const value = data[key];
    if (typeof value === 'string') {
      const clean = value.trim().slice(0, key === 'successMessage' || key === 'challengePlaceholder' ? 500 : 160);
      if (clean || key === 'eyebrow') result[key] = clean;
    }
  }
  if (typeof data.challengeRequired === 'boolean') result.challengeRequired = data.challengeRequired;
  if (Array.isArray(data.revenueOptions)) {
    const options = [...new Set(data.revenueOptions.filter((v): v is string => typeof v === 'string').map(v => v.trim().slice(0, 100)).filter(Boolean))].slice(0, 20);
    if (options.length) result.revenueOptions = options;
  }
  return result;
}

export function normalizeWhatsapp(raw: string): string {
  return raw.replace(/\D/g, '');
}

export function isValidWhatsapp(raw: string): boolean {
  return /^[+()0-9.\s-]+$/.test(raw) && /^[0-9]{10,15}$/.test(normalizeWhatsapp(raw));
}

export function isValidLeadEmail(raw: string): boolean {
  return raw.length <= 120 && /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(raw);
}

export function getLeadContacts(lead: LeadItem) {
  const legacy = lead.contact || '';
  return {
    whatsapp: lead.whatsapp || (legacy && isValidWhatsapp(legacy) && !legacy.includes('@') ? legacy : ''),
    email: lead.email || (isValidLeadEmail(legacy) ? legacy : ''),
    legacy: !lead.whatsapp && !lead.email && !isValidLeadEmail(legacy) && !(isValidWhatsapp(legacy) && !legacy.includes('@')) ? legacy : '',
  };
}
