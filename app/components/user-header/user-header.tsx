"use client";

import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  Bike,
  Command,
  Cpu,
  LayoutDashboard,
  Menu,
  Search,
  Shield,
  Zap,
} from "lucide-react";

import { NotificationPopover } from "@/app/components/user-header/notification-popover";
import { UserDropdownMenu } from "@/app/components/user-header/user-dropdown-menu";
import { QuickSearchModal } from "@/app/components/user-header/quick-search-modal";
import { useCurrentUser } from "@/hooks/use-current-user";
import { isPlatformOrTenantAdmin } from "@/lib/auth";

interface UserHeaderProps {
  onMenuClick?: () => void;
  className?: string;
}

export function UserHeader({ onMenuClick, className = "" }: UserHeaderProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const pathname = usePathname();
  const currentUser = useCurrentUser();
  const isManagerOrAdmin =
    currentUser.status === "authenticated" &&
    isPlatformOrTenantAdmin(currentUser.user.role);

  // Listen for ⌘K / Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Determine current page metadata
  const getPageInfo = (path: string) => {
    if (path === "/dashboard") {
      return {
        title: "Visão Geral",
        category: "Central RideOn",
        icon: LayoutDashboard,
      };
    }
    if (path.startsWith("/dashboard/vehicles")) {
      return {
        title: "Meus Veículos",
        category: "Garagem",
        icon: Bike,
      };
    }
    if (path.startsWith("/dashboard/devices") || path.startsWith("/admin/devices")) {
      return {
        title: "Dispositivos & Telemetria",
        category: "Hardware GPS",
        icon: Cpu,
      };
    }
    if (path.startsWith("/dashboard/history")) {
      return {
        title: "Histórico de Rotas",
        category: "Telemetria",
        icon: Zap,
      };
    }
    if (path.startsWith("/dashboard/settings")) {
      return {
        title: "Configurações",
        category: "Conta & Segurança",
        icon: Shield,
      };
    }
    return {
      title: "Painel de Controle",
      category: "Central RideOn",
      icon: LayoutDashboard,
    };
  };

  const pageInfo = getPageInfo(pathname);
  const PageIcon = pageInfo.icon;

  return (
    <>
      <header
        className={`sticky top-0 z-30 flex h-20 items-center justify-between border-b border-border/80 bg-background/80 px-4 sm:px-6 lg:px-8 backdrop-blur-xl transition-all ${className}`}
      >
        {/* Left Side: Mobile Menu Button & Breadcrumb */}
        <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4 xl:flex-none">
          {onMenuClick && (
            <button
              type="button"
              onClick={onMenuClick}
              className="flex size-10 items-center justify-center rounded-lg border border-border/70 bg-card/60 text-muted-foreground hover:border-border hover:bg-secondary/70 hover:text-foreground lg:hidden transition-colors"
              aria-label="Abrir menu de navegação"
            >
              <Menu className="size-5" />
            </button>
          )}

          {/* Breadcrumb / Title with Live Badge */}
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="hidden size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary border border-primary/20 sm:flex">
              <PageIcon className="size-4" />
            </div>

            <div className="min-w-0">
              <p className="truncate text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
                {pageInfo.category}
              </p>
              <h1
                className="truncate whitespace-nowrap text-sm sm:text-base font-bold uppercase tracking-wider text-foreground"
                title={pageInfo.title}
              >
                {pageInfo.title}
              </h1>
            </div>
          </div>
        </div>

        {/* Center: Quick Search Trigger (Desktop) */}
        <div className="hidden md:flex min-w-0 shrink items-center px-3 xl:flex-1 xl:justify-center">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="group flex w-full max-w-md items-center gap-3 whitespace-nowrap rounded-xl border border-border/70 bg-secondary/50 px-3.5 py-2 text-xs text-muted-foreground hover:border-primary/40 hover:bg-secondary/80 hover:text-foreground transition-all duration-200"
          >
            <Search className="size-4 shrink-0 text-primary group-hover:scale-110 transition-transform" />
            <span className="flex-1 truncate text-left font-medium">
              <span className="xl:hidden">Buscar...</span>
              <span className="hidden xl:inline">Buscar páginas, veículos ou atalhos...</span>
            </span>
            <div className="hidden lg:flex shrink-0 items-center gap-0.5 rounded bg-background/80 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground border border-border/60">
              <Command className="size-2.5" />
              <span>K</span>
            </div>
          </button>
        </div>

        {/* Right Side: Quick Action + Notifications + User Animated Menu */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {/* Quick Search Trigger (Mobile icon only) */}
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="flex size-10 items-center justify-center rounded-lg border border-border/70 bg-card/60 text-muted-foreground hover:border-border hover:bg-secondary/70 hover:text-foreground md:hidden transition-colors"
            aria-label="Buscar"
          >
            <Search className="size-4" />
          </button>

          {/* Quick Action: Frota (Manager/Admin) ou Garagem (Rider) — ícone em telas intermediárias */}
          <Link
            href={isManagerOrAdmin ? "/admin/vehicles" : "/dashboard/vehicles"}
            aria-label={isManagerOrAdmin ? "Frota" : "Garagem"}
            title={isManagerOrAdmin ? "Frota" : "Garagem"}
            className="hidden sm:inline-flex size-10 xl:size-auto items-center justify-center gap-1.5 rounded-xl border border-primary/30 bg-primary/10 xl:px-3 xl:py-2 text-xs font-bold uppercase tracking-wider text-primary hover:bg-primary hover:text-white transition-all duration-200"
          >
            <Bike className="size-4 xl:size-3.5" />
            <span className="hidden xl:inline">{isManagerOrAdmin ? "Frota" : "Garagem"}</span>
          </Link>

          {/* Notifications Popover */}
          <NotificationPopover />

          {/* Animated User Dropdown Menu */}
          <UserDropdownMenu />
        </div>
      </header>

      {/* Global Quick Search Modal */}
      <QuickSearchModal
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
      />
    </>
  );
}
