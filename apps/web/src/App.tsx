import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowRight, ArrowUp, BarChart3, BedDouble, Blocks, Bot, CarFront, CalendarDays, Cross, Eye, EyeOff,
  GlassWater, GraduationCap, Hammer, House, MapPinned, MessageCircle, Package, Send, ShieldCheck, ShoppingBag, Sparkles,
  Utensils, UsersRound, WalletCards, Wrench, X
} from 'lucide-react';
import smgLogo from '../../../smg.svg';
import facebookIcon from '../../../icons/facebook_icon.svg';
import googleIcon from '../../../icons/google_icon.svg';
import tiktokIcon from '../../../icons/tiktok-icon.svg';
import youtubeIcon from '../../../icons/youtube.svg';
import whatsappIcon from '../../../icons/whatsapp.svg';

type User = {
  id: string;
  name: string;
  email: string;
  role: string;
  tenant?: { name: string; setupCompleted?: boolean; setupSkipped?: boolean };
};

type DashboardData = {
  encaissementsDuJour: number;
  creances: number;
  alertesStock: number;
  rendezVousDuJour: number;
};

type ModuleField = {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'number' | 'date' | 'boolean' | 'select' | 'phone' | 'email';
  required: boolean;
  options?: string[];
};

type ModuleAccessStatus = 'ADMIN' | 'APPROVED' | 'PENDING' | 'REJECTED' | 'NONE';

type ModuleItem = {
  slug: string;
  name: string;
  icon: string | null;
  color: string | null;
  active: boolean;
  accessStatus: ModuleAccessStatus;
  description: string;
  fields: ModuleField[];
};

type ModuleAccessRequest = {
  id: string;
  status: Exclude<ModuleAccessStatus, 'ADMIN' | 'NONE'>;
  requestedAt: string;
  user: { id: string; name: string; email: string };
};

type ModuleRecord = {
  id: string;
  data: Record<string, unknown>;
  status: string;
  createdAt: string;
};

class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function canManageModules(role: string) {
  return role === 'OWNER' || role === 'MANAGER' || role === 'SUPER_ADMIN';
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers
    }
  });

  if (!response.ok) {
    const body = await response.json().catch(() => null) as { message?: string } | null;
    throw new ApiError(body?.message ?? `Erreur ${response.status}`, response.status);
  }

  return response.json() as Promise<T>;
}

type AiMessage = { role: 'user' | 'assistant'; content: string };

type AssistantChatWidgetProps = {
  authenticated: boolean;
  messages: AiMessage[];
  draft: string;
  submitting: boolean;
  error: string;
  onDraftChange: (draft: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onRequireAuth?: () => void;
};

function AssistantChatWidget({
  authenticated,
  messages,
  draft,
  submitting,
  error,
  onDraftChange,
  onSubmit,
  onRequireAuth
}: AssistantChatWidgetProps) {
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (open && authenticated) inputRef.current?.focus();
  }, [open, authenticated]);

  return (
    <div className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-4 z-50 sm:right-6">
      {open && (
        <section
          id="assistant-widget-panel"
          role="dialog"
          aria-modal="false"
          aria-labelledby="assistant-widget-title"
          className="fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 flex h-[min(34rem,calc(100dvh-7rem))] min-h-72 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:absolute sm:inset-x-auto sm:bottom-16 sm:right-0 sm:w-[min(24rem,calc(100vw-3rem))]"
        >
          <header className="flex items-center justify-between gap-3 bg-[#123128] px-4 py-3 text-white">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/10">
                <Bot size={19} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 id="assistant-widget-title" className="truncate text-sm font-bold">Assistant IA SMG</h2>
                <p className="truncate text-xs text-white/70">Ollama local</p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Fermer le chat"
              onClick={() => setOpen(false)}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-white/80 hover:bg-white/10 hover:text-white"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </header>
          {error && authenticated && <p role="alert" className="border-b border-red-100 bg-red-50 px-4 py-2 text-xs text-red-700">{error}</p>}
          {authenticated ? (
            <>
              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4" role="log" aria-live="polite" aria-label="Conversation avec l’assistant">
                {messages.length === 0 ? (
                  <div className="grid min-h-full place-items-center text-center">
                    <div className="max-w-xs">
                      <Sparkles size={26} className="mx-auto text-[#009E60]" aria-hidden="true" />
                      <h3 className="mt-3 text-sm font-semibold text-[#123128]">Comment puis-je vous aider ?</h3>
                      <p className="mt-2 text-xs leading-5 text-slate-500">
                        Posez une question sur SMG ou demandez un conseil. L’assistant ne consulte pas les données privées de votre entreprise.
                      </p>
                    </div>
                  </div>
                ) : (
                  messages.map((message, index) => (
                    <div key={`${index}-${message.role}`} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <p className={`max-w-[90%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2.5 text-sm leading-5 ${message.role === 'user' ? 'bg-[#009E60] text-white' : 'bg-slate-100 text-slate-800'}`}>
                        {message.content}
                      </p>
                    </div>
                  ))
                )}
                {submitting && <p className="text-xs text-slate-500" role="status">L’assistant réfléchit…</p>}
              </div>
              <form onSubmit={onSubmit} className="flex items-end gap-2 border-t border-slate-100 p-3">
                <label className="sr-only" htmlFor="assistant-widget-message">Votre message</label>
                <textarea
                  ref={inputRef}
                  id="assistant-widget-message"
                  value={draft}
                  onChange={(event) => onDraftChange(event.target.value)}
                  placeholder="Écrivez votre question…"
                  rows={2}
                  maxLength={4000}
                  className="max-h-28 min-h-11 flex-1 resize-none rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#009E60] focus:ring-2 focus:ring-[#009E60]/15"
                  disabled={submitting}
                />
                <button
                  type="submit"
                  aria-label="Envoyer le message"
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#009E60] text-white hover:bg-[#008653] disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={submitting || !draft.trim()}
                >
                  <Send size={17} aria-hidden="true" />
                </button>
              </form>
            </>
          ) : (
            <div className="grid flex-1 place-items-center p-5 text-center">
              <div className="max-w-xs">
                <Sparkles size={26} className="mx-auto text-[#009E60]" aria-hidden="true" />
                <h3 className="mt-3 text-sm font-semibold text-[#123128]">Votre assistant SMG</h3>
                <p className="mt-2 text-xs leading-5 text-slate-500">Connectez-vous pour discuter avec l’assistant IA local.</p>
                <button
                  type="button"
                  onClick={onRequireAuth}
                  className="mt-4 rounded-xl bg-[#009E60] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#008653]"
                >
                  Se connecter
                </button>
              </div>
            </div>
          )}
        </section>
      )}
      <button
        type="button"
        aria-label={open ? 'Fermer le chat IA' : 'Ouvrir le chat IA'}
        aria-expanded={open}
        aria-controls={open ? 'assistant-widget-panel' : undefined}
        title={open ? 'Fermer le chat' : 'Discuter avec l’assistant IA'}
        onClick={() => setOpen((isOpen) => !isOpen)}
        className="flex h-14 items-center justify-center gap-2 rounded-full bg-[#009E60] px-4 text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-[#008653] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#009E60]"
      >
        {open ? <X size={21} aria-hidden="true" /> : <MessageCircle size={21} aria-hidden="true" />}
        <span className="hidden text-sm font-semibold sm:inline">{open ? 'Fermer' : 'Assistant IA'}</span>
      </button>
    </div>
  );
}

