"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import {
  Command,
  Loader2,
  LogOut,
  Search,
  Settings,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";

import { RideOnLogo } from "@/app/components/rideon-logo";
import { useTenant } from "@/app/components/tenant-provider";
import { UserHeader } from "@/app/components/user-header";
import { NotificationPermissionToast } from "@/app/components/notifications/notification-permission-toast";
import { ActiveSharesLoginModal } from "@/app/components/active-shares-login-modal";
import { setupGlobalAudioUnlock } from "@/lib/notifications/sound";
import {
  installSessionExpiryGuard,
  notifyAuthChange,
  useCurrentUser,
} from "@/hooks/use-current-user";
import { isMasterAdmin, isManager } from "@/lib/auth";
import {
  getNavigationSections,
  SETTINGS_NAV_ITEM,
  type NavItem,
} from "@/lib/navigation";

const NAV_FALLBACK_TIMEOUT_MS = 12_000;

function SidebarNavItemContent({
  item,
  isActive,
  isPendingExternal,
  hasOtherPending,
  onLinkStatusChange,
}: {
  item: NavItem;
  isActive: boolean;
  isPendingExternal: boolean;
  hasOtherPending: boolean;
  onLinkStatusChange: (href: string, pending: boolean) => void;
}) {
  const { pending } = useLinkStatus();
  const prevPendingRef = useRef(false);
  const Icon = item.icon;
  const isLoading = !isActive && (pending || isPendingExternal);

  useEffect(() => {
    if (pending && !prevPendingRef.current) {
      onLinkStatusChange(item.href, true);
    } else if (!pending && prevPendingRef.current) {
      onLinkStatusChange(item.href, false);
    }
    prevPendingRef.current = pending;
  }, [item.href, pending, onLinkStatusChange]);

  return (
    <div
      className={`relative flex w-full items-center justify-between overflow-hidden rounded-xl px-3 py-2.5 text-xs font-semibold uppercase tracking-[.08em] transition-all duration-200 ${
        isLoading
          ? "bg-primary/15 text-foreground ring-1 ring-primary/40 shadow-sm shadow-primary/15"
          : isActive
            ? `bg-primary text-primary-foreground shadow-md shadow-primary/20 ${hasOtherPending ? "opacity-60" : ""}`
            : "text-muted-foreground hover:bg-secondary hover:text-foreground"
      }`}
    >
      <div className="flex min-w-0 items-center gap-3">
        {isLoading ? (
          <Loader2 className="size-4 shrink-0 animate-spin text-primary" />
        ) : (
          <Icon
            className={`size-4 shrink-0 transition-transform group-hover:scale-110 ${
              isActive ? "text-white" : "text-muted-foreground group-hover:text-primary"
            }`}
          />
        )}
        <span className="truncate">{item.label}</span>
      </div>

      {isLoading ? (
        <span className="ml-2 shrink-0 rounded bg-primary/20 px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wider text-primary uppercase animate-pulse">
          Abrindo
        </span>
      ) : (
        item.badge && (
          <span
            className={`ml-2 shrink-0 rounded px-1.5 py-0.5 text-[9px] font-black tracking-widest uppercase ${
              isActive
                ? "bg-black/30 text-white"
                : "bg-primary/20 text-primary border border-primary/30"
            }`}
          >
            {item.badge}
          </span>
        )
      )}

      {isLoading && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] overflow-hidden bg-primary/20"
        >
          <span className="rideon-nav-progress-bar block h-full w-1/2 rounded-full bg-primary" />
        </span>
      )}
    </div>
  );
}

