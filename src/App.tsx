import { useCallback, useEffect, useState } from 'react';
import {
  onIdTokenChanged,
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { ArrowLeft, Lock, ShieldCheck } from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './lib/firebase';
import { trackEvent } from './lib/analytics';
import { getUtmParams, sanitizeLinkForSave, sanitizePageForSave } from './lib/validation';
import { VORP_COLORS, DEFAULT_LINKS, DEFAULT_PAGE_CONFIG, PAGE_ID } from './data/defaults';
import { normalizeLeadForm } from './lib/leadForm';
import { isAuthorizedGoogleAccount } from './lib/adminAccess';
import { BioView } from './components/BioView';
import { LeadModal } from './components/LeadModal';
import { AdminPanel } from './components/AdminPanel';
import { ErrorBoundary } from './components/ErrorBoundary';
import { VorpLogo } from './components/VorpLogo';
import type { AnalyticsEventItem, AnalyticsEventType, BioLinkItem, BioPageConfig, LeadItem } from './types';

function mergePageConfig(raw: Record<string, unknown>): BioPageConfig {
  const legacyPosY =
    raw.heroPosition === 'bottom' ? 100 : raw.heroPosition === 'center' ? 50 : 0;
  return {
    ...DEFAULT_PAGE_CONFIG,
    ...raw,
    ...(raw.themePreset === 'obsidian' && raw.accentColor === '#2563EB' && raw.bgColor === '#0A0D12' ? VORP_COLORS : {}),
    heroPosX: typeof raw.heroPosX === 'number' ? raw.heroPosX : DEFAULT_PAGE_CONFIG.heroPosX,
    heroPosY: typeof raw.heroPosY === 'number' ? raw.heroPosY : legacyPosY,
    heroZoom: typeof raw.heroZoom === 'number' ? raw.heroZoom : DEFAULT_PAGE_CONFIG.heroZoom,
    leadForm: normalizeLeadForm(raw.leadForm),
    metrics: Array.isArray(raw.metrics) ? (raw.metrics as BioPageConfig['metrics']) : DEFAULT_PAGE_CONFIG.metrics,
    socials: Array.isArray(raw.socials) ? (raw.socials as BioPageConfig['socials']) : DEFAULT_PAGE_CONFIG.socials,
  };
}

const ADMIN_PATH = '/gerenciar-pagina';
const PRODUCTION_ADMIN_URL = 'https://augusto-linkbio.vercel.app/gerenciar-pagina';
const PRODUCTION_AUTH_HOSTS = new Set(['augusto-linkbio.vercel.app', 'bioaugusto.grupovorp.com']);
const REDIRECT_PENDING_KEY = 'vorp-google-redirect-pending';

function getAuthErrorCode(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string') {
    return /^auth\/[a-z0-9-]+$/.test(error.code) ? error.code : 'auth/unknown';
  }
  return 'auth/unknown';
}

function googleLoginMessage(error: unknown): string {
  const code = getAuthErrorCode(error);
  const messages: Record<string, string> = {
    'auth/popup-blocked': 'Seu navegador bloqueou a janela do Google. Abra o painel em uma aba normal ou tente entrar sem pop-up.',
    'auth/popup-closed-by-user': 'A janela do Google foi fechada antes de concluir o login. Tente novamente ou use a opção sem pop-up.',
    'auth/cancelled-popup-request': 'O login anterior foi interrompido. Faça uma tentativa por vez.',
    'auth/unauthorized-domain': 'O domínio desta página não está autorizado pelo Google/Firebase. Use o endereço oficial do painel.',
    'auth/web-storage-unsupported': 'O navegador impediu o armazenamento necessário para o login. Abra o painel em uma aba normal.',
    'auth/network-request-failed': 'Não foi possível conectar ao Google. Verifique sua conexão e tente novamente.',
    'auth/operation-not-allowed': 'O login Google não está disponível no projeto de autenticação. Informe este código ao administrador.',
    'auth/user-disabled': 'Esta conta foi desativada no serviço de autenticação. Informe este código ao administrador.',
    'auth/account-exists-with-different-credential': 'Este e-mail já possui outro método de autenticação. Informe este código ao administrador.',
    'auth/invalid-credential': 'O Google não confirmou a credencial de acesso. Tente selecionar novamente sua conta corporativa.',
    'auth/too-many-requests': 'O Google limitou temporariamente as tentativas de login. Aguarde alguns minutos antes de tentar novamente.',
    'auth/redirect-no-result': 'O Google retornou sem concluir o login. Abra o painel em uma aba normal e use a opção principal.',
  };
  return `${messages[code] || 'Não foi possível concluir o login Google. Abra o painel em uma aba normal e tente novamente.'} (${code})`;
}