const dashboardCards: { key: keyof DashboardData; label: string; format?: (value: number) => string }[] = [
  { key: 'encaissementsDuJour', label: 'Encaissements du jour', format: (value) => `${value.toLocaleString('fr-FR')} FCFA` },
  { key: 'creances', label: 'Créances', format: (value) => `${value.toLocaleString('fr-FR')} FCFA` },
  { key: 'alertesStock', label: 'Alertes stock' },
  { key: 'rendezVousDuJour', label: 'Rendez-vous du jour' }
];

const platformModules = [
  { name: 'Cahier des dettes', detail: 'Suivi des montants dus et des échéances.', icon: WalletCards },
  { name: 'Motel', detail: 'Réservations, chambres et séjours.', icon: BedDouble },
  { name: 'Tontine', detail: 'Membres, cotisations et versements.', icon: UsersRound },
  { name: 'Garages', detail: 'Véhicules, réparations et interventions.', icon: Wrench },
  { name: 'Loyer', detail: 'Biens, locataires et échéances.', icon: House },
  { name: 'Rendez-vous', detail: 'Demandes clients et calendrier.', icon: CalendarDays },
  { name: 'Scolarité', detail: 'Élèves, classes et frais scolaires.', icon: GraduationCap },
  { name: 'Boutique', detail: 'Produits, prix et quantités en stock.', icon: ShoppingBag },
  { name: 'Lavage auto', detail: 'Prestations et véhicules pris en charge.', icon: CarFront },
  { name: 'Pharmacie', detail: 'Produits, niveaux de stock et expiration.', icon: Cross },
  { name: 'Bar', detail: 'Commandes, produits et service.', icon: GlassWater },
  { name: 'Restaurant', detail: 'Commandes, tables et préparation.', icon: Utensils },
  { name: 'Terrain', detail: 'Parcelles, localisation et disponibilité.', icon: MapPinned },
  { name: 'Artisans', detail: 'Clients, devis et avancement des travaux.', icon: Hammer }
] as const;

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [modules, setModules] = useState<ModuleItem[]>([]);
  const [modulesLoading, setModulesLoading] = useState(false);
  const [activePage, setActivePage] = useState<'dashboard' | 'modules' | 'module' | 'assistant'>('dashboard');
  const [aiMessages, setAiMessages] = useState<{ role: 'user' | 'assistant'; content: string }[]>([]);
  const [aiDraft, setAiDraft] = useState('');
  const [aiSubmitting, setAiSubmitting] = useState(false);
  const [selectedModuleSlug, setSelectedModuleSlug] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [activityName, setActivityName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const authFormRef = useRef<HTMLFormElement>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [setupSubmitting, setSetupSubmitting] = useState(false);
  const [showSetup, setShowSetup] = useState(false);
  const selectedModule = modules.find((module) => module.slug === selectedModuleSlug) ?? null;
  const moduleAdmin = user ? canManageModules(user.role) : false;
  const accessibleModules = modules.filter((module) =>
    module.active && (moduleAdmin || module.accessStatus === 'APPROVED')
  );

  useEffect(() => {
    let active = true;

    request<User>('/api/me')
      .then((currentUser) => {
        if (active) setUser(currentUser);
      })
      .catch((cause: unknown) => {
        if (!active || (cause instanceof ApiError && cause.status === 401)) return;
        setError(cause instanceof Error ? cause.message : 'Impossible de vérifier la session.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const updateBackToTopVisibility = () => setShowBackToTop(window.scrollY > 400);
    updateBackToTopVisibility();
    window.addEventListener('scroll', updateBackToTopVisibility, { passive: true });
    return () => window.removeEventListener('scroll', updateBackToTopVisibility);
  }, []);

  useEffect(() => {
    if (!showAuth || window.matchMedia('(min-width: 1024px)').matches) return;
    const frame = window.requestAnimationFrame(() => {
      authFormRef.current?.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        block: 'start'
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [showAuth]);

  useEffect(() => {
    const setupBlocksDashboard = user?.tenant?.setupCompleted === false
      && (user.tenant.setupSkipped !== true || showSetup);
    if (!user || setupBlocksDashboard) {
      setDashboard(null);
      setModules([]);
      setModulesLoading(false);
      return;
    }

    let active = true;
    setModulesLoading(true);
    request<DashboardData>('/api/dashboard')
      .then((data) => {
        if (active) setDashboard(data);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Impossible de charger le tableau de bord.');
      });
    request<{ data: ModuleItem[] }>('/api/modules/catalogue')
      .then(({ data }) => {
        if (active) setModules(data);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Impossible de charger les modules.');
      })
      .finally(() => {
        if (active) setModulesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user, showSetup]);

  async function handleAuthSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');

    if (authMode === 'register' && password !== confirmPassword) {
      setError('Les mots de passe ne correspondent pas.');
      return;
    }

    setSubmitting(true);

    try {
      const body = authMode === 'register'
        ? { name: fullName, email, password }
        : { email, password };
      const endpoint = authMode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const result = await request<{ user: User }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body)
      });
      setUser(result.user);
      setPassword('');
      setConfirmPassword('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Une erreur est survenue.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    try {
      await request('/api/auth/logout', { method: 'POST' });
      setUser(null);
      setDashboard(null);
      setModules([]);
      setShowSetup(false);
      setActivePage('dashboard');
      setSelectedModuleSlug(null);
      setActivityName('');
      setAiMessages([]);
      setAiDraft('');
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Déconnexion impossible.');
    }
  }

  async function handleAiChatSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = aiDraft.trim();
    if (!content || aiSubmitting) return;

    const conversation = [...aiMessages, { role: 'user' as const, content }];
    setAiMessages(conversation);
    setAiDraft('');
    setAiSubmitting(true);
    setError('');

    try {
      const result = await request<{ message: string }>('/api/ai/chat', {
        method: 'POST',
        body: JSON.stringify({ messages: conversation.slice(-20) })
      });
      setAiMessages([...conversation, { role: 'assistant', content: result.message }]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Impossible de contacter l’assistant IA.');
    } finally {
      setAiSubmitting(false);
    }
  }

  async function handleSetupSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSetupSubmitting(true);

    try {
      const result = await request<{ tenant: { name: string; setupCompleted: boolean; setupSkipped: boolean } }>('/api/tenant/setup', {
        method: 'PATCH',
        body: JSON.stringify({ businessName: activityName })
      });
      setUser((currentUser) => currentUser
        ? { ...currentUser, tenant: result.tenant }
        : currentUser);
      setShowSetup(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Impossible d’enregistrer votre activité.');
    } finally {
      setSetupSubmitting(false);
    }
  }

  async function handleSkipSetup() {
    setError('');
    setSetupSubmitting(true);

    try {
      const result = await request<{ tenant: { name: string; setupCompleted: boolean; setupSkipped: boolean } }>('/api/tenant/setup/skip', {
        method: 'PATCH'
      });
      setUser((currentUser) => currentUser
        ? { ...currentUser, tenant: result.tenant }
        : currentUser);
      setShowSetup(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Impossible de passer cette étape.');
    } finally {
      setSetupSubmitting(false);
    }
  }

  async function handleModuleToggle(module: ModuleItem) {
    setError('');
    try {
      const action = module.active ? 'deactivate' : 'activate';
      await request(`/api/modules/${encodeURIComponent(module.slug)}/${action}`, { method: 'PATCH' });
      setModules((currentModules) => currentModules.map((currentModule) =>
        currentModule.slug === module.slug
          ? { ...currentModule, active: !module.active }
          : currentModule
      ));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Impossible de modifier ce module.');
    }
  }

  async function handleModuleJoin(module: ModuleItem) {
    setError('');
    try {
      const result = await request<{ status: ModuleAccessStatus }>(
        `/api/modules/${encodeURIComponent(module.slug)}/access-requests`,
        { method: 'POST' }
      );
      setModules((currentModules) => currentModules.map((currentModule) =>
        currentModule.slug === module.slug
          ? { ...currentModule, accessStatus: result.status }
          : currentModule
      ));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Impossible de demander l’accès à ce module.');
    }
  }

  async function refreshModules() {
    try {
      const { data } = await request<{ data: ModuleItem[] }>('/api/modules/catalogue');
      setModules(data);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Impossible d’actualiser les modules.');
    }
  }

  function openModule(module: ModuleItem) {
    if (!module.active || (!moduleAdmin && module.accessStatus !== 'APPROVED')) return;
    setSelectedModuleSlug(module.slug);
    setActivePage('module');
    setError('');
  }

  if (loading) {
    return <main className="grid min-h-screen place-items-center text-slate-500">Chargement de votre espace…</main>;
  }

  if (!user) {
    return (
      <main className="min-h-screen w-full min-w-0 overflow-x-clip bg-[#f7faf8] text-[#17211b]">
        <header className="relative z-10 mx-auto flex w-full max-w-7xl min-w-0 items-center justify-between gap-2 px-3 py-4 sm:gap-3 sm:px-8 sm:py-5 lg:px-10">
          <button type="button" className="flex min-w-0 items-center gap-2 sm:gap-3" onClick={() => setShowAuth(false)} aria-label="Retour à l’accueil">
            <img src={smgLogo} alt="" className="h-10 w-10 shrink-0 rounded-full object-contain sm:h-11 sm:w-11" />
            <div className="text-left">
              <strong className="block text-base leading-none tracking-[0.16em] text-[#123128] sm:text-lg sm:tracking-[0.18em]">SMG</strong>
              <span className="mt-1 hidden whitespace-nowrap text-[8px] font-semibold uppercase tracking-[0.06em] text-slate-500 min-[400px]:block sm:text-[10px] sm:tracking-[0.12em]">Multiservice Gabon</span>
            </div>
          </button>
          <nav className="hidden items-center gap-7 md:flex" aria-label="Navigation de la page">
            <a href="#plateforme" className="text-sm font-semibold text-slate-600 hover:text-[#009E60]">La plateforme</a>
            <a href="#modules" className="text-sm font-semibold text-slate-600 hover:text-[#009E60]">Nos modules</a>
            <a href="#avantages" className="text-sm font-semibold text-slate-600 hover:text-[#009E60]">Nos avantages</a>
          </nav>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="hidden rounded-xl px-4 py-2.5 text-sm font-semibold text-[#123128] sm:block"
              onClick={() => {
                setAuthMode('login');
                setShowAuth(true);
                setError('');
              }}
            >
              Se connecter
            </button>
            <button
              type="button"
              className="shrink-0 whitespace-nowrap rounded-xl bg-[#123128] px-2.5 py-2.5 text-xs font-semibold text-white shadow-lg shadow-[#123128]/10 hover:bg-[#1b4436] sm:px-4 sm:text-sm"
              onClick={() => {
                setAuthMode('login');
                setShowAuth(true);
                setError('');
              }}
            >
              Connexion
            </button>
          </div>
        </header>

        <nav className="flex w-full max-w-full items-center justify-center gap-2 overflow-x-auto border-y border-slate-100 bg-white px-2 py-3 min-[360px]:gap-3 md:hidden" aria-label="Navigation de la page">
          <a href="#plateforme" className="shrink-0 text-xs font-semibold text-slate-600 hover:text-[#009E60]">La plateforme</a>
          <a href="#modules" className="shrink-0 text-xs font-semibold text-slate-600 hover:text-[#009E60]">Nos modules</a>
          <a href="#avantages" className="shrink-0 text-xs font-semibold text-slate-600 hover:text-[#009E60]">Nos avantages</a>
        </nav>

        <section className="relative mx-auto grid w-full max-w-7xl min-w-0 items-center gap-10 px-4 pb-10 pt-8 sm:gap-12 sm:px-8 sm:pb-12 lg:min-h-[calc(100svh-81px)] lg:grid-cols-[1.02fr_.98fr] lg:px-10">
          <div className="pointer-events-none absolute -left-44 top-10 h-80 w-80 rounded-full bg-[#009E60]/10 blur-3xl" />
          <div className="relative z-[1] w-full min-w-0 max-w-2xl">
            <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-[#009E60]/20 bg-white px-3 py-2 text-[11px] font-bold uppercase tracking-[0.1em] text-[#087c50] shadow-sm sm:text-xs sm:tracking-[0.12em]">
              <span className="h-2 w-2 rounded-full bg-[#009E60]" />
              Votre activité, au même endroit
            </div>
            <h1 className="mt-6 text-[clamp(2.5rem,10vw,3rem)] font-bold leading-[1.03] tracking-tight text-[#123128] sm:mt-7 sm:text-6xl lg:text-[72px]">
              Pilotez votre entreprise
              <span className="block text-[#009E60]">sans complexité.</span>
            </h1>
            <p className="mt-5 w-full min-w-0 max-w-xl text-base leading-7 text-slate-600 sm:mt-6 sm:text-lg sm:leading-8">
              Centralisez vos ventes, stocks, rendez-vous et opérations dans une plateforme simple conçue pour les entreprises au Gabon.
            </p>
            <div className="mt-8 grid max-w-xl grid-cols-3 gap-2 sm:mt-10 sm:gap-3">
              {[
                [BarChart3, 'Vue claire', 'de votre activité'],
                [Blocks, 'Modules', 'adaptés à vos besoins'],
                [ShieldCheck, 'Accès sûr', 'et maîtrisé']
              ].map(([Icon, title, subtitle]) => {
                const FeatureIcon = Icon as typeof BarChart3;
                return (
                  <div key={String(title)} className="min-w-0 rounded-2xl border border-slate-100 bg-white/80 p-2.5 shadow-sm sm:p-4">
                    <FeatureIcon size={19} className="text-[#009E60]" />
                    <p className="mt-2 text-[11px] font-bold text-[#123128] sm:mt-3 sm:text-sm">{String(title)}</p>
                    <p className="mt-1 text-[11px] leading-4 text-slate-500 sm:text-xs">{String(subtitle)}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {showAuth ? (
            <form ref={authFormRef} onSubmit={handleAuthSubmit} className="form-enter order-first scroll-mt-4 relative z-[2] mx-auto w-full min-w-0 max-w-md rounded-[24px] border border-white bg-white p-5 shadow-[0_24px_80px_rgba(18,49,40,.16)] sm:rounded-[28px] sm:p-8 lg:order-last">
              <button type="button" className="mb-5 text-sm font-semibold text-slate-500 hover:text-[#123128]" onClick={() => setShowAuth(false)}>
                ← Retour à l’accueil
              </button>
              <p className="text-sm font-bold text-[#009E60]">{authMode === 'register' ? 'NOUVEAU COMPTE' : 'BON RETOUR'}</p>
              <h2 className="mt-2 text-3xl font-bold text-[#123128]">{authMode === 'register' ? 'Rejoignez SMG' : 'Connectez-vous'}</h2>
              {authMode === 'register' && (
                <label className="mt-6 block text-sm font-semibold" htmlFor="full-name">
                  Votre nom
                  <input id="full-name" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3" type="text" autoComplete="name" minLength={2} maxLength={100} value={fullName} onChange={(event) => setFullName(event.target.value)} required />
                </label>
              )}
              <label className={`block text-sm font-semibold ${authMode === 'register' ? 'mt-4' : 'mt-6'}`} htmlFor="email">
                Adresse e-mail
                <input id="email" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
              </label>
              <label className="mt-4 block text-sm font-semibold" htmlFor="password">
                Mot de passe
                <div className="relative mt-2">
                  <input id="password" className="w-full rounded-xl border border-slate-200 px-4 py-3 pr-12" type={showPassword ? 'text' : 'password'} autoComplete={authMode === 'register' ? 'new-password' : 'current-password'} minLength={8} maxLength={72} value={password} onChange={(event) => setPassword(event.target.value)} required />
                  <button type="button" className="absolute inset-y-0 right-0 flex items-center px-4 text-slate-500" aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} onClick={() => setShowPassword((visible) => !visible)}>
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </label>
              {authMode === 'register' && (
                <label className="mt-4 block text-sm font-semibold" htmlFor="confirm-password">
                  Confirmer le mot de passe
                  <div className="relative mt-2">
                    <input id="confirm-password" className="w-full rounded-xl border border-slate-200 px-4 py-3 pr-12" type={showConfirmPassword ? 'text' : 'password'} autoComplete="new-password" minLength={8} maxLength={72} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required />
                    <button type="button" className="absolute inset-y-0 right-0 flex items-center px-4 text-slate-500" aria-label={showConfirmPassword ? 'Masquer la confirmation' : 'Afficher la confirmation'} onClick={() => setShowConfirmPassword((visible) => !visible)}>
                      {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </label>
              )}
              {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
              <button className="mt-6 w-full rounded-xl bg-[#009E60] px-4 py-3 font-bold text-white hover:bg-[#008653] disabled:opacity-60" type="submit" disabled={submitting}>
                {submitting ? (authMode === 'register' ? 'Création du compte…' : 'Connexion…') : (authMode === 'register' ? 'Créer mon compte' : 'Se connecter')}
              </button>
              <div className="mt-5 flex items-center gap-3" aria-hidden="true">
                <span className="h-px flex-1 bg-slate-200" />
                <span className="text-xs font-medium text-slate-400">ou</span>
                <span className="h-px flex-1 bg-slate-200" />
              </div>
              <button
                type="button"
                aria-label={authMode === 'register' ? 'S’inscrire avec Google' : 'Se connecter avec Google'}
                title={authMode === 'register' ? 'S’inscrire avec Google' : 'Se connecter avec Google'}
                className="mx-auto mt-5 flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 transition hover:border-blue-200 hover:bg-blue-50/40"
                onClick={() => setError('La connexion avec Google sera bientôt disponible.')}
              >
                <img src={googleIcon} alt="" className="h-5 w-5" />
              </button>
              <p className="mt-5 text-center text-sm text-slate-600">
                {authMode === 'register' ? 'Vous avez déjà un compte ?' : 'Pas encore de compte ?'}{' '}
                <button type="button" className="font-semibold text-[#009E60] hover:underline" onClick={() => { setAuthMode(authMode === 'register' ? 'login' : 'register'); setError(''); }}>
                  {authMode === 'register' ? 'Se connecter' : 'Créer un compte'}
                </button>
              </p>
            </form>
          ) : (
            <div className="relative mx-auto hidden h-[520px] w-full max-w-lg items-center justify-center lg:flex" aria-hidden="true">
              <div className="absolute inset-8 rounded-full bg-[#009E60]/10" />
              <div className="relative w-[88%] rotate-[-2deg] rounded-[28px] border border-white/80 bg-white p-5 shadow-[0_30px_90px_rgba(18,49,40,.16)]">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div>
                    <p className="text-xs font-semibold text-slate-400">Aujourd’hui</p>
                    <p className="mt-1 text-lg font-bold text-[#123128]">Vue d’ensemble</p>
                  </div>
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-[#123128] text-sm font-bold text-white">4M</span>
                </div>
                <div className="mt-5 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-[#eff8f3] p-4">
                    <p className="text-xs text-slate-500">Encaissements</p>
                    <p className="mt-2 text-xl font-bold text-[#123128]">1,240,000</p>
                    <p className="mt-1 text-xs font-bold text-[#009E60]">+18 % ce mois</p>
                  </div>
                  <div className="rounded-2xl bg-[#f4f6fb] p-4">
                    <p className="text-xs text-slate-500">Activités</p>
                    <p className="mt-2 text-xl font-bold text-[#123128]">24</p>
                    <p className="mt-1 text-xs text-slate-500">Cette semaine</p>
                  </div>
                </div>
                <div className="mt-4 rounded-2xl border border-slate-100 p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-bold text-[#123128]">Évolution</p>
                    <span className="text-xs text-slate-400">6 mois</span>
                  </div>
                  <div className="mt-5 flex h-28 items-end gap-3">
                    {[38, 52, 44, 68, 58, 86, 74, 92].map((height, index) => (
                      <div key={index} className="flex-1 rounded-t-md bg-[#009E60]" style={{ height: `${height}%`, opacity: 0.35 + index * 0.08 }} />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
        <section id="plateforme" className="scroll-mt-8 border-t border-slate-100 bg-white px-4 py-14 sm:px-8 sm:py-20 lg:px-10">
          <div className="mx-auto grid max-w-7xl items-center gap-7 sm:gap-10 lg:grid-cols-2">
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.14em] text-[#009E60]">Une plateforme pensée pour vous</p>
              <h2 className="mt-3 max-w-xl text-3xl font-bold leading-tight text-[#123128] sm:text-4xl">
                Tout ce qu’il faut pour gérer votre activité, simplement.
              </h2>
            </div>
            <div className="space-y-4 text-base leading-7 text-slate-600">
              <p>
                SMG rassemble dans un même espace les outils essentiels au quotidien des entreprises gabonaises. Suivez vos opérations et retrouvez rapidement les informations utiles à votre activité.
              </p>
              <p>
                Choisissez les modules qui correspondent à votre métier, consultez vos indicateurs depuis le tableau de bord et travaillez avec votre équipe selon les accès définis par votre responsable.
              </p>
            </div>
          </div>
        </section>

        <section id="modules" className="scroll-mt-8 bg-[#f7faf8] px-4 py-14 sm:px-8 sm:py-20 lg:px-10">
          <div className="mx-auto max-w-7xl">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-sm font-bold uppercase tracking-[0.14em] text-[#009E60]">Un outil pour chaque métier</p>
              <h2 className="mt-3 text-3xl font-bold leading-tight text-[#123128] sm:text-4xl">Les modules disponibles</h2>
              <p className="mt-4 leading-7 text-slate-600">
                Des espaces spécialisés pour organiser vos opérations, que vous gériez un commerce, un service ou une activité de proximité.
              </p>
            </div>
            <div className="mt-8 grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:mt-10 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
              {platformModules.map(({ name, detail, icon: ModuleIcon }) => (
                <article key={name} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition hover:-translate-y-1 hover:shadow-md sm:p-5">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#eff8f3] text-[#009E60]">
                    <ModuleIcon size={21} aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 font-bold text-[#123128]">{name}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-500">{detail}</p>
                </article>
              ))}
            </div>
            <p className="mt-6 text-center text-sm text-slate-500">
              Les modules accessibles peuvent varier selon les services activés dans votre espace.
            </p>
          </div>
        </section>

        <section id="avantages" className="scroll-mt-8 bg-[#123128] px-4 py-14 text-white sm:px-8 sm:py-20 lg:px-10">
          <div className="mx-auto max-w-7xl">
            <div className="max-w-2xl">
              <p className="text-sm font-bold uppercase tracking-[0.14em] text-[#7ce0ae]">Et aussi</p>
              <h2 className="mt-3 text-3xl font-bold sm:text-4xl">Une gestion plus claire, à chaque étape.</h2>
            </div>
            <div className="mt-8 grid gap-3 sm:mt-10 sm:gap-4 md:grid-cols-3">
              {[
                { icon: BarChart3, title: 'Une vue d’ensemble', text: 'Retrouvez vos indicateurs clés et suivez votre activité depuis un tableau de bord unique.' },
                { icon: ShieldCheck, title: 'Des accès maîtrisés', text: 'Les responsables gèrent l’activation des modules et les demandes d’accès de leur équipe.' },
                { icon: Package, title: 'Des outils adaptés', text: 'Activez les services utiles à votre organisation et gérez vos données dans des espaces dédiés.' }
              ].map(({ icon: BenefitIcon, title, text }) => (
                <article key={title} className="rounded-2xl border border-white/10 bg-white/[0.06] p-5 sm:p-6">
                  <BenefitIcon size={24} className="text-[#7ce0ae]" aria-hidden="true" />
                  <h3 className="mt-4 text-lg font-bold">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-white/70">{text}</p>
                </article>
              ))}
            </div>
            <button
              type="button"
              className="group mt-8 inline-flex items-center gap-2 rounded-xl bg-[#009E60] px-5 py-3 font-bold text-white hover:bg-[#08ad6c]"
              onClick={() => {
                setAuthMode('register');
                setShowAuth(true);
                setError('');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              Créer mon espace
              <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
            </button>
          </div>
        </section>
        {showBackToTop && (
          <button
            type="button"
            aria-label="Retour en haut de page"
            title="Retour en haut"
            className="fixed bottom-4 right-4 z-20 grid h-12 w-12 place-items-center rounded-full bg-[#009E60] text-white shadow-lg transition hover:-translate-y-1 hover:bg-[#008653] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#009E60] sm:bottom-6 sm:right-6"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          >
            <ArrowUp size={21} aria-hidden="true" />
          </button>
        )}
        <footer className="border-t border-slate-200/80 bg-white">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-5 text-center sm:flex-row sm:px-8 sm:py-6 sm:text-left lg:px-10">
            <p className="text-sm text-slate-500">© 2026 SMG — Multiservice Gabon</p>
            <div className="flex items-center gap-2" aria-label="Réseaux sociaux">
              {[
                { name: 'Facebook', href: 'https://www.facebook.com/', icon: facebookIcon },
                { name: 'TikTok', href: 'https://www.tiktok.com/', icon: tiktokIcon },
                { name: 'YouTube', href: 'https://www.youtube.com/', icon: youtubeIcon },
                { name: 'WhatsApp', href: 'https://wa.me/', icon: whatsappIcon }
              ].map((social) => (
                <a
                  key={social.name}
                  href={social.href}
                  target="_blank"
                  rel="noreferrer"
                  className="grid h-10 w-10 place-items-center rounded-full border border-slate-200 bg-white transition hover:-translate-y-0.5 hover:border-[#009E60]/40 hover:shadow-sm"
                  aria-label={social.name}
                  title={social.name}
                >
                  <img src={social.icon} alt="" className="h-5 w-5 object-contain" />
                </a>
              ))}
            </div>
          </div>
        </footer>
        <AssistantChatWidget
          authenticated={false}
          messages={aiMessages}
          draft={aiDraft}
          submitting={aiSubmitting}
          error=""
          onDraftChange={setAiDraft}
          onSubmit={handleAiChatSubmit}
          onRequireAuth={() => {
            setShowAuth(true);
            window.requestAnimationFrame(() => {
              authFormRef.current?.scrollIntoView({
                behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
                block: 'center'
              });
            });
          }}
        />
      </main>
    );
  }

  function ModuleWorkspace({
    module,
    readOnly,
    canManageAccess,
    onBack
  }: {
    module: ModuleItem;
    readOnly: boolean;
    canManageAccess: boolean;
    onBack: () => void;
  }) {
    const [records, setRecords] = useState<ModuleRecord[]>([]);
    const [accessRequests, setAccessRequests] = useState<ModuleAccessRequest[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [formRecord, setFormRecord] = useState<ModuleRecord | null | undefined>(undefined);

    useEffect(() => {
      let active = true;
      setLoading(true);
      request<{ data: ModuleRecord[] }>(`/api/modules/${encodeURIComponent(module.slug)}/records`)
        .then(({ data }) => {
          if (active) setRecords(data);
        })
        .catch((cause: unknown) => {
          if (active) setError(cause instanceof Error ? cause.message : 'Impossible de charger les enregistrements.');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      if (canManageAccess) {
        request<{ data: ModuleAccessRequest[] }>(`/api/modules/${encodeURIComponent(module.slug)}/access-requests`)
          .then(({ data }) => {
            if (active) setAccessRequests(data);
          })
          .catch((cause: unknown) => {
            if (active) setError(cause instanceof Error ? cause.message : 'Impossible de charger les demandes d’accès.');
          });
      }

      return () => {
        active = false;
      };
    }, [module.slug, canManageAccess]);

    async function saveRecord(data: Record<string, unknown>) {
      setError('');
      setSaving(true);
      const editingRecord = formRecord;
      const path = `/api/modules/${encodeURIComponent(module.slug)}/records${editingRecord ? `/${encodeURIComponent(editingRecord.id)}` : ''}`;

      try {
        const record = await request<ModuleRecord>(path, {
          method: editingRecord ? 'PATCH' : 'POST',
          body: JSON.stringify({ data })
        });
        setRecords((currentRecords) => editingRecord
          ? currentRecords.map((currentRecord) => currentRecord.id === record.id ? record : currentRecord)
          : [record, ...currentRecords]);
        setFormRecord(undefined);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Impossible d’enregistrer cet élément.');
      } finally {
        setSaving(false);
      }
    }

    async function deleteRecord(record: ModuleRecord) {
      if (!window.confirm('Supprimer cet enregistrement ?')) return;
      setError('');

      try {
        await request(`/api/modules/${encodeURIComponent(module.slug)}/records/${encodeURIComponent(record.id)}`, {
          method: 'DELETE'
        });
        setRecords((currentRecords) => currentRecords.filter((currentRecord) => currentRecord.id !== record.id));
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Impossible de supprimer cet élément.');
      }
    }

    async function reviewAccessRequest(accessRequest: ModuleAccessRequest, status: 'APPROVED' | 'REJECTED') {
      setError('');
      try {
        await request(`/api/modules/${encodeURIComponent(module.slug)}/access-requests/${encodeURIComponent(accessRequest.id)}`, {
          method: 'PATCH',
          body: JSON.stringify({ status })
        });
        setAccessRequests((currentRequests) => currentRequests.map((currentRequest) =>
          currentRequest.id === accessRequest.id ? { ...currentRequest, status } : currentRequest
        ));
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Impossible de traiter cette demande.');
      }
    }

    return (
      <div className="mt-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <button type="button" className="text-sm font-semibold text-[#009E60] hover:underline" onClick={onBack}>
            ← Retour aux modules
          </button>
          {!readOnly && (
            <button
              type="button"
              className="rounded-xl bg-[#009E60] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#008653] disabled:opacity-50"
              onClick={() => {
                setError('');
                setFormRecord(null);
              }}
              disabled={module.fields.length === 0}
            >
              Ajouter un élément
            </button>
          )}
        </div>

        {error && <p role="alert" className="mb-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

        {readOnly && (
          <p className="mb-5 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-900">
            Vous avez un accès en lecture seule à ce module.
          </p>
        )}

        {canManageAccess && (
          <section className="mb-6 rounded-2xl bg-white p-5 shadow-sm">
            <h2 className="font-bold text-[#123128]">Demandes d’accès</h2>
            {accessRequests.filter((accessRequest) => accessRequest.status === 'PENDING').length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">Aucune demande en attente.</p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {accessRequests.filter((accessRequest) => accessRequest.status === 'PENDING').map((accessRequest) => (
                  <li key={accessRequest.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div>
                      <p className="font-semibold text-[#123128]">{accessRequest.user.name}</p>
                      <p className="text-sm text-slate-500">{accessRequest.user.email}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        className="rounded-lg bg-[#009E60] px-3 py-2 text-sm font-semibold text-white hover:bg-[#008653]"
                        onClick={() => void reviewAccessRequest(accessRequest, 'APPROVED')}
                      >
                        Approuver
                      </button>
                      <button
                        type="button"
                        className="rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
                        onClick={() => void reviewAccessRequest(accessRequest, 'REJECTED')}
                      >
                        Refuser
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {formRecord !== undefined && (
          <ModuleRecordForm
            key={formRecord?.id ?? 'new'}
            fields={module.fields}
            record={formRecord}
            saving={saving}
            onCancel={() => setFormRecord(undefined)}
            onSave={(data) => void saveRecord(data)}
          />
        )}

        {module.fields.length === 0 ? (
          <div className="rounded-2xl bg-white p-8 text-center shadow-sm">
            <p className="font-semibold text-[#123128]">Ce module n’a pas encore de formulaire configuré.</p>
          </div>
        ) : loading ? (
          <p className="py-12 text-center text-slate-500">Chargement des enregistrements…</p>
        ) : records.length === 0 ? (
          <div className="rounded-2xl bg-white p-10 text-center shadow-sm">
            <p className="font-semibold text-[#123128]">Aucun élément enregistré</p>
            {!readOnly && <p className="mt-2 text-sm text-slate-500">Ajoutez le premier élément pour commencer à utiliser ce module.</p>}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {records.map((record) => {
              const visibleFields = module.fields.filter((field) => {
                const value = record.data[field.key];
                return value !== undefined && value !== null && value !== '';
              }).slice(0, 5);

              return (
                <article key={record.id} className="rounded-2xl bg-white p-5 shadow-sm">
                  <dl className="space-y-3">
                    {visibleFields.map((field) => (
                      <div key={field.key}>
                        <dt className="text-xs font-medium text-slate-500">{field.label}</dt>
                        <dd className="mt-0.5 break-words text-sm font-semibold text-[#123128]">
                          {typeof record.data[field.key] === 'boolean'
                            ? (record.data[field.key] ? 'Oui' : 'Non')
                            : String(record.data[field.key])}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  <p className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-400">
                    Créé le {new Date(record.createdAt).toLocaleDateString('fr-FR')}
                  </p>
                  {!readOnly && (
                    <div className="mt-4 flex gap-2">
                      <button
                        type="button"
                        className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                        onClick={() => {
                          setError('');
                          setFormRecord(record);
                        }}
                      >
                        Modifier
                      </button>
                      <button
                        type="button"
                        className="rounded-lg px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
                        onClick={() => void deleteRecord(record)}
                      >
                        Supprimer
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  function ModuleRecordForm({
    fields,
    record,
    saving,
    onCancel,
    onSave
  }: {
    fields: ModuleField[];
    record: ModuleRecord | null;
    saving: boolean;
    onCancel: () => void;
    onSave: (data: Record<string, unknown>) => void;
  }) {
    const [values, setValues] = useState<Record<string, unknown>>(() => Object.fromEntries(
      fields.map((field) => [field.key, record?.data[field.key] ?? (field.type === 'boolean' ? false : '')])
    ));

    function updateValue(field: ModuleField, value: string | boolean) {
      setValues((currentValues) => ({
        ...currentValues,
        [field.key]: field.type === 'number' && typeof value === 'string' && value !== ''
          ? Number(value)
          : value
      }));
    }

    return (
      <form
        className="form-enter mb-6 rounded-2xl bg-white p-6 shadow-sm"
        onSubmit={(event) => {
          event.preventDefault();
          onSave(values);
        }}
      >
        <h2 className="text-lg font-bold text-[#123128]">
          {record ? 'Modifier l’élément' : 'Ajouter un élément'}
        </h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {fields.map((field) => {
            const value = values[field.key];
            const inputClass = 'mt-2 w-full rounded-xl border border-slate-200 px-4 py-3';
            const id = `module-field-${field.key}`;

            if (field.type === 'boolean') {
              return (
                <label key={field.key} className="flex items-center gap-3 text-sm font-semibold" htmlFor={id}>
                  <input
                    id={id}
                    type="checkbox"
                    checked={Boolean(value)}
                    onChange={(event) => updateValue(field, event.target.checked)}
                    className="h-4 w-4 accent-[#009E60]"
                  />
                  {field.label}
                </label>
              );
            }

            return (
              <label key={field.key} className={`block text-sm font-semibold ${field.type === 'textarea' ? 'sm:col-span-2' : ''}`} htmlFor={id}>
                {field.label}
                {field.type === 'textarea' ? (
                  <textarea
                    id={id}
                    className={inputClass}
                    value={String(value ?? '')}
                    onChange={(event) => updateValue(field, event.target.value)}
                    required={field.required}
                    rows={3}
                  />
                ) : field.type === 'select' ? (
                  <select
                    id={id}
                    className={inputClass}
                    value={String(value ?? '')}
                    onChange={(event) => updateValue(field, event.target.value)}
                    required={field.required}
                  >
                    <option value="">Choisir…</option>
                    {(field.options ?? []).map((option) => <option key={option} value={option}>{option}</option>)}
                  </select>
                ) : (
                  <input
                    id={id}
                    className={inputClass}
                    type={field.type === 'phone' ? 'tel' : field.type}
                    value={String(value ?? '')}
                    onChange={(event) => updateValue(field, event.target.value)}
                    required={field.required}
                  />
                )}
              </label>
            );
          })}
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            onClick={onCancel}
            disabled={saving}
          >
            Annuler
          </button>
          <button
            type="submit"
            className="rounded-xl bg-[#009E60] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#008653] disabled:opacity-60"
            disabled={saving}
          >
            {saving ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        </div>
      </form>
    );
  }

  if (user.tenant?.setupCompleted === false && (user.tenant.setupSkipped !== true || showSetup)) {
    return (
      <main className="min-h-screen bg-[#f4f7f5]">
        <header className="flex items-center justify-between bg-[#123128] px-5 py-4 text-white shadow-sm sm:px-8">
          <div className="flex items-center gap-3">
            <img src={smgLogo} alt="" className="h-10 w-10 rounded-full object-contain" />
            <div>
              <strong className="text-lg tracking-wide">SMG</strong>
              <p className="text-xs text-white/65">Multiservice Gabon</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="rounded-lg border border-white/25 px-3 py-2 text-sm hover:bg-white/10"
          >
            Déconnexion
          </button>
        </header>

        <section className="mx-auto max-w-xl px-5 py-12 sm:px-8">
          <p className="text-sm font-semibold text-[#009E60]">Dernière étape</p>
          <h1 className="mt-1 text-3xl font-bold text-[#123128]">Configurez votre espace</h1>
          <p className="mt-2 text-slate-500">Indiquez le nom de votre activité pour personnaliser votre espace.</p>
          <form onSubmit={handleSetupSubmit} className="form-enter mt-8 rounded-2xl bg-white p-6 shadow-sm">
            <label className="block text-sm font-semibold" htmlFor="activity-name">
              Nom de votre activité
              <input
                id="activity-name"
                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"
                type="text"
                autoComplete="organization"
                minLength={2}
                maxLength={100}
                value={activityName}
                onChange={(event) => setActivityName(event.target.value)}
                required
              />
            </label>
            {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            <button
              className="mt-6 w-full rounded-xl bg-[#009E60] px-4 py-3 font-semibold text-white hover:bg-[#008653] disabled:opacity-60"
              type="submit"
              disabled={setupSubmitting}
            >
              {setupSubmitting ? 'Enregistrement…' : 'Continuer'}
            </button>
            <button
              className="mt-3 w-full rounded-xl px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
              type="button"
              onClick={() => void handleSkipSetup()}
              disabled={setupSubmitting}
            >
              Passer pour le moment
            </button>
          </form>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f4f7f5]">
      <header className="flex items-center justify-between bg-[#123128] px-5 py-4 text-white shadow-sm sm:px-8">
        <div className="flex items-center gap-3">
          <img src={smgLogo} alt="" className="h-10 w-10 rounded-full object-contain" />
          <div>
            <strong className="text-lg tracking-wide">SMG</strong>
            <p className="text-xs text-white/65">Multiservice Gabon</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <nav className="flex gap-1" aria-label="Navigation principale">
            <button
              type="button"
              aria-current={activePage === 'dashboard' ? 'page' : undefined}
              onClick={() => setActivePage('dashboard')}
              className={`rounded-lg px-3 py-2 text-sm ${activePage === 'dashboard' ? 'bg-white/15 font-semibold' : 'text-white/75 hover:bg-white/10'}`}
            >
              Tableau de bord
            </button>
            <button
              type="button"
              aria-current={activePage === 'modules' || activePage === 'module' ? 'page' : undefined}
              onClick={() => {
                setActivePage('modules');
                void refreshModules();
              }}
              className={`rounded-lg px-3 py-2 text-sm ${activePage === 'modules' || activePage === 'module' ? 'bg-white/15 font-semibold' : 'text-white/75 hover:bg-white/10'}`}
            >
              Modules
            </button>
            <button
              type="button"
              aria-current={activePage === 'assistant' ? 'page' : undefined}
              onClick={() => {
                setActivePage('assistant');
                setError('');
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm ${activePage === 'assistant' ? 'bg-white/15 font-semibold' : 'text-white/75 hover:bg-white/10'}`}
            >
              <Bot size={16} aria-hidden="true" />
              Assistant IA
            </button>
          </nav>
          <span className="hidden text-sm text-white/80 sm:inline">{user.name}</span>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="rounded-lg border border-white/25 px-3 py-2 text-sm hover:bg-white/10"
          >
            Déconnexion
          </button>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
        <p className="text-sm font-semibold text-[#009E60]">
          {user.tenant?.setupCompleted === false ? 'Votre espace' : user.tenant?.name ?? 'Votre espace'}
        </p>
        <h1 className="mt-1 text-3xl font-bold text-[#123128]">
          {activePage === 'dashboard' ? 'Tableau de bord' : activePage === 'module' ? selectedModule?.name ?? 'Module' : activePage === 'assistant' ? 'Assistant IA' : 'Catalogue des modules'}
        </h1>
        <p className="mt-2 text-slate-500">
          {activePage === 'dashboard'
            ? `Bienvenue, ${user.name}. Voici un aperçu de votre activité.`
            : activePage === 'module'
              ? selectedModule?.description
              : activePage === 'assistant'
                ? 'Posez vos questions à l’assistant local de SMG.'
                : moduleAdmin
                  ? 'Activez les services utiles et gérez les demandes d’accès.'
                  : 'Demandez l’accès aux modules activés par votre responsable.'}
        </p>

        {user.tenant?.setupCompleted === false && (
          activePage === 'dashboard' && <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5">
            <p className="text-sm text-amber-900">Le nom de votre activité n’est pas encore renseigné.</p>
            <button
              type="button"
              className="rounded-xl bg-[#009E60] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#008653]"
              onClick={() => {
                setError('');
                setShowSetup(true);
              }}
            >
              Configurer maintenant
            </button>
          </div>
        )}

        {error && <p role="alert" className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

        {activePage === 'module' && selectedModule ? (
          <ModuleWorkspace
            key={selectedModule.slug}
            module={selectedModule}
            readOnly={!moduleAdmin}
            canManageAccess={moduleAdmin}
            onBack={() => {
              setActivePage('modules');
              void refreshModules();
            }}
          />
        ) : activePage === 'assistant' ? (
          <section className="mt-8 overflow-hidden rounded-2xl bg-white shadow-sm">
            <header className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-[#009E60]">
                <Bot size={21} aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-bold text-[#123128]">Assistant IA SMG</h2>
                <p className="text-xs text-slate-500">Propulsé par la copie locale d’Ollama du projet</p>
              </div>
            </header>
            <div className="max-h-[60vh] min-h-64 space-y-4 overflow-y-auto p-4 sm:min-h-80 sm:p-6" role="log" aria-live="polite" aria-label="Conversation avec l’assistant">
              {aiMessages.length === 0 ? (
                <div className="grid min-h-52 place-items-center text-center">
                  <div className="max-w-md">
                    <Sparkles size={28} className="mx-auto text-[#009E60]" aria-hidden="true" />
                    <h3 className="mt-3 font-semibold text-[#123128]">Comment puis-je vous aider ?</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-500">
                      Demandez des conseils ou de l’aide pour utiliser les modules SMG. L’assistant ne consulte pas les données de votre entreprise.
                    </p>
                  </div>
                </div>
              ) : (
                aiMessages.map((message, index) => (
                  <div key={`${index}-${message.role}`} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <p className={`max-w-[90%] whitespace-pre-wrap break-words rounded-2xl px-4 py-3 text-sm leading-6 sm:max-w-[80%] ${message.role === 'user' ? 'bg-[#009E60] text-white' : 'bg-slate-100 text-slate-800'}`}>
                      {message.content}
                    </p>
                  </div>
                ))
              )}
              {aiSubmitting && (
                <p className="text-sm text-slate-500" role="status">L’assistant réfléchit…</p>
              )}
            </div>
            <form onSubmit={handleAiChatSubmit} className="flex items-end gap-2 border-t border-slate-100 p-3 sm:gap-3 sm:p-4">
              <label className="sr-only" htmlFor="assistant-message">Votre message</label>
              <textarea
                id="assistant-message"
                value={aiDraft}
                onChange={(event) => setAiDraft(event.target.value)}
                placeholder="Écrivez votre question…"
                rows={2}
                maxLength={4000}
                className="max-h-40 min-h-12 flex-1 resize-y rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[#009E60] focus:ring-2 focus:ring-[#009E60]/15 sm:px-4"
                disabled={aiSubmitting}
              />
              <button
                type="submit"
                aria-label="Envoyer le message"
                className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[#009E60] text-white hover:bg-[#008653] disabled:cursor-not-allowed disabled:opacity-50"
                disabled={aiSubmitting || !aiDraft.trim()}
              >
                <Send size={18} aria-hidden="true" />
              </button>
            </form>
          </section>
        ) : activePage === 'dashboard' ? (
          <>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {dashboardCards.map(({ key, label, format }) => (
                <article key={key} className="rounded-2xl bg-white p-5 shadow-sm">
                  <p className="text-sm text-slate-500">{label}</p>
                  <strong className="mt-3 block text-2xl text-[#123128]">
                    {dashboard ? (format ? format(dashboard[key]) : dashboard[key].toLocaleString('fr-FR')) : '—'}
                  </strong>
                </article>
              ))}
            </div>
            <section className="mt-8 rounded-2xl bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-bold text-[#123128]">Mes modules</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {accessibleModules.length} module(s) accessible(s)
                  </p>
                </div>
                <button
                  type="button"
                  className="text-sm font-semibold text-[#009E60] hover:underline"
                  onClick={() => {
                    setActivePage('modules');
                    void refreshModules();
                  }}
                >
                  Parcourir le catalogue
                </button>
              </div>
              {accessibleModules.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {accessibleModules.map((module) => (
                    <button
                      key={module.slug}
                      type="button"
                      onClick={() => openModule(module)}
                      className="rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-800 hover:bg-emerald-100"
                    >
                      {module.name}
                    </button>
                  ))}
                </div>
              )}
            </section>
          </>
        ) : (
          <div className="mt-8">
            {modulesLoading ? (
              <p className="py-12 text-center text-slate-500">Chargement des modules…</p>
            ) : modules.length === 0 ? (
              <div className="rounded-2xl bg-white p-10 text-center shadow-sm">
                <h2 className="font-bold text-[#123128]">Aucun module disponible</h2>
                <p className="mt-2 text-sm text-slate-500">Les modules apparaîtront ici lorsqu’ils seront publiés.</p>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {modules.map((module) => {
                  const hasAccess = moduleAdmin || module.accessStatus === 'APPROVED';
                  const accessLabel = !module.active
                    ? (moduleAdmin ? 'Disponible' : 'Non activé')
                    : moduleAdmin
                      ? 'Activé'
                      : module.accessStatus === 'APPROVED'
                        ? 'Accès approuvé'
                        : module.accessStatus === 'PENDING'
                          ? 'En attente'
                          : module.accessStatus === 'REJECTED'
                            ? 'Demande refusée'
                            : 'Accès requis';

                  return (
                    <article key={module.slug} className="flex flex-col rounded-2xl bg-white p-5 shadow-sm">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span
                            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-sm font-bold text-white"
                            style={{ backgroundColor: module.color ?? '#009E60' }}
                            aria-hidden="true"
                          >
                            {module.name.slice(0, 2).toLocaleUpperCase('fr-FR')}
                          </span>
                          <h2 className="font-bold text-[#123128]">{module.name}</h2>
                        </div>
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${module.active && hasAccess ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                          {accessLabel}
                        </span>
                      </div>
                      <p className="mt-4 flex-1 text-sm leading-6 text-slate-600">
                        {module.description || 'Un module pour vous aider à gérer cette activité.'}
                      </p>
                      {!moduleAdmin && !module.active && (
                        <p className="mt-4 text-sm text-slate-500">Ce module doit d’abord être activé par un responsable.</p>
                      )}
                      <div className="mt-5 flex gap-2">
                        {module.active && hasAccess && (
                          <button
                            type="button"
                            className="flex-1 rounded-xl bg-[#009E60] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#008653]"
                            onClick={() => openModule(module)}
                          >
                            Ouvrir
                          </button>
                        )}
                        {moduleAdmin ? (
                          <button
                            type="button"
                            className="flex-1 rounded-xl border border-[#009E60] px-4 py-2.5 text-sm font-semibold text-[#009E60] hover:bg-emerald-50"
                            onClick={() => void handleModuleToggle(module)}
                          >
                            {module.active ? 'Désactiver' : 'Activer'}
                          </button>
                        ) : module.active && !hasAccess && (
                          <button
                            type="button"
                            className="flex-1 rounded-xl border border-[#009E60] px-4 py-2.5 text-sm font-semibold text-[#009E60] hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-60"
                            disabled={module.accessStatus === 'PENDING'}
                            onClick={() => void handleModuleJoin(module)}
                          >
                            {module.accessStatus === 'PENDING'
                              ? 'Demande envoyée'
                              : module.accessStatus === 'REJECTED'
                                ? 'Redemander l’accès'
                                : 'Rejoindre'}
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>
      {activePage !== 'assistant' && (
        <AssistantChatWidget
          authenticated
          messages={aiMessages}
          draft={aiDraft}
          submitting={aiSubmitting}
          error={error}
          onDraftChange={setAiDraft}
          onSubmit={handleAiChatSubmit}
        />
      )}
    </main>
  );
}