function FooterSettingsButtonContent({
  isActive,
  isPendingExternal,
  onLinkStatusChange,
}: {
  isActive: boolean;
  isPendingExternal: boolean;
  onLinkStatusChange: (href: string, pending: boolean) => void;
}) {
  const { pending } = useLinkStatus();
  const prevPendingRef = useRef(false);
  const isLoading = !isActive && (pending || isPendingExternal);

  useEffect(() => {
    if (pending && !prevPendingRef.current) {
      onLinkStatusChange(SETTINGS_NAV_ITEM.href, true);
    } else if (!pending && prevPendingRef.current) {
      onLinkStatusChange(SETTINGS_NAV_ITEM.href, false);
    }
    prevPendingRef.current = pending;
  }, [pending, onLinkStatusChange]);

  return (
    <span
      className={`flex size-10 items-center justify-center rounded-xl border transition-all duration-200 ${
        isLoading
          ? "border-primary/40 bg-primary/15 text-primary"
          : isActive
            ? "border-primary bg-primary text-primary-foreground shadow-md shadow-primary/25"
            : "border-border/70 bg-card/60 text-muted-foreground hover:border-primary/40 hover:bg-secondary hover:text-foreground"
      }`}
    >
      {isLoading ? (
        <Loader2 className="size-4 animate-spin" />
      ) : (
        <Settings className="size-4 transition-transform group-hover:rotate-45" />
      )}
    </span>
  );
}

