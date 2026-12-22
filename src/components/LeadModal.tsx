import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowRight, CheckCircle2, MessageCircle, X } from 'lucide-react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { buildWhatsappUrl, clampStr, getContrastBorder, getRadiusValues, getUtmParams, isLightColor } from '../lib/validation';
import { LIMITS, REVENUE_RANGES } from '../types';
import type { BioPageConfig, LeadItem, RevenueRange } from '../types';

interface LeadModalProps {
  open: boolean;
  onClose: () => void;
  config: BioPageConfig;
  initialInterest?: string;
  onLocalLeadCreated?: (lead: LeadItem) => void;
  isDemoPreview?: boolean;
}

export function LeadModal({
  open,
  onClose,
  config,
  initialInterest = 'Diagnóstico comercial',
  onLocalLeadCreated,
  isDemoPreview = false,
}: LeadModalProps) {
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [company, setCompany] = useState('');
  const [revenueRange, setRevenueRange] = useState<RevenueRange>(REVENUE_RANGES[1]);
  const [challenge, setChallenge] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) {
      setErrorMsg('');
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const radius = getRadiusValues(config.radiusStyle);
  const borderColor = getContrastBorder(config.surfaceColor);
  const isLight = isLightColor(config.surfaceColor);
  const inputBg = isLight ? 'rgba(15, 23, 42, 0.03)' : 'rgba(255, 255, 255, 0.04)';

  const resetAndClose = () => {
    setSubmitted(false);
    setName('');
    setContact('');
    setCompany('');
    setChallenge('');
    setErrorMsg('');
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = clampStr(name, LIMITS.leadName);
    const cleanContact = clampStr(contact, LIMITS.leadContact);
    const cleanCompany = clampStr(company, LIMITS.leadCompany);
    const cleanChallenge = clampStr(challenge, LIMITS.leadChallenge);

    if (cleanName.length < 2) {
      setErrorMsg('Informe seu nome completo.');
      return;
    }
    if (cleanContact.length < 5) {
      setErrorMsg('Informe um WhatsApp ou e-mail válido.');
      return;
    }
    if (!cleanCompany) {
      setErrorMsg('Informe o nome da sua empresa.');
      return;
    }

    const utm = getUtmParams();
    setSubmitting(true);

    try {
      if (isDemoPreview) {
        onLocalLeadCreated?.({
          id: `demo-${Date.now()}`,
          name: cleanName,
          contact: cleanContact,
          company: cleanCompany,
          revenueRange,
          challenge: cleanChallenge,
          interest: clampStr(initialInterest, LIMITS.leadInterest),
          status: 'new',
          utmSource: utm.utmSource,
          utmMedium: utm.utmMedium,
          utmContent: utm.utmContent,
          createdAt: { seconds: Math.floor(Date.now() / 1000), nanoseconds: 0 },
        });
        setSubmitted(true);
        return;
      }

      const payload = {
        name: cleanName,
        contact: cleanContact,
        company: cleanCompany,
        revenueRange,
        challenge: cleanChallenge,
        interest: clampStr(initialInterest, LIMITS.leadInterest),
        status: 'new' as const,
        utmSource: utm.utmSource,
        utmMedium: utm.utmMedium,
        utmContent: utm.utmContent,
        createdAt: serverTimestamp(),
      };

      await addDoc(collection(db, 'leads'), payload);
      setSubmitted(true);
    } catch (error) {
      console.error('Erro ao salvar lead:', error);
      setErrorMsg('Não foi possível enviar agora. Tente novamente em instantes.');
      try {
        handleFirestoreError(error, OperationType.CREATE, 'leads');
      } catch {
        // Already logged structured error context
      }
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappFollowup = buildWhatsappUrl(
    config.whatsappNumber,
    `Olá! Sou ${name || 'cliente'}, da empresa ${company || ''}. Acabei de solicitar um contato pelo link da bio sobre: ${initialInterest}.`
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lead-modal-title"
    >
      <div
        className="absolute inset-0 bg-black/65 backdrop-blur-xs"
        onClick={resetAndClose}
        aria-hidden="true"
      />
      <div
        className={`relative w-full sm:max-w-lg max-h-[92vh] overflow-y-auto px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-8 ${radius.card} rounded-b-none sm:${radius.card} shadow-2xl transition-transform`}
        style={{
          backgroundColor: config.surfaceColor,
          color: config.textColor,
          border: `1px solid ${borderColor}`,
        }}
      >
        <div
          aria-hidden="true"
          className="w-10 h-1 rounded-full mx-auto mb-4 sm:hidden opacity-30"
          style={{ backgroundColor: config.mutedColor }}
        />
        <div className="flex items-start justify-between gap-4 mb-6">
          <div>
            <p className="text-xs mb-1.5" style={{ color: config.mutedColor }}>
              {initialInterest}
            </p>
            <h2
              id="lead-modal-title"
              className="text-xl sm:text-2xl font-semibold tracking-tight leading-snug"
            >
              {submitted ? 'Solicitação recebida' : 'Conte rápido sobre sua operação'}
            </h2>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Fechar janela"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:opacity-80 transition-opacity cursor-pointer shrink-0 vorp-focus"
            style={{ color: config.mutedColor, backgroundColor: inputBg }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {submitted ? (
          <div className="space-y-6">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 shrink-0 mt-0.5" style={{ color: config.accentColor }} />
              <p className="text-sm leading-relaxed" style={{ color: config.mutedColor }}>
                Obrigado, <span style={{ color: config.textColor }}>{name}</span>. Nossa equipe comercial recebeu os dados da{' '}
                <span style={{ color: config.textColor }}>{company}</span> e entrará em contato em breve pelo canal informado.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              {whatsappFollowup && (
                <a
                  href={whatsappFollowup}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`flex-1 min-h-[46px] px-5 py-3 flex items-center justify-center gap-2 text-sm font-medium ${radius.button} transition-opacity hover:opacity-90`}
                  style={{ backgroundColor: config.accentColor, color: config.accentTextColor }}
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span className="whitespace-nowrap">Continuar no WhatsApp</span>
                </a>
              )}
              <button
                type="button"
                onClick={resetAndClose}
                className={`min-h-[46px] px-5 py-3 text-sm font-medium ${radius.button} cursor-pointer transition-opacity hover:opacity-80`}
                style={{
                  border: `1px solid ${borderColor}`,
                  color: config.textColor,
                  flex: whatsappFollowup ? undefined : 1,
                }}
              >
                Voltar para a bio
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="lead-name" className="block text-xs font-medium mb-1.5" style={{ color: config.mutedColor }}>
                  Seu nome
                </label>
                <input
                  id="lead-name"
                  type="text"
                  required
                  maxLength={LIMITS.leadName}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex.: Mariana Souza"
                  className={`w-full min-h-[44px] px-3.5 py-2.5 text-sm ${radius.button} vorp-focus`}
                  style={{
                    backgroundColor: inputBg,
                    border: `1px solid ${borderColor}`,
                    color: config.textColor,
                  }}
                />
              </div>

              <div>
                <label htmlFor="lead-company" className="block text-xs font-medium mb-1.5" style={{ color: config.mutedColor }}>
                  Empresa
                </label>
                <input
                  id="lead-company"
                  type="text"
                  required
                  maxLength={LIMITS.leadCompany}
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Nome da empresa"
                  className={`w-full min-h-[44px] px-3.5 py-2.5 text-sm ${radius.button} vorp-focus`}
                  style={{
                    backgroundColor: inputBg,
                    border: `1px solid ${borderColor}`,
                    color: config.textColor,
                  }}
                />
              </div>
            </div>

            <div>
              <label htmlFor="lead-contact" className="block text-xs font-medium mb-1.5" style={{ color: config.mutedColor }}>
                WhatsApp ou e-mail corporativo
              </label>
              <input
                id="lead-contact"
                type="text"
                required
                maxLength={LIMITS.leadContact}
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="(85) 99999-9999 ou nome@empresa.com"
                className={`w-full min-h-[44px] px-3.5 py-2.5 text-sm ${radius.button} vorp-focus`}
                style={{
                  backgroundColor: inputBg,
                  border: `1px solid ${borderColor}`,
                  color: config.textColor,
                }}
              />
            </div>

            <div>
              <label htmlFor="lead-revenue" className="block text-xs font-medium mb-1.5" style={{ color: config.mutedColor }}>
                Faturamento mensal atual
              </label>
              <select
                id="lead-revenue"
                value={revenueRange}
                onChange={(e) => setRevenueRange(e.target.value as RevenueRange)}
                className={`w-full min-h-[44px] px-3.5 py-2.5 text-sm ${radius.button} vorp-focus cursor-pointer`}
                style={{
                  backgroundColor: config.surfaceColor,
                  border: `1px solid ${borderColor}`,
                  color: config.textColor,
                }}
              >
                {REVENUE_RANGES.map((range) => (
                  <option key={range} value={range}>
                    {range}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="lead-challenge" className="block text-xs font-medium mb-1.5" style={{ color: config.mutedColor }}>
                Principal gargalo hoje (opcional)
              </label>
              <textarea
                id="lead-challenge"
                rows={3}
                maxLength={LIMITS.leadChallenge}
                value={challenge}
                onChange={(e) => setChallenge(e.target.value)}
                placeholder="Ex.: previsibilidade de vendas, contratação de closers, estruturação de CRM..."
                className={`w-full px-3.5 py-2.5 text-sm ${radius.button} resize-none vorp-focus`}
                style={{
                  backgroundColor: inputBg,
                  border: `1px solid ${borderColor}`,
                  color: config.textColor,
                }}
              />
            </div>

            {errorMsg && (
              <p className="text-xs font-medium text-rose-400" role="alert">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className={`w-full min-h-[48px] px-5 py-3 flex items-center justify-center gap-2 text-sm font-semibold ${radius.button} transition-all active:scale-[0.99] cursor-pointer disabled:opacity-60 vorp-focus`}
              style={{ backgroundColor: config.accentColor, color: config.accentTextColor }}
            >
              <span>{submitting ? 'Enviando...' : 'Solicitar contato'}</span>
              {!submitting && <ArrowRight className="w-4 h-4 shrink-0" />}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
