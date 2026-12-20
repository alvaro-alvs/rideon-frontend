"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Bike, Command, Menu, Search } from "lucide-react";

import { NotificationPopover } from "@/app/components/user-header/notification-popover";
import { UserDropdownMenu } from "@/app/components/user-header/user-dropdown-menu";
import { QuickSearchModal } from "@/app/components/user-header/quick-search-modal";
import { useCurrentUser } from "@/hooks/use-current-user";
import { isPlatformOrTenantAdmin } from "@/lib/auth";
import { getPageMeta } from "@/lib/navigation";

interface UserHeaderProps {
  onMenuClick?: () => void;
  searchOpen?: boolean;
  onSearchOpenChange?: (open: boolean) => void;
  className?: string;
}

export function UserHeader({
  onMenuClick,
  searchOpen: controlledSearchOpen,
  onSearchOpenChange,
  className = "",
}: UserHeaderProps) {
  const [internalSearchOpen, setInternalSearchOpen] = useState(false);
  const pathname = usePathname();
  const currentUser = useCurrentUser();
  const role =
    currentUser.status === "authenticated" ? currentUser.user.role : undefined;
  const isManagerOrAdmin = isPlatformOrTenantAdmin(role);

  const isSearchOpen = controlledSearchOpen ?? internalSearchOpen;
  const setSearchOpen = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      const resolved = typeof next === "function" ? next(isSearchOpen) : next;
      if (onSearchOpenChange) {
        onSearchOpenChange(resolved);
      } else {
        setInternalSearchOpen(resolved);
      }
    },
    [isSearchOpen, onSearchOpenChange],
  );

  // Listen for ⌘K / Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [setSearchOpen]);

  const pageInfo = getPageMeta(pathname, role);
  const PageIcon = pageInfo.icon;

  return (
    <>
      <header
        className={`sticky top-0 z-30 flex h-20 items-center justify-between border-b border-border/80 bg-background/80 px-4 backdrop-blur-xl transition-all sm:px-6 lg:px-8 ${className}`}
      >
        {/* Left Side: Mobile Menu Button & Breadcrumb */}
        <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4 xl:flex-none">
          {onMenuClick && (
            <button
              type="button"
              onClick={onMenuClick}
              className="flex size-10 items-center justify-center rounded-lg border border-border/70 bg-card/60 text-muted-foreground transition-colors hover:border-border hover:bg-secondary/70 hover:text-foreground lg:hidden"
              aria-label="Abrir menu de navegação"
            >
              <Menu className="size-5" />
            </button>
          )}

          {/* Breadcrumb / Title with Context Category */}
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="hidden size-8 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary sm:flex">
              <PageIcon className="size-4" />
            </div>

            <div className="min-w-0">
              <p className="truncate text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
                {pageInfo.category}
              </p>
              <h1
                className="truncate whitespace-nowrap text-sm font-bold uppercase tracking-wider text-foreground sm:text-base"
                title={pageInfo.title}
              >
                {pageInfo.title}
              </h1>
            </div>
          </div>
        </div>

        {/* Center: Quick Search Trigger (Desktop) */}
        <div className="hidden min-w-0 shrink items-center px-3 md:flex xl:flex-1 xl:justify-center">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="group flex w-full max-w-md items-center gap-3 whitespace-nowrap rounded-xl border border-border/70 bg-secondary/50 px-3.5 py-2 text-xs text-muted-foreground transition-all duration-200 hover:border-primary/40 hover:bg-secondary/80 hover:text-foreground"
          >
            <Search className="size-4 shrink-0 text-primary transition-transform group-hover:scale-110" />
            <span className="flex-1 truncate text-left font-medium">
              <span className="xl:hidden">Buscar...</span>
              <span className="hidden xl:inline">
                Buscar páginas, gestão ou atalhos...
              </span>
            </span>
            <div className="hidden shrink-0 items-center gap-0.5 rounded border border-border/60 bg-background/80 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground lg:flex">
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
            className="flex size-10 items-center justify-center rounded-lg border border-border/70 bg-card/60 text-muted-foreground transition-colors hover:border-border hover:bg-secondary/70 hover:text-foreground md:hidden"
            aria-label="Buscar"
          >
            <Search className="size-4" />
          </button>

          {/* Quick Action: Frota (Manager/Admin) ou Garagem (Rider) */}
          <Link
            href={isManagerOrAdmin ? "/admin/vehicles" : "/dashboard/vehicles"}
            aria-label={isManagerOrAdmin ? "Frota" : "Garagem"}
            title={isManagerOrAdmin ? "Frota" : "Garagem"}
            className="hidden size-10 items-center justify-center gap-1.5 rounded-xl border border-primary/30 bg-primary/10 text-xs font-bold uppercase tracking-wider text-primary transition-all duration-200 hover:bg-primary hover:text-white sm:inline-flex xl:size-auto xl:px-3 xl:py-2"
          >
            <Bike className="size-4 xl:size-3.5" />
            <span className="hidden xl:inline">
              {isManagerOrAdmin ? "Frota" : "Garagem"}
            </span>
          </Link>

          {/* Notifications Popover */}
          <NotificationPopover />

          {/* Animated User Dropdown Menu */}
          <UserDropdownMenu />
        </div>
      </header>

      {/* Global Quick Search Modal */}
      <QuickSearchModal
        isOpen={isSearchOpen}
        onClose={() => setSearchOpen(false)}
      />
    </>
  );
}
