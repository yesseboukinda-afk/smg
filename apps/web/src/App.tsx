import { useEffect, useRef, useState, type FormEvent } from 'react';
import { request, ApiError } from './lib/api';
import ModuleBuilder from './components/ModuleBuilder';
import AssistantChatWidget, { type AiMessage } from './components/AssistantChatWidget';
import BackToTopButton from './components/BackToTopButton';
import ModuleWorkspace from './components/ModuleWorkspace';
import type { AppNotification, ModuleCreateInput, ModuleItem } from './modules/types';
import {
  ArrowRight, BarChart3, BedDouble, Bell, Blocks, Bot, CarFront, CalendarDays, Cross, Eye, EyeOff,
  GlassWater, GraduationCap, Hammer, House, MapPinned, Package, Plus, Send, ShieldCheck, ShoppingBag, Sparkles,
  Menu, Utensils, UsersRound, WalletCards, Wrench, X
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
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [modulesLoading, setModulesLoading] = useState(false);
  const [activePage, setActivePage] = useState<'home' | 'dashboard' | 'modules' | 'module' | 'assistant' | 'notifications' | 'create-module'>('dashboard');
  const [aiMessages, setAiMessages] = useState<AiMessage[]>([]);
  const [aiDraft, setAiDraft] = useState('');
  const [aiSubmitting, setAiSubmitting] = useState(false);
  const [selectedModuleSlug, setSelectedModuleSlug] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [activityName, setActivityName] = useState('');
  const [offersActivity, setOffersActivity] = useState<boolean | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const authFormRef = useRef<HTMLFormElement>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [setupSubmitting, setSetupSubmitting] = useState(false);
  const [moduleSubmitting, setModuleSubmitting] = useState(false);
  const [showSetup, setShowSetup] = useState(false);
  const selectedModule = modules.find((module) => module.slug === selectedModuleSlug) ?? null;
  const accessibleModules = modules.filter((module) => module.active || module.canManage);

  useEffect(() => {
    let active = true;

    request<User>('/api/me')
      .then((currentUser) => {
        if (active) {
          setUser(currentUser);
          setActivePage('modules');
        }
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

  useEffect(() => {
    const setupBlocksApp = user?.tenant?.setupCompleted === false
      && (user.tenant.setupSkipped !== true || showSetup);
    if (!user || setupBlocksApp) {
      setNotifications([]);
      setUnreadNotificationCount(0);
      return;
    }

    let active = true;
    const refresh = () => {
      request<{ data: AppNotification[]; unreadCount: number }>('/api/notifications')
        .then((result) => {
          if (!active) return;
          setNotifications(result.data);
          setUnreadNotificationCount(result.unreadCount);
        })
        .catch((cause: unknown) => {
          if (active) setError(cause instanceof Error ? cause.message : 'Impossible de charger les notifications.');
        });
    };
    refresh();
    const interval = window.setInterval(refresh, 60_000);
    return () => {
      active = false;
      window.clearInterval(interval);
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
      setActivePage('modules');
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
      setNotifications([]);
      setUnreadNotificationCount(0);
      setShowSetup(false);
      setActivePage('dashboard');
      setSelectedModuleSlug(null);
      setActivityName('');
      setOffersActivity(null);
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
      setActivePage('modules');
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
      setActivePage('modules');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Impossible de passer cette étape.');
    } finally {
      setSetupSubmitting(false);
    }
  }

  async function refreshNotifications() {
    try {
      const result = await request<{ data: AppNotification[]; unreadCount: number }>('/api/notifications');
      setNotifications(result.data);
      setUnreadNotificationCount(result.unreadCount);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Impossible de charger les notifications.');
    }
  }

  async function handleNotificationRead(notification: AppNotification) {
    if (notification.readAt) return;
    try {
      await request(`/api/notifications/${encodeURIComponent(notification.id)}/read`, { method: 'PATCH' });
      setNotifications((current) => current.map((item) =>
        item.id === notification.id ? { ...item, readAt: new Date().toISOString() } : item
      ));
      setUnreadNotificationCount((count) => Math.max(0, count - 1));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Impossible de marquer la notification comme lue.');
    }
  }

  async function handleModuleToggle(module: ModuleItem) {
    setError('');
    try {
      const action = module.active ? 'deactivate' : 'activate';
      const result = await request<{ active: boolean }>(
        `/api/modules/${encodeURIComponent(module.slug)}/${action}`,
        { method: 'PATCH' }
      );
      setModules((currentModules) => currentModules.map((currentModule) =>
        currentModule.slug === module.slug
          ? {
            ...currentModule,
            active: result.active,
            canOpen: result.active || currentModule.canManage || user?.role === 'SUPER_ADMIN'
          }
          : currentModule
      ));
      if ((!result.active || !module.canOpen) && selectedModuleSlug === module.slug) {
        setSelectedModuleSlug(null);
        setActivePage('modules');
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Impossible de modifier ce module.');
    }
  }

  async function handleModuleCreate(input: ModuleCreateInput) {
    setError('');
    setModuleSubmitting(true);
    try {
      const module = await request<ModuleItem>('/api/modules', {
        method: 'POST',
        body: JSON.stringify(input)
      });
      setModules((currentModules) => [...currentModules, module].sort((a, b) => a.name.localeCompare(b.name, 'fr')));
      setSelectedModuleSlug(null);
      setActivePage('modules');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Impossible de créer le module.');
    } finally {
      setModuleSubmitting(false);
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
    if (!module.canOpen) return;
    setSelectedModuleSlug(module.slug);
    setActivePage('module');
    setMobileNavOpen(false);
    setError('');
  }

  if (loading) {
    return <main className="grid min-h-screen place-items-center text-slate-500">Chargement de votre espace…</main>;
  }

  if (!user || activePage === 'home') {
    return (
      <main className="min-h-screen w-full min-w-0 overflow-x-clip bg-surface text-ink">
        <header className="relative z-10 mx-auto flex w-full max-w-7xl min-w-0 items-center justify-between gap-2 px-3 py-4 sm:gap-3 sm:px-8 sm:py-5 lg:px-10">
          <button type="button" className="flex min-w-0 items-center gap-2 sm:gap-3" onClick={() => setShowAuth(false)} aria-label="Retour à l’accueil">
            <img src={smgLogo} alt="" className="h-10 w-10 shrink-0 rounded-full object-contain sm:h-11 sm:w-11" />
            <div className="text-left">
              <strong className="block text-base leading-none tracking-[0.16em] text-ink sm:text-lg sm:tracking-[0.18em]">SMG</strong>
              <span className="mt-1 hidden whitespace-nowrap text-[8px] font-semibold uppercase tracking-[0.06em] text-slate-500 min-[400px]:block sm:text-[10px] sm:tracking-[0.12em]">Multiservice Gabon</span>
            </div>
          </button>
          <nav className="hidden items-center gap-7 md:flex" aria-label="Navigation de la page">
            <a href="#plateforme" className="text-sm font-semibold text-slate-600 hover:text-brand">La plateforme</a>
            <a href="#modules" className="text-sm font-semibold text-slate-600 hover:text-brand">Nos modules</a>
            <a href="#avantages" className="text-sm font-semibold text-slate-600 hover:text-brand">Nos avantages</a>
          </nav>
          <div className="flex items-center gap-2">
            {user ? (
              <button
                type="button"
                className="shrink-0 whitespace-nowrap rounded-xl bg-ink px-2.5 py-2.5 text-xs font-semibold text-white shadow-lg shadow-ink/10 hover:bg-ink/90 sm:px-4 sm:text-sm"
                onClick={() => {
                  setActivePage('modules');
                  window.scrollTo({ top: 0, behavior: 'auto' });
                }}
              >
                Mon espace
              </button>
            ) : (
              <button
                type="button"
                className="shrink-0 whitespace-nowrap rounded-xl bg-ink px-2.5 py-2.5 text-xs font-semibold text-white shadow-lg shadow-ink/10 hover:bg-ink/90 sm:px-4 sm:text-sm"
                onClick={() => {
                  setAuthMode('login');
                  setShowAuth(true);
                  setError('');
                }}
              >
                Se connecter
              </button>
            )}
          </div>
        </header>

        <nav className="flex w-full max-w-full items-center justify-center gap-2 overflow-x-auto border-y border-slate-100 bg-white px-2 py-3 min-[360px]:gap-3 md:hidden" aria-label="Navigation de la page">
          <a href="#plateforme" className="shrink-0 text-xs font-semibold text-slate-600 hover:text-brand">La plateforme</a>
          <a href="#modules" className="shrink-0 text-xs font-semibold text-slate-600 hover:text-brand">Nos modules</a>
          <a href="#avantages" className="shrink-0 text-xs font-semibold text-slate-600 hover:text-brand">Nos avantages</a>
        </nav>

        <section className="relative mx-auto grid w-full max-w-7xl min-w-0 items-center gap-10 px-4 pb-10 pt-8 sm:gap-12 sm:px-8 sm:pb-12 lg:min-h-[calc(100svh-81px)] lg:grid-cols-[1.02fr_.98fr] lg:px-10">
          <div className="pointer-events-none absolute -left-44 top-10 h-80 w-80 rounded-full bg-brand/10 blur-3xl" />
          <div className="relative z-[1] w-full min-w-0 max-w-2xl">
            <h1 className="text-[clamp(2.5rem,10vw,3rem)] font-bold leading-[1.03] tracking-tight text-ink sm:text-6xl lg:text-[72px]">
              Pilotez votre entreprise
              <span className="block text-accent-strong">sans complexité.</span>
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
                    <FeatureIcon size={19} className="text-brand" />
                    <p className="mt-2 text-[11px] font-bold text-ink sm:mt-3 sm:text-sm">{String(title)}</p>
                    <p className="mt-1 text-[11px] leading-4 text-slate-500 sm:text-xs">{String(subtitle)}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {showAuth && !user ? (
            <form ref={authFormRef} onSubmit={handleAuthSubmit} className="form-enter order-first scroll-mt-4 relative z-[2] mx-auto w-full min-w-0 max-w-md rounded-[24px] border border-white bg-white p-5 shadow-[0_24px_80px_rgba(39,20,26,.16)] sm:rounded-[28px] sm:p-8 lg:order-last">
              <button type="button" className="mb-5 text-sm font-semibold text-slate-500 hover:text-ink" onClick={() => setShowAuth(false)}>
                ← Retour à l’accueil
              </button>
              <p className="text-sm font-bold text-brand">{authMode === 'register' ? 'NOUVEAU COMPTE' : 'BON RETOUR'}</p>
              <h2 className="mt-2 text-3xl font-bold text-ink">{authMode === 'register' ? 'Rejoignez SMG' : 'Connectez-vous'}</h2>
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
              <button className="mt-6 w-full rounded-xl bg-brand px-4 py-3 font-bold text-white hover:bg-brand-hover disabled:opacity-60" type="submit" disabled={submitting}>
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
                <button type="button" className="font-semibold text-brand hover:underline" onClick={() => { setAuthMode(authMode === 'register' ? 'login' : 'register'); setError(''); }}>
                  {authMode === 'register' ? 'Se connecter' : 'Créer un compte'}
                </button>
              </p>
            </form>
          ) : (
            <div className="relative mx-auto hidden h-[520px] w-full max-w-lg items-center justify-center lg:flex" aria-hidden="true">
              <div className="absolute inset-8 rounded-full bg-brand/10" />
              <div className="relative w-[88%] rotate-[-2deg] rounded-[28px] border border-white/80 bg-white p-5 shadow-[0_30px_90px_rgba(39,20,26,.16)]">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div>
                    <p className="text-xs font-semibold text-slate-400">Aujourd’hui</p>
                    <p className="mt-1 text-lg font-bold text-ink">Vue d’ensemble</p>
                  </div>
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-ink text-sm font-bold text-white">4M</span>
                </div>
                <div className="mt-5 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-brand-soft p-4">
                    <p className="text-xs text-slate-500">Encaissements</p>
                    <p className="mt-2 text-xl font-bold text-ink">1,240,000</p>
                    <p className="mt-1 text-xs font-bold text-brand">+18 % ce mois</p>
                  </div>
                  <div className="rounded-2xl bg-[#f4f6fb] p-4">
                    <p className="text-xs text-slate-500">Activités</p>
                    <p className="mt-2 text-xl font-bold text-ink">24</p>
                    <p className="mt-1 text-xs text-slate-500">Cette semaine</p>
                  </div>
                </div>
                <div className="mt-4 rounded-2xl border border-slate-100 p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-bold text-ink">Évolution</p>
                    <span className="text-xs text-slate-400">6 mois</span>
                  </div>
                  <div className="mt-5 flex h-28 items-end gap-3">
                    {[38, 52, 44, 68, 58, 86, 74, 92].map((height, index) => (
                      <div key={index} className={`flex-1 rounded-t-md ${index % 2 === 0 ? 'bg-brand' : 'bg-accent'}`} style={{ height: `${height}%`, opacity: 0.35 + index * 0.08 }} />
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
              <p className="text-sm font-bold uppercase tracking-[0.14em] text-brand">Une plateforme pensée pour vous</p>
              <h2 className="mt-3 max-w-xl text-3xl font-bold leading-tight text-ink sm:text-4xl">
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

        <section id="modules" className="scroll-mt-8 bg-surface px-4 py-14 sm:px-8 sm:py-20 lg:px-10">
          <div className="mx-auto max-w-7xl">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-sm font-bold uppercase tracking-[0.14em] text-brand">Un outil pour chaque métier</p>
              <h2 className="mt-3 text-3xl font-bold leading-tight text-ink sm:text-4xl">Les modules disponibles</h2>
              <p className="mt-4 leading-7 text-slate-600">
                Des espaces spécialisés pour organiser vos opérations, que vous gériez un commerce, un service ou une activité de proximité.
              </p>
            </div>
            <div className="mt-8 grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:mt-10 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
              {platformModules.map(({ name, detail, icon: ModuleIcon }) => (
                <article key={name} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition hover:-translate-y-1 hover:shadow-md sm:p-5">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-accent-soft text-accent">
                    <ModuleIcon size={21} aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 font-bold text-ink">{name}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-500">{detail}</p>
                </article>
              ))}
            </div>
            <p className="mt-6 text-center text-sm text-slate-500">
              Les modules accessibles peuvent varier selon les services activés dans votre espace.
            </p>
          </div>
        </section>

        <section id="avantages" className="scroll-mt-8 bg-ink px-4 py-14 text-white sm:px-8 sm:py-20 lg:px-10">
          <div className="mx-auto max-w-7xl">
            <div className="max-w-2xl">
              <p className="text-sm font-bold uppercase tracking-[0.14em] text-accent">Et aussi</p>
              <h2 className="mt-3 text-3xl font-bold sm:text-4xl">Une gestion plus claire, à chaque étape.</h2>
            </div>
            <div className="mt-8 grid gap-3 sm:mt-10 sm:gap-4 md:grid-cols-3">
              {[
                { icon: BarChart3, title: 'Une vue d’ensemble', text: 'Retrouvez vos indicateurs clés et suivez votre activité depuis un tableau de bord unique.' },
                { icon: ShieldCheck, title: 'Des accès maîtrisés', text: 'Les responsables gèrent l’activation des modules et les demandes d’accès de leur équipe.' },
                { icon: Package, title: 'Des outils adaptés', text: 'Activez les services utiles à votre organisation et gérez vos données dans des espaces dédiés.' }
              ].map(({ icon: BenefitIcon, title, text }) => (
                <article key={title} className="rounded-2xl border border-white/10 bg-white/[0.06] p-5 sm:p-6">
                  <BenefitIcon size={24} className="text-accent" aria-hidden="true" />
                  <h3 className="mt-4 text-lg font-bold">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-white/70">{text}</p>
                </article>
              ))}
            </div>
            <button
              type="button"
              className="group mt-8 inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 font-bold text-white hover:bg-brand-hover"
              onClick={() => {
                if (user) {
                  setActivePage('modules');
                } else {
                  setAuthMode('register');
                  setShowAuth(true);
                  setError('');
                }
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              {user ? 'Accéder à mes modules' : 'Créer mon espace'}
              <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
            </button>
          </div>
        </section>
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
                  className="grid h-10 w-10 place-items-center rounded-full border border-slate-200 bg-white transition hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-sm"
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
          authenticated={Boolean(user)}
          messages={aiMessages}
          draft={aiDraft}
          submitting={aiSubmitting}
          error={user ? error : ''}
          onDraftChange={setAiDraft}
          onSubmit={handleAiChatSubmit}
          onRequireAuth={!user ? () => {
            setShowAuth(true);
            window.requestAnimationFrame(() => {
              authFormRef.current?.scrollIntoView({
                behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
                block: 'center'
              });
            });
          } : undefined}
        />
        <BackToTopButton visible={showBackToTop} />
      </main>
    );
  }


  if (user.tenant?.setupCompleted === false && (user.tenant.setupSkipped !== true || showSetup)) {
    return (
      <main className="min-h-screen bg-surface">
        <header className="flex items-center justify-between bg-ink px-5 py-4 text-white shadow-sm sm:px-8">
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
          <p className="text-sm font-semibold text-brand">Configuration facultative</p>
          <h1 className="mt-1 text-3xl font-bold text-ink">Proposez-vous une activité ?</h1>
          <p className="mt-2 text-slate-500">
            Vous pouvez renseigner une activité ou passer cette étape pour accéder directement à votre espace.
          </p>
          <div className="form-enter mt-8 rounded-2xl bg-white p-6 shadow-sm">
            {offersActivity === true ? (
              <form onSubmit={handleSetupSubmit}>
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
                  className="mt-6 w-full rounded-xl bg-brand px-4 py-3 font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
                  type="submit"
                  disabled={setupSubmitting}
                >
                  {setupSubmitting ? 'Enregistrement…' : 'Enregistrer et continuer'}
                </button>
                <button
                  className="mt-3 w-full rounded-xl px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
                  type="button"
                  onClick={() => void handleSkipSetup()}
                  disabled={setupSubmitting}
                >
                  Je ne propose pas d’activité
                </button>
              </form>
            ) : (
              <>
                <p className="text-sm font-semibold text-ink">Souhaitez-vous ajouter une activité à votre espace ?</p>
                {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
                <button
                  className="mt-6 w-full rounded-xl bg-brand px-4 py-3 font-semibold text-white hover:bg-brand-hover"
                  type="button"
                  disabled={setupSubmitting}
                  onClick={() => setOffersActivity(true)}
                >
                  Oui, renseigner une activité
                </button>
                <button
                  className="mt-3 w-full rounded-xl px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
                  type="button"
                  onClick={() => void handleSkipSetup()}
                  disabled={setupSubmitting}
                >
                  {setupSubmitting ? 'Passage…' : 'Non, passer cette étape'}
                </button>
              </>
            )}
          </div>
        </section>
        <BackToTopButton visible={showBackToTop} />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-surface">
      <header className="flex items-center justify-between bg-ink px-5 py-4 text-white shadow-sm sm:px-8">
        <div className="flex items-center gap-3">
          <img src={smgLogo} alt="" className="h-10 w-10 rounded-full object-contain" />
          <div>
            <strong className="text-lg tracking-wide">SMG</strong>
            <p className="text-xs text-white/65">Multiservice Gabon</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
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

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-4 px-4 py-4 sm:gap-6 sm:px-8 sm:py-6 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8 lg:py-8">
        <div className="lg:hidden">
          <button
            type="button"
            className="flex min-h-11 w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-ink shadow-sm"
            aria-controls="mobile-module-navigation"
            aria-expanded={mobileNavOpen}
            onClick={() => setMobileNavOpen((open) => !open)}
          >
            <span className="inline-flex items-center gap-2">
              {mobileNavOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
              {mobileNavOpen ? 'Fermer la navigation' : 'Navigation et modules'}
            </span>
          </button>
        </div>
        <aside
          id="mobile-module-navigation"
          className={`${mobileNavOpen ? 'block' : 'hidden'} h-fit rounded-2xl bg-white p-4 shadow-sm lg:sticky lg:top-5 lg:block lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto`}
        >
          <nav className="grid grid-cols-4 gap-2 lg:grid-cols-1 lg:gap-1" aria-label="Navigation principale">
            <button
              type="button"
              aria-label="Accueil"
              title="Accueil"
              onClick={() => {
                setActivePage('home');
                setMobileNavOpen(false);
                setShowAuth(false);
                setError('');
                window.scrollTo({ top: 0, behavior: 'auto' });
              }}
              className="flex min-h-11 items-center justify-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-slate-600 hover:bg-slate-50 lg:w-full lg:justify-start"
            >
              <House className="shrink-0" size={18} aria-hidden="true" />
              <span className="sr-only lg:not-sr-only">Accueil</span>
            </button>
            <button
              type="button"
              aria-label="Tableau de bord"
              title="Tableau de bord"
              aria-current={activePage === 'dashboard' ? 'page' : undefined}
              onClick={() => {
                setActivePage('dashboard');
                setMobileNavOpen(false);
                window.scrollTo({ top: 0, behavior: 'auto' });
              }}
              className={`flex min-h-11 items-center justify-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm lg:w-full lg:justify-start ${activePage === 'dashboard' ? 'bg-brand-soft font-semibold text-brand-strong' : 'text-slate-600 hover:bg-slate-50'}`}
            >
              <BarChart3 className="shrink-0" size={18} aria-hidden="true" />
              <span className="sr-only lg:not-sr-only">Tableau de bord</span>
            </button>
            <button
              type="button"
              aria-label="Assistant IA"
              title="Assistant IA"
              aria-current={activePage === 'assistant' ? 'page' : undefined}
              onClick={() => {
                setActivePage('assistant');
                setMobileNavOpen(false);
                setError('');
              }}
              className={`flex min-h-11 items-center justify-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm lg:w-full lg:justify-start ${activePage === 'assistant' ? 'bg-brand-soft font-semibold text-brand-strong' : 'text-slate-600 hover:bg-slate-50'}`}
            >
              <Bot className="shrink-0" size={18} aria-hidden="true" />
              <span className="sr-only lg:not-sr-only">Assistant IA</span>
            </button>
            <button
              type="button"
              aria-label={unreadNotificationCount > 0
                ? `Notifications, ${unreadNotificationCount} non lues`
                : 'Notifications'}
              title="Notifications"
              aria-current={activePage === 'notifications' ? 'page' : undefined}
              onClick={() => {
                setActivePage('notifications');
                setMobileNavOpen(false);
                void refreshNotifications();
              }}
              className={`flex min-h-11 items-center justify-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm lg:w-full lg:justify-between ${activePage === 'notifications' ? 'bg-brand-soft font-semibold text-brand-strong' : 'text-slate-600 hover:bg-slate-50'}`}
            >
              <span className="inline-flex min-w-0 items-center gap-3">
                <span className="relative inline-flex shrink-0">
                  <Bell size={18} aria-hidden="true" />
                  {unreadNotificationCount > 0 && (
                    <span className="absolute -right-2 -top-2 grid h-4 min-w-4 place-items-center rounded-full bg-red-600 px-1 text-[9px] font-bold text-white lg:hidden">
                      {unreadNotificationCount}
                    </span>
                  )}
                </span>
                <span className="sr-only lg:not-sr-only">Notifications</span>
              </span>
              {unreadNotificationCount > 0 && (
                <span className="hidden rounded-full bg-red-100 px-2 py-0.5 text-xs font-bold text-red-700 lg:inline-flex">{unreadNotificationCount}</span>
              )}
            </button>
          </nav>

          <div className="mt-6 flex items-center justify-between px-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">Modules</h2>
            <button
              type="button"
              className="text-xs font-semibold text-brand hover:underline"
              onClick={() => {
                setActivePage('modules');
                setMobileNavOpen(false);
                void refreshModules();
              }}
            >
              Catalogue
            </button>
          </div>
          <div className="mt-2 grid gap-1">
            {modules.map((module) => (
              <div key={module.slug} className="flex min-w-0 items-center gap-1 rounded-xl p-1 hover:bg-slate-50">
                <button
                  type="button"
                  className={`min-w-0 flex-1 truncate rounded-lg px-2 py-2 text-left text-sm ${
                    activePage === 'module' && selectedModuleSlug === module.slug
                      ? 'font-semibold text-brand-strong'
                      : 'text-slate-700'
                  }`}
                  onClick={() => {
                    if (module.canOpen) openModule(module);
                    else {
                      setActivePage('modules');
                      setMobileNavOpen(false);
                    }
                  }}
                  title={module.name}
                >
                  {module.name}
                </button>
                {module.canSubscribe ? (
                  <button
                    type="button"
                    className={`shrink-0 rounded-lg px-2 py-1.5 text-xs font-semibold ${
                      module.active
                        ? 'text-slate-500 hover:bg-red-50 hover:text-red-700'
                        : 'bg-brand-soft text-brand-strong hover:bg-brand/10'
                    }`}
                    onClick={() => void handleModuleToggle(module)}
                    aria-label={module.active ? `Se désabonner de ${module.name}` : `Ajouter ${module.name}`}
                  >
                    {module.active ? 'Retirer' : 'Ajouter'}
                  </button>
                ) : module.canManage ? (
                  <span className="shrink-0 px-2 py-1 text-[10px] font-medium text-slate-400">Admin</span>
                ) : null}
              </div>
            ))}
            {!modulesLoading && modules.length === 0 && (
              <p className="px-2 py-3 text-xs text-slate-500">Aucun module disponible.</p>
            )}
          </div>
          <button
            type="button"
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-brand/50 px-3 py-3 text-sm font-semibold text-brand-strong hover:bg-brand-soft"
            onClick={() => {
              setError('');
              setActivePage('create-module');
              setMobileNavOpen(false);
            }}
          >
            <Plus size={17} aria-hidden="true" />
            Créer mon module
          </button>
        </aside>

      <section className="min-w-0 px-1 py-3 sm:px-2 lg:px-0 lg:py-2">
        <p className="text-sm font-semibold text-brand">
          {user.tenant?.setupCompleted === false ? 'Votre espace' : user.tenant?.name ?? 'Votre espace'}
        </p>
        <h1 className="mt-1 text-3xl font-bold text-ink">
          {activePage === 'dashboard'
            ? 'Tableau de bord'
            : activePage === 'module'
              ? selectedModule?.name ?? 'Module'
              : activePage === 'assistant'
                ? 'Assistant IA'
                : activePage === 'notifications'
                  ? 'Notifications'
                  : activePage === 'create-module'
                    ? 'Créer mon module'
                    : 'Catalogue des modules'}
        </h1>
        <p className="mt-2 text-slate-500">
          {activePage === 'dashboard'
            ? `Bienvenue, ${user.name}. Voici un aperçu de votre activité.`
            : activePage === 'module'
              ? selectedModule?.description
              : activePage === 'assistant'
                ? 'Posez vos questions à l’assistant local de SMG.'
                : activePage === 'notifications'
                  ? 'Retrouvez ici les nouveaux éléments et les changements d’étape de vos modules.'
                  : activePage === 'create-module'
                    ? 'Créez un module propre à votre espace, avec son formulaire, ses étapes et les droits par rôle.'
                    : 'Ajoutez les modules souhaités à votre espace ou désabonnez-vous sans supprimer vos données.'}
        </p>

        {user.tenant?.setupCompleted === false && user.tenant.setupSkipped !== true && (
          activePage === 'dashboard' && <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5">
            <p className="text-sm text-amber-900">Souhaitez-vous ajouter une activité à votre espace ?</p>
            <button
              type="button"
              className="rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover"
              onClick={() => {
                setError('');
                setShowSetup(true);
              }}
            >
              Configurer maintenant
            </button>
          </div>
        )}

        {error && activePage !== 'create-module' && <p role="alert" className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

        {activePage === 'module' && selectedModule ? (
          <ModuleWorkspace
            key={selectedModule.slug}
            module={selectedModule}
            onBack={() => {
              setActivePage('modules');
              void refreshModules();
            }}
          />
        ) : activePage === 'assistant' ? (
          <section className="mt-8 overflow-hidden rounded-2xl bg-white shadow-sm">
            <header className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-soft text-brand">
                <Bot size={21} aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-bold text-ink">Assistant IA SMG</h2>
                <p className="text-xs text-slate-500">Propulsé par la copie locale d’Ollama du projet</p>
              </div>
            </header>
            <div className="max-h-[60vh] min-h-64 space-y-4 overflow-y-auto p-4 sm:min-h-80 sm:p-6" role="log" aria-live="polite" aria-label="Conversation avec l’assistant">
              {aiMessages.length === 0 ? (
                <div className="grid min-h-52 place-items-center text-center">
                  <div className="max-w-md">
                    <Sparkles size={28} className="mx-auto text-brand" aria-hidden="true" />
                    <h3 className="mt-3 font-semibold text-ink">Comment puis-je vous aider ?</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-500">
                      Demandez des conseils ou de l’aide pour utiliser les modules SMG. L’assistant ne consulte pas les données de votre entreprise.
                    </p>
                  </div>
                </div>
              ) : (
                aiMessages.map((message, index) => (
                  <div key={`${index}-${message.role}`} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <p className={`max-w-[90%] whitespace-pre-wrap break-words rounded-2xl px-4 py-3 text-sm leading-6 sm:max-w-[80%] ${message.role === 'user' ? 'bg-brand text-white' : 'bg-slate-100 text-slate-800'}`}>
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
                className="max-h-40 min-h-12 flex-1 resize-y rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 sm:px-4"
                disabled={aiSubmitting}
              />
              <button
                type="submit"
                aria-label="Envoyer le message"
                className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand text-white hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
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
                  <strong className="mt-3 block text-2xl text-ink">
                    {dashboard ? (format ? format(dashboard[key]) : dashboard[key].toLocaleString('fr-FR')) : '—'}
                  </strong>
                </article>
              ))}
            </div>
            <section className="mt-8 rounded-2xl bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-bold text-ink">Mes modules</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {accessibleModules.length} module(s) accessible(s)
                  </p>
                </div>
                <button
                  type="button"
                  className="text-sm font-semibold text-brand hover:underline"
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
                      className="rounded-full bg-accent-soft px-3 py-1.5 text-sm font-medium text-accent-strong hover:bg-accent/15"
                    >
                      {module.name}
                    </button>
                  ))}
                </div>
              )}
            </section>
          </>
        ) : activePage === 'notifications' ? (
          <section className="mt-8 rounded-2xl bg-white p-5 shadow-sm">
            {notifications.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">Aucune notification pour le moment.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {notifications.map((notification) => (
                  <li key={notification.id}>
                    <button
                      type="button"
                      className={`w-full rounded-xl px-3 py-4 text-left hover:bg-slate-50 ${notification.readAt ? '' : 'bg-brand-soft/60'}`}
                      onClick={() => void handleNotificationRead(notification)}
                    >
                      <span className="flex items-start justify-between gap-4">
                        <span className="min-w-0">
                          <span className="block break-words font-semibold text-ink">{notification.title}</span>
                          <span className="mt-1 block break-words text-sm text-slate-600">{notification.message}</span>
                          {notification.moduleName && <span className="mt-1 block text-xs text-slate-400">{notification.moduleName}</span>}
                        </span>
                        <span className="shrink-0 text-xs text-slate-400">
                          {new Date(notification.createdAt).toLocaleDateString('fr-FR')}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : activePage === 'create-module' ? (
          <ModuleBuilder
            saving={moduleSubmitting}
            error={error}
            onCancel={() => {
              setError('');
              setActivePage('modules');
            }}
            onCreate={(input) => void handleModuleCreate(input)}
          />
        ) : (
          <div className="mt-8">
            {modulesLoading ? (
              <p className="py-12 text-center text-slate-500">Chargement des modules…</p>
            ) : modules.length === 0 ? (
              <div className="rounded-2xl bg-white p-10 text-center shadow-sm">
                <h2 className="font-bold text-ink">Aucun module disponible</h2>
                <p className="mt-2 text-sm text-slate-500">Les modules apparaîtront ici lorsqu’ils seront publiés.</p>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {modules.map((module) => {
                  const hasAccess = module.canOpen;
                  const accessLabel = module.active
                    ? 'Ajouté à mon espace'
                    : module.canManage
                      ? 'Administrateur'
                      : 'Disponible';

                  return (
                    <article key={module.slug} className="flex flex-col rounded-2xl bg-white p-5 shadow-sm">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex items-center gap-3">
                          <span
                            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-sm font-bold text-white"
                            style={{ backgroundColor: module.color ?? 'var(--color-brand)' }}
                            aria-hidden="true"
                          >
                            {module.name.slice(0, 2).toLocaleUpperCase('fr-FR')}
                          </span>
                          <h2 className="min-w-0 break-words font-bold text-ink">{module.name}</h2>
                        </div>
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${module.active ? 'bg-accent-soft text-accent-strong' : 'bg-slate-100 text-slate-600'}`}>
                          {accessLabel}
                        </span>
                      </div>
                      <p className="mt-4 flex-1 text-sm leading-6 text-slate-600">
                        {module.description || 'Un module pour vous aider à gérer cette activité.'}
                      </p>
                      <div className="mt-5 flex gap-2">
                        {hasAccess && (
                          <button
                            type="button"
                            className="flex-1 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover"
                            onClick={() => openModule(module)}
                          >
                            Ouvrir
                          </button>
                        )}
                        {module.canSubscribe && (
                          <button
                            type="button"
                            className={module.active
                              ? 'flex-1 rounded-xl border border-brand px-4 py-2.5 text-sm font-semibold text-brand hover:bg-brand-soft'
                              : 'flex-1 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover'}
                            onClick={() => void handleModuleToggle(module)}
                          >
                            {module.active ? 'Se désabonner' : 'Ajouter à mon espace'}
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
      </div>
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
      <BackToTopButton visible={showBackToTop} />
    </main>
  );
}