function markRedirectPending(pending: boolean) {
  try {
    if (pending) window.sessionStorage.setItem(REDIRECT_PENDING_KEY, '1');
    else window.sessionStorage.removeItem(REDIRECT_PENDING_KEY);
  } catch { /* Browser storage can be disabled; Firebase reports the auth failure. */ }
}

function hasPendingRedirect(): boolean {
  try { return window.sessionStorage.getItem(REDIRECT_PENDING_KEY) === '1'; }
  catch { return false; }
}

// Reuse the result across development StrictMode mounts.
let redirectResultPromise: ReturnType<typeof getRedirectResult> | null = null;
function resolveGoogleRedirect() {
  redirectResultPromise ??= getRedirectResult(auth);
  return redirectResultPromise;
}

function resolveViewFromLocation(): 'public' | 'admin' {
  if (typeof window === 'undefined') return 'public';
  const normalizedPath = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  if (normalizedPath === ADMIN_PATH || window.location.search.includes('admin=1')) {
    return 'admin';
  }
  return 'public';
}

function AppContent() {
  const [view, setView] = useState<'public' | 'admin'>(resolveViewFromLocation);

  const navigateTo = useCallback((nextView: 'public' | 'admin') => {
    if (typeof window !== 'undefined') {
      const targetPath = nextView === 'admin' ? ADMIN_PATH : '/';
      const currentNormalized = window.location.pathname.replace(/\/+$/, '').toLowerCase();
      if (nextView === 'public') {
        const params = new URLSearchParams(window.location.search);
        params.delete('admin');
        const queryStr = params.toString();
        const nextUrl = `${targetPath}${queryStr ? `?${queryStr}` : ''}${window.location.hash}`;
        if (currentNormalized !== '' || window.location.search.includes('admin=')) {
          window.history.pushState({}, '', nextUrl);
        }
      } else if (currentNormalized !== ADMIN_PATH) {
        window.history.pushState({}, '', `${targetPath}${window.location.search}${window.location.hash}`);
      }
    }
    setView(nextView);
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setView(resolveViewFromLocation());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [adminIdentity, setAdminIdentity] = useState<{ uid: string; authorized: boolean } | null>(null);
  const allowLocalDemo = import.meta.env.DEV;
  const [demoMode, setDemoMode] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  const [config, setConfig] = useState<BioPageConfig>(DEFAULT_PAGE_CONFIG);
  const [links, setLinks] = useState<BioLinkItem[]>(DEFAULT_LINKS);
  const [adminLinksLoaded, setAdminLinksLoaded] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);

  const [leads, setLeads] = useState<LeadItem[]>([]);
  const [leadsLoading, setLeadsLoading] = useState(false);
  const [events, setEvents] = useState<AnalyticsEventItem[]>([]);
  const [eventsLoading, setEventsLoading] = useState(false);

  const [leadModalOpen, setLeadModalOpen] = useState(false);
  const [leadInterest, setLeadInterest] = useState('Diagnóstico comercial');

  const isAuthorizedAdmin = Boolean(
    user && adminIdentity?.uid === user.uid && adminIdentity.authorized
  );

  // Evaluate the same ID-token claims enforced by the Firestore security rules.
  // Re-evaluate on token refresh, and ignore stale asynchronous callbacks.
  useEffect(() => {
    let active = true;
    let version = 0;
    const unsubscribe = onIdTokenChanged(auth, async (nextUser) => {
      const currentVersion = ++version;
      setUser(nextUser);
      setAdminIdentity((previous) => previous?.uid === nextUser?.uid ? previous : null);

      let authorized = false;
      if (nextUser) {
        try {
          const token = await nextUser.getIdTokenResult();
          authorized = isAuthorizedGoogleAccount(
            token.claims.email,
            token.claims.email_verified,
            token.signInProvider
          );
        } catch {
          // Authorization failures must fail closed.
          authorized = false;
        }
      }

      if (!active || version !== currentVersion) return;
      setAdminIdentity(nextUser ? { uid: nextUser.uid, authorized } : null);
      setAuthReady(true);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // Complete a Google redirect only after returning to this origin.
  useEffect(() => {
    if (view !== 'admin' || !hasPendingRedirect()) return;
    let active = true;
    setAuthBusy(true);
    resolveGoogleRedirect().then((result) => {
      if (!active) return;
      if (result) {
        setDemoMode(false);
        setAuthError('');
      } else if (!auth.currentUser) {
        setAuthError(googleLoginMessage({ code: 'auth/redirect-no-result' }));
      }
    }).catch((error: unknown) => {
      if (active) setAuthError(googleLoginMessage(error));
      console.warn('Google redirect failed:', getAuthErrorCode(error));
    }).finally(() => {
      if (!active) return;
      markRedirectPending(false);
      setAuthBusy(false);
    });
    return () => { active = false; };
  }, [view]);

  // Load public page configuration and active links once
  useEffect(() => {
    let active = true;
    const loadPublicPage = async () => {
      try {
        const pageSnap = await getDoc(doc(db, 'pages', PAGE_ID));
        if (active && pageSnap.exists()) {
          setConfig(mergePageConfig(pageSnap.data() as Record<string, unknown>));
        }

        const linksQuery = query(
          collection(db, 'pages', PAGE_ID, 'links'),
          where('isActive', '==', true),
          limit(50)
        );
        const linksSnap = await getDocs(linksQuery);
        if (active && !linksSnap.empty) {
          const fetched = linksSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<BioLinkItem, 'id'>),
          }));
          fetched.sort((a, b) => a.order - b.order);
          setLinks(fetched);
        }
      } catch (err) {
        console.warn('Usando configuração padrão até a primeira publicação:', err);
      } finally {
        if (active) setPageLoading(false);
      }
    };
    void loadPublicPage();
    return () => {
      active = false;
    };
  }, []);

  // Record a real page_view once per session on public view
  useEffect(() => {
    if (view !== 'public') return;
    void trackEvent('page_view', 'Página principal', PAGE_ID, demoMode);
  }, [view, demoMode]);

  const handleTrackEvent = useCallback(
    (type: AnalyticsEventType, label: string, targetId = '') => {
      const utm = getUtmParams();
      if (demoMode) {
        setEvents((prev) => [
          {
            id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            type,
            label,
            targetId,
            utmSource: utm.utmSource || 'direto',
            utmMedium: utm.utmMedium || '',
            createdAt: { seconds: Math.floor(Date.now() / 1000), nanoseconds: 0 },
          },
          ...prev,
        ]);
        return;
      }
      void trackEvent(type, label, targetId, false);
    },
    [demoMode]
  );

  const loadAnalyticsAndLeads = useCallback(async () => {
    if (!isAuthorizedAdmin) return;
    setLeadsLoading(true);
    setEventsLoading(true);

    try {
      const leadsQ = query(
        collection(db, 'leads'),
        orderBy('createdAt', 'desc')
      );
      const snap = await getDocs(leadsQ);
      setLeads(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<LeadItem, 'id'>),
        }))
      );
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, 'leads');
      } catch {
        // Structured error logged
      }
    } finally {
      setLeadsLoading(false);
    }

    try {
      const eventsQ = query(
        collection(db, 'analyticsEvents'),
        orderBy('createdAt', 'desc'),
        limit(250)
      );
      const snap = await getDocs(eventsQ);
      setEvents(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AnalyticsEventItem, 'id'>),
        }))
      );
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, 'analyticsEvents');
      } catch {
        // Structured error logged
      }
    } finally {
      setEventsLoading(false);
    }
  }, [isAuthorizedAdmin]);

  // Load ALL links (including hidden drafts), analytics, and leads when authorized admin enters editor
  useEffect(() => {
    if (!authReady || view !== 'admin' || !isAuthorizedAdmin) return;
    let active = true;

    const loadAdminData = async () => {
      try {
        const allLinksQuery = query(
          collection(db, 'pages', PAGE_ID, 'links'),
          limit(50)
        );
        const linksSnap = await getDocs(allLinksQuery);
        if (active && !linksSnap.empty) {
          const fetched = linksSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<BioLinkItem, 'id'>),
          }));
          fetched.sort((a, b) => a.order - b.order);
          setLinks(fetched);
        }
        if (active) setAdminLinksLoaded(true);
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.LIST, `pages/${PAGE_ID}/links`);
        } catch {
          // Structured error logged
        }
      }
      await loadAnalyticsAndLeads();
    };

    void loadAdminData();
    return () => {
      active = false;
    };
  }, [authReady, view, isAuthorizedAdmin, loadAnalyticsAndLeads]);

  const handleGoogleLogin = async (mode: 'popup' | 'redirect' = 'popup') => {
    if (authBusy) return;
    setAuthError('');
    // Preview deployments are not authorized Google origins. Always authenticate
    // at the known canonical production domain instead of adding random hosts.
    if (import.meta.env.PROD && !PRODUCTION_AUTH_HOSTS.has(window.location.hostname)) {
      window.location.assign(PRODUCTION_ADMIN_URL);
      return;
    }
    setAuthBusy(true);
    try {
      if (mode === 'redirect') {
        markRedirectPending(true);
        await signInWithRedirect(auth, googleProvider);
        return;
      }
      await signInWithPopup(auth, googleProvider);
      setDemoMode(false);
    } catch (err) {
      markRedirectPending(false);
      setAuthError(googleLoginMessage(err));
      console.warn('Google login failed:', getAuthErrorCode(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setDemoMode(false);
    setLeads([]);
    setEvents([]);
    setAdminLinksLoaded(false);
    navigateTo('public');
  };

  const handlePublish = async (
    nextConfig: BioPageConfig,
    nextLinks: BioLinkItem[],
    deletedLinkIds: string[]
  ) => {
    if (allowLocalDemo && demoMode) {
      setConfig(nextConfig);
      setLinks(nextLinks);
      return;
    }

    if (!isAuthorizedAdmin || !user) {
      throw new Error('Acesso restrito às três contas Google autorizadas e verificadas.');
    }

    const batch = writeBatch(db);
    const pageRef = doc(db, 'pages', PAGE_ID);
    const cleanPage = sanitizePageForSave(nextConfig, user.uid);
    batch.set(pageRef, {
      ...cleanPage,
      updatedAt: serverTimestamp(),
    });

    nextLinks.forEach((link, idx) => {
      const linkRef = doc(db, 'pages', PAGE_ID, 'links', link.id);
      const cleanLink = sanitizeLinkForSave(link, PAGE_ID, idx + 1);
      // Only write changed links. Persist fallback links on first publish, but
      // avoid redundant rule evaluations when changing page/form settings.
      const previous = links.find((item) => item.id === link.id);
      if (previous?.updatedAt && JSON.stringify(sanitizeLinkForSave(previous, PAGE_ID, previous.order)) === JSON.stringify(cleanLink)) return;
      batch.set(linkRef, {
        ...cleanLink,
        updatedAt: serverTimestamp(),
      });
    });

    deletedLinkIds.forEach((id) => {
      const linkRef = doc(db, 'pages', PAGE_ID, 'links', id);
      batch.delete(linkRef);
    });

    try {
      await batch.commit();
      setConfig({ ...nextConfig, ...cleanPage });
      setLinks(nextLinks.map((l, idx) => ({ ...l, order: idx + 1 })));
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, `pages/${PAGE_ID}`);
      } catch {
        // Logged
      }
      throw new Error('Permissão negada ou erro ao salvar. Confira sua conta autorizada e tente novamente.');
    }
  };

  const openLeadForm = (interest?: string) => {
    setLeadInterest(interest || config.primaryCtaLabel || 'Diagnóstico comercial');
    setLeadModalOpen(true);
  };

  if (view === 'admin') {
    if (!authReady) {
      return (
        <div className="min-h-screen bg-[#090D19] text-slate-300 flex items-center justify-center p-6 text-sm">
          Verificando sessão...
        </div>
      );
    }

    if (!isAuthorizedAdmin && !(allowLocalDemo && demoMode)) {
      return (
        <div className="min-h-screen bg-[#090D19] text-[#FFF5EB] flex items-center justify-center">
          <div className="w-full max-w-[1440px] grid grid-cols-1 lg:grid-cols-[54%_46%] items-center lg:px-4">
            <div className="relative w-full h-[53vh] sm:h-[60vh] lg:h-auto lg:max-h-[96vh] overflow-hidden lg:aspect-[1817/2272]">
              <img
                src={config.heroImageUrl || '/anticrise.jpeg'}
                alt={config.heroImageUrl ? config.displayName : 'Nordeste Anti-Crise'}
                className="block w-full h-full object-cover object-top"
                style={{
                  maskImage: 'linear-gradient(to right, transparent 0%, rgba(0,0,0,.55) 7%, black 18%, black 82%, rgba(0,0,0,.55) 93%, transparent 100%), linear-gradient(to bottom, transparent 0%, black 12%, black 65%, rgba(0,0,0,.72) 76%, rgba(0,0,0,.25) 89%, transparent 100%)',
                  maskComposite: 'intersect',
                }}
              />
            </div>
            <div className="flex items-center justify-center px-4 pb-10 lg:p-6 -mt-12 lg:mt-0 relative z-10">
          <div className="max-w-md w-full border border-white/10 rounded-2xl p-6 sm:p-8 bg-[#101521] space-y-7 shadow-2xl">
            <div className="flex items-center justify-between">
              <VorpLogo
                logoUrl={config.logoUrl}
                brandName={config.brandName}
                textColor="#FFF5EB"
                accentColor="#FF772E"
                size="sm"
              />
              <button
                type="button"
                onClick={() => navigateTo('public')}
                className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Voltar ao início</span>
              </button>
            </div>

            <div>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight mb-3 flex items-center gap-2">
                <Lock className="w-5 h-5 text-[#FF772E] shrink-0" />
                <span>Painel de gestão</span>
              </h1>
              <p className="text-sm text-[#BEB8CF] leading-relaxed">
                Entre com uma das três contas Google corporativas autorizadas para editar fotos, cores, CTAs, botão do WhatsApp, links e acompanhar o Analytics.
              </p>
            </div>

            {user && !isAuthorizedAdmin && (
              <div className="p-3.5 rounded-lg border border-amber-500/30 bg-amber-500/10 text-xs text-amber-200 leading-relaxed">
                Você está conectado como <strong>{user.email}</strong>, que não possui permissão para publicar nesta página.
              </div>
            )}

            {authError && (
              <p className="text-xs text-rose-400" role="alert">
                {authError}
              </p>
            )}

            <div className="space-y-3">
              <button
                type="button"
                onClick={() => void handleGoogleLogin('popup')}
                disabled={authBusy}
                className="w-full min-h-[52px] px-5 py-3 flex items-center justify-center gap-2 text-sm font-semibold bg-gradient-to-b from-[#FF9C36] to-[#F56320] text-[#110D20] rounded-lg shadow-[0_10px_26px_-8px_#FF772E80] hover:opacity-90 vorp-focus transition-colors cursor-pointer disabled:opacity-60"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{authBusy ? 'Conectando...' : user ? 'Trocar conta Google' : 'Entrar com Google'}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleGoogleLogin('redirect')}
                disabled={authBusy}
                className="w-full min-h-[44px] px-5 py-2.5 text-sm font-medium text-slate-200 border border-white/15 rounded-lg hover:bg-white/5 transition-colors cursor-pointer disabled:opacity-50"
              >
                Entrar sem pop-up
              </button>
              <a href={PRODUCTION_AUTH_HOSTS.has(window.location.hostname) ? window.location.origin + ADMIN_PATH : PRODUCTION_ADMIN_URL} target="_blank" rel="noopener noreferrer"
                className="block text-center text-xs text-slate-400 hover:text-white underline underline-offset-4">
                Abrir painel em uma nova aba
              </a>
              {allowLocalDemo && (
                <button
                  type="button"
                  onClick={() => setDemoMode(true)}
                  className="w-full min-h-[44px] px-5 py-2.5 text-xs font-medium text-slate-300 border border-white/12 rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
                >
                  Testar editor em modo demonstração local
                </button>
              )}
            </div>
          </div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <>
        <AdminPanel
          key={adminLinksLoaded ? 'admin-loaded' : 'admin-default'}
          config={config}
          links={links}
          leads={leads}
          leadsLoading={leadsLoading}
          events={events}
          eventsLoading={eventsLoading}
          onRefreshAnalytics={() => void loadAnalyticsAndLeads()}
          onLeadsChange={setLeads}
          onPublish={handlePublish}
          onBackToPublic={() => navigateTo('public')}
          onSignOut={() => void handleSignOut()}
          userEmail={user?.email ?? null}
          isAuthorizedAdmin={isAuthorizedAdmin}
          isDemoMode={allowLocalDemo && demoMode}
          onOpenLeadPreview={openLeadForm}
          onTrackEvent={handleTrackEvent}
        />
        <LeadModal
          open={leadModalOpen}
          onClose={() => setLeadModalOpen(false)}
          config={config}
          initialInterest={leadInterest}
          isDemoPreview
        />
      </>
    );
  }

  return (
    <>
      <div className={pageLoading ? 'opacity-95 transition-opacity' : 'opacity-100 transition-opacity'}>
        <BioView
          config={config}
          links={links}
          onOpenLeadForm={openLeadForm}
          onTrackEvent={handleTrackEvent}
        />
      </div>
      <LeadModal
        open={leadModalOpen}
        onClose={() => setLeadModalOpen(false)}
        config={config}
        initialInterest={leadInterest}
        isDemoPreview={allowLocalDemo && demoMode}
        onLocalLeadCreated={(newLead) => setLeads((prev) => [newLead, ...prev])}
      />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