export function DashboardShell({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [pendingNav, setPendingNav] = useState<{
    href: string;
    fromPathname: string;
  } | null>(null);
  const pathname = usePathname();
  const currentUser = useCurrentUser();
  const { tenant } = useTenant();

  const pendingHref =
    pendingNav && pendingNav.fromPathname === pathname ? pendingNav.href : null;

  const handleLinkStatusChange = useCallback(
    (href: string, pending: boolean) => {
      if (pending) {
        setPendingNav({ href, fromPathname: pathname });
      } else {
        setPendingNav((prev) => (prev?.href === href ? null : prev));
      }
    },
    [pathname],
  );

  useEffect(() => {
    return setupGlobalAudioUnlock();
  }, []);

  // Any 401 from our API triggers an immediate session re-validation, so an
  // expired session redirects to /login with feedback instead of leaving an
  // empty, frozen dashboard.
  useEffect(() => {
    return installSessionExpiryGuard();
  }, []);

  // Safety net: if a client-side navigation never commits (e.g. the proxy
  // redirected it back to the current page, or the RSC request hung after the
  // session expired), stop showing the pending state and fall back to a full
  // page load so the server can answer properly (login redirect, etc.).
  useEffect(() => {
    if (!pendingHref) return;
    const timer = window.setTimeout(() => {
      setPendingNav(null);
      window.location.assign(pendingHref);
    }, NAV_FALLBACK_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [pendingHref]);

  // Redireciona imediatamente caso a sessão tenha expirado ou sido encerrada
  useEffect(() => {
    if (currentUser.status === "unauthenticated") {
      notifyAuthChange("logout");
      const target =
        pathname && pathname !== "/dashboard"
          ? `&from=${encodeURIComponent(pathname)}`
          : "";
      if (typeof window !== "undefined") {
        window.location.replace(`/login?expired=1${target}`);
      }
    }
  }, [currentUser.status, pathname]);

  const user = currentUser.status === "authenticated" ? currentUser.user : null;
  const role = user?.role;
  const master = isMasterAdmin(role);
  const manager = isManager(role);
  const canViewOccurrences = master || manager;
  const [occActiveBadge, setOccActiveBadge] = useState<string | undefined>(
    undefined,
  );

  useEffect(() => {
    if (!canViewOccurrences) return;
    let active = true;
    const loadStats = async () => {
      try {
        const res = await fetch("/api/occurrences/stats", { cache: "no-store" });
        if (!res.ok || !active) return;
        const json = (await res.json()) as {
          data?: { total_active?: number; critical_unassigned?: number };
        };
        const total = json?.data?.total_active ?? 0;
        const crit = json?.data?.critical_unassigned ?? 0;
        if (!active) return;
        if (crit > 0) {
          setOccActiveBadge(`${crit} CRÍT`);
        } else if (total > 0) {
          setOccActiveBadge(String(total));
        } else {
          setOccActiveBadge(undefined);
        }
      } catch {
        // ignore transient badge polling errors
      }
    };
    void loadStats();
    const timer = window.setInterval(loadStats, 25_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [canViewOccurrences]);

  const navSections = useMemo(
    () => getNavigationSections(role, { occActiveBadge }),
    [role, occActiveBadge],
  );

  const featureSections = useMemo(
    () => navSections.filter((section) => section.group === "features"),
    [navSections],
  );
  const managementSections = useMemo(
    () => navSections.filter((section) => section.group === "management"),
    [navSections],
  );
  const allNavItems = useMemo(
    () => [...navSections.flatMap((section) => section.items), SETTINGS_NAV_ITEM],
    [navSections],
  );

  const logout = async () => {
    setLoggingOut(true);
    try {
      notifyAuthChange("logout");
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      if (typeof window !== "undefined") {
        window.location.href = "/login";
      }
      setLoggingOut(false);
    }
  };

  // Enquanto a sessão está sendo verificada ou sendo encerrada, nunca exibe o painel ou dados inconsistentes
  if (
    currentUser.status === "loading" ||
    currentUser.status === "unauthenticated"
  ) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4 text-center">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-pulse">
            <RideOnLogo />
          </div>
          <div className="flex items-center gap-2.5">
            <div className="size-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
              {currentUser.status === "loading"
                ? "Verificando sessão..."
                : "Sessão encerrada. Redirecionando..."}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const email = user?.email || "piloto@rideon.com";
  const userInitials = email
    .split("@")[0]
    .slice(0, 2)
    .toUpperCase();

  const pendingItem = pendingHref
    ? allNavItems.find((item) => item.href === pendingHref) ?? null
    : null;
  const isNavigating = Boolean(pendingHref);
  const isSettingsActive = pathname.startsWith(SETTINGS_NAV_ITEM.href);
  const isSettingsPending = pendingHref === SETTINGS_NAV_ITEM.href;

  const handleNavClick = (
    event: MouseEvent<HTMLAnchorElement>,
    href: string,
    isActive: boolean,
  ) => {
    setMobileOpen(false);
    if (
      isActive ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    setPendingNav({ href, fromPathname: pathname });
  };

  const handleOpenQuickSearch = () => {
    setMobileOpen(false);
    setQuickSearchOpen(true);
  };

  const renderSection = (section: (typeof navSections)[number]) => (
    <div key={section.id} className="space-y-1">
      <p className="px-2.5 pb-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground/75">
        {section.title}
      </p>
      <div className="flex flex-col gap-1">
        {section.items.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href !== "/dashboard" && pathname.startsWith(item.href));
          const isPendingExternal = pendingHref === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={(event) => handleNavClick(event, item.href, isActive)}
              aria-current={isActive ? "page" : undefined}
              aria-busy={isPendingExternal && !isActive ? true : undefined}
              className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
            >
              <SidebarNavItemContent
                item={item}
                isActive={isActive}
                isPendingExternal={isPendingExternal}
                hasOtherPending={isNavigating && !isPendingExternal}
                onLinkStatusChange={handleLinkStatusChange}
              />
            </Link>
          );
        })}
      </div>
    </div>
  );

  const navigation = (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Quick Search Shortcut */}
      <div className="shrink-0 px-3 pt-3 pb-2">
        <button
          type="button"
          onClick={handleOpenQuickSearch}
          className="group flex w-full items-center justify-between gap-2 rounded-xl border border-border/70 bg-secondary/45 px-3 py-2 text-xs text-muted-foreground transition-all duration-200 hover:border-primary/40 hover:bg-secondary/80 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
        >
          <span className="flex min-w-0 items-center gap-2">
            <Search className="size-3.5 shrink-0 text-primary transition-transform group-hover:scale-110" />
            <span className="truncate font-medium">Busca rápida...</span>
          </span>
          <span className="flex shrink-0 items-center gap-0.5 rounded border border-border/70 bg-background/80 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
            <Command className="size-2.5" />
            <span>K</span>
          </span>
        </button>
      </div>

      {/* Navigation Links Grouped by Context */}
      <nav
        className="min-h-0 flex-1 overflow-y-auto px-3 py-2"
        aria-label="Navegação do Dashboard"
      >
        <div className="space-y-4">
          {featureSections.map(renderSection)}
        </div>

        {managementSections.length > 0 && (
          <div className="mt-4 space-y-4 border-t border-border/70 pt-4">
            {managementSections.map(renderSection)}
          </div>
        )}
      </nav>

      {/* Sidebar Footer: User Pill, Logout & Settings Icon */}
      <div className="shrink-0 space-y-2 border-t border-border/70 p-3">
        {/* User Mini Card */}
        <div className="flex items-center gap-2.5 rounded-xl border border-border/70 bg-card/60 p-2.5">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-xs font-bold text-white shadow-sm shadow-primary/30">
            {userInitials || "RO"}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold uppercase tracking-wide text-foreground">
              {email.split("@")[0]}
            </p>
            <p className="truncate font-mono text-[10px] text-muted-foreground">
              {master
                ? "Master Admin • Online"
                : manager
                  ? `${tenant.branding?.brand_name || "Gerente"} • Gestor`
                  : `${tenant.branding?.brand_name || "Piloto"} • Online`}
            </p>
          </div>
        </div>

        {/* Footer Actions: Logout + Settings Icon */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={logout}
            disabled={loggingOut}
            className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-border/70 px-3 text-xs font-semibold uppercase tracking-[.08em] text-muted-foreground transition-colors hover:border-red-500/30 hover:bg-red-500/10 hover:text-red-400"
          >
            <LogOut className="size-4" />
            <span>{loggingOut ? "Saindo..." : "Sair"}</span>
          </button>

          <Link
            href={SETTINGS_NAV_ITEM.href}
            onClick={(event) =>
              handleNavClick(event, SETTINGS_NAV_ITEM.href, isSettingsActive)
            }
            aria-label={SETTINGS_NAV_ITEM.label}
            title={SETTINGS_NAV_ITEM.label}
            aria-current={isSettingsActive ? "page" : undefined}
            aria-busy={isSettingsPending && !isSettingsActive ? true : undefined}
            className="group shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
          >
            <FooterSettingsButtonContent
              isActive={isSettingsActive}
              isPendingExternal={isSettingsPending}
              onLinkStatusChange={handleLinkStatusChange}
            />
          </Link>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Top Route Transition Progress Bar */}
      {isNavigating && (
        <div
          role="progressbar"
          aria-label={
            pendingItem ? `Carregando ${pendingItem.label}` : "Carregando página"
          }
          className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[2.5px] overflow-hidden bg-primary/20"
        >
          <div className="rideon-nav-progress-bar h-full w-1/2 rounded-full bg-primary shadow-[0_0_12px_var(--primary)]" />
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-border bg-card lg:flex">
        <div className="flex h-20 shrink-0 items-center border-b border-border px-5">
          <RideOnLogo />
        </div>
        {navigation}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm lg:hidden">
          <aside className="flex h-full w-72 flex-col border-r border-border bg-card shadow-2xl animate-in slide-in-from-left duration-200">
            <div className="flex h-20 shrink-0 items-center justify-between border-b border-border px-5">
              <RideOnLogo />
              <button
                onClick={() => setMobileOpen(false)}
                aria-label="Fechar menu"
                className="flex size-9 items-center justify-center rounded-lg border border-border bg-secondary text-muted-foreground hover:text-foreground"
              >
                <X className="size-5" />
              </button>
            </div>
            {navigation}
          </aside>
        </div>
      )}

      {/* Main Content Area with Modern User Header */}
      <div className="flex min-h-screen flex-col lg:ml-64">
        <UserHeader
          onMenuClick={() => setMobileOpen(true)}
          searchOpen={quickSearchOpen}
          onSearchOpenChange={setQuickSearchOpen}
        />
        <main
          aria-busy={isNavigating}
          className={`flex-1 p-3 transition-opacity duration-200 sm:p-4 ${
            isNavigating ? "opacity-65" : "opacity-100"
          }`}
        >
          {children}
        </main>
      </div>

      {/* Floating Navigation Feedback Pill (especially helpful on mobile after drawer closes) */}
      {pendingItem && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed bottom-4 right-4 z-50 flex items-center gap-2.5 rounded-full border border-primary/35 bg-card/95 px-3.5 py-2 text-xs font-semibold text-foreground shadow-lg shadow-black/40 backdrop-blur-md"
        >
          <Loader2 className="size-3.5 animate-spin text-primary" />
          <span>Carregando {pendingItem.label}...</span>
        </div>
      )}

      {/* Cross-Browser Native Notification Toast */}
      <NotificationPermissionToast />

      {/* Active Share Links Popup for Admins & Managers on Login */}
      <ActiveSharesLoginModal />
    </div>
  );
}
