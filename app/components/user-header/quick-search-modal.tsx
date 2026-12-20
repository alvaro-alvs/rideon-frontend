"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  Command,
  Search,
  Sparkles,
  X,
} from "lucide-react";

import { useCurrentUser } from "@/hooks/use-current-user";
import {
  getQuickSearchEntries,
  type QuickSearchEntry,
} from "@/lib/navigation";

export function QuickSearchModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const router = useRouter();
  const currentUser = useCurrentUser();
  const role =
    currentUser.status === "authenticated" ? currentUser.user.role : undefined;

  const allEntries = useMemo(() => getQuickSearchEntries(role), [role]);

  // Filter items based on search query
  const filteredItems = useMemo(() => {
    if (!query.trim()) return allEntries;
    const q = query.toLowerCase();
    return allEntries.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.keywords?.some((kw) => kw.toLowerCase().includes(q)),
    );
  }, [allEntries, query]);

  // Group filtered items by context category while keeping flat index order
  const groupedItems = useMemo(() => {
    const groups: {
      category: string;
      items: { entry: QuickSearchEntry; flatIndex: number }[];
    }[] = [];
    const indexMap = new Map<string, number>();

    filteredItems.forEach((entry, flatIndex) => {
      const existingIdx = indexMap.get(entry.category);
      if (existingIdx !== undefined) {
        groups[existingIdx].items.push({ entry, flatIndex });
      } else {
        indexMap.set(entry.category, groups.length);
        groups.push({
          category: entry.category,
          items: [{ entry, flatIndex }],
        });
      }
    });

    return groups;
  }, [filteredItems]);

  const handleClose = () => {
    setQuery("");
    setSelectedIndex(0);
    onClose();
  };

  const handleQueryChange = (val: string) => {
    setQuery(val);
    setSelectedIndex(0);
  };

  const safeSelectedIndex =
    filteredItems.length === 0
      ? 0
      : Math.min(selectedIndex, filteredItems.length - 1);

  // Handle global shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        setQuery("");
        setSelectedIndex(0);
        onClose();
      }
      if (!isOpen || filteredItems.length === 0) return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) =>
          prev < filteredItems.length - 1 ? prev + 1 : 0,
        );
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) =>
          prev > 0 ? prev - 1 : filteredItems.length - 1,
        );
      } else if (e.key === "Enter" && filteredItems[safeSelectedIndex]) {
        e.preventDefault();
        router.push(filteredItems[safeSelectedIndex].href);
        setQuery("");
        setSelectedIndex(0);
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, filteredItems, safeSelectedIndex, router, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-20 sm:p-6 sm:pt-28">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={handleClose}
            className="fixed inset-0 bg-black/75 backdrop-blur-md"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -20 }}
            transition={{ type: "spring", damping: 25, stiffness: 350 }}
            className="relative w-full max-w-2xl overflow-hidden rounded-xl border border-border/90 bg-[#121212]/95 shadow-2xl shadow-black/80 backdrop-blur-2xl ring-1 ring-white/10"
          >
            {/* Top Red Glow Line */}
            <div className="h-0.5 w-full bg-gradient-to-r from-transparent via-primary to-transparent" />

            {/* Search Input Bar */}
            <div className="flex items-center gap-3 border-b border-border/80 px-4 py-3.5">
              <Search className="size-5 text-primary" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => handleQueryChange(e.target.value)}
                placeholder="Buscar páginas, gestão, alertas ou configurações..."
                className="w-full bg-transparent text-sm text-foreground placeholder:text-muted focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => handleQueryChange("")}
                  className="rounded p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              )}
              <div className="hidden items-center gap-1 rounded bg-secondary/80 px-2 py-0.5 font-mono text-[10px] text-muted-foreground sm:flex">
                <kbd>ESC</kbd>
              </div>
            </div>

            {/* Results List Grouped by Context */}
            <div className="max-h-[60vh] overflow-y-auto p-2">
              {groupedItems.length === 0 ? (
                <div className="py-12 text-center">
                  <Sparkles className="mx-auto size-8 text-muted-foreground/50" />
                  <p className="mt-2 text-sm font-medium text-foreground">
                    Nenhum resultado encontrado
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Tente buscar por &ldquo;ocorrências&rdquo;, &ldquo;clientes&rdquo;, &ldquo;financeiro&rdquo; ou &ldquo;configurações&rdquo;.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {groupedItems.map((group) => (
                    <div key={group.category} className="space-y-1">
                      <p className="px-3 pt-1 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground/75">
                        {group.category}
                      </p>
                      {group.items.map(({ entry: item, flatIndex }) => {
                        const Icon = item.icon;
                        const isSelected = flatIndex === safeSelectedIndex;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              router.push(item.href);
                              handleClose();
                            }}
                            onMouseEnter={() => setSelectedIndex(flatIndex)}
                            className={`group flex w-full items-center justify-between rounded-lg border px-3.5 py-2.5 text-left transition-all ${
                              isSelected
                                ? "border-primary/40 bg-primary/15 text-foreground"
                                : "border-transparent text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <div
                                className={`flex size-8 items-center justify-center rounded-md transition-colors ${
                                  isSelected
                                    ? "bg-primary text-white"
                                    : "bg-secondary text-muted-foreground group-hover:text-foreground"
                                }`}
                              >
                                <Icon className="size-4" />
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-semibold uppercase tracking-wider text-foreground">
                                    {item.title}
                                  </span>
                                  {item.badge && (
                                    <span className="rounded border border-primary/30 bg-primary/20 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-widest text-primary">
                                      {item.badge}
                                    </span>
                                  )}
                                </div>
                                <p className="line-clamp-1 text-[11px] text-muted-foreground">
                                  {item.subtitle}
                                </p>
                              </div>
                            </div>
                            <ArrowRight
                              className={`size-4 transition-transform ${
                                isSelected
                                  ? "translate-x-0.5 text-primary opacity-100"
                                  : "opacity-0 group-hover:opacity-60"
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between border-t border-border/80 bg-[#0d0d0d]/80 px-4 py-2.5 text-[11px] text-muted-foreground">
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1 font-mono">
                  <kbd className="rounded bg-secondary px-1.5 py-0.5 text-[10px]">
                    ↑↓
                  </kbd>
                  Navegar
                </span>
                <span className="flex items-center gap-1 font-mono">
                  <kbd className="rounded bg-secondary px-1.5 py-0.5 text-[10px]">
                    ENTER
                  </kbd>
                  Selecionar
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
                <Command className="size-3" />
                RideOn QuickNav
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
