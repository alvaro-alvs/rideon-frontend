"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search } from "lucide-react";

export interface ComboboxOption {
  value: string;
  label: string;
  description?: string;
  keywords?: string;
  disabled?: boolean;
}

export interface ComboboxProps {
  options: ComboboxOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  /**
   * When undefined, automatically enables search when options.length > 6.
   */
  searchable?: boolean;
  disabled?: boolean;
  required?: boolean;
  hasError?: boolean;
  ariaLabel?: string;
  icon?: ReactNode;
  className?: string;
  triggerClassName?: string;
  menuClassName?: string;
  align?: "left" | "right";
}

interface MenuPosition {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  openUpward: boolean;
}

export function Combobox({
  options,
  value,
  onChange,
  placeholder = "Selecione...",
  searchPlaceholder = "Buscar...",
  emptyMessage = "Nenhuma opção encontrada.",
  searchable,
  disabled = false,
  required = false,
  hasError = false,
  ariaLabel,
  icon,
  className = "",
  triggerClassName = "",
  menuClassName = "",
  align = "left",
}: ComboboxProps) {
  const listboxId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [menuPos, setMenuPos] = useState<MenuPosition | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const isSearchable = searchable ?? options.length > 6;

  const selected = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !isSearchable) return options;
    return options.filter((opt) => {
      const haystack = `${opt.label} ${opt.description ?? ""} ${opt.keywords ?? ""}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [options, query, isSearchable]);

  const activeIndex =
    filtered.length === 0 ? -1 : Math.min(highlightedIndex, filtered.length - 1);

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;
    const gap = 6;
    const spaceBelow = viewportHeight - rect.bottom - gap - 12;
    const spaceAbove = rect.top - gap - 12;
    const openUpward = spaceBelow < 200 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(
      140,
      Math.min(280, openUpward ? spaceAbove : spaceBelow),
    );

    const minMenuWidth = Math.max(rect.width, 180);
    let left = align === "right" ? rect.right - minMenuWidth : rect.left;
    if (left + minMenuWidth > viewportWidth - 8) {
      left = Math.max(8, viewportWidth - minMenuWidth - 8);
    }
    if (left < 8) left = 8;

    setMenuPos({
      top: openUpward ? rect.top - gap : rect.bottom + gap,
      left,
      width: rect.width,
      maxHeight,
      openUpward,
    });
  }, [align]);

  const closeDropdown = useCallback(() => {
    setOpen(false);
    setQuery("");
  }, []);

  const openDropdown = useCallback(() => {
    if (disabled) return;
    updatePosition();
    const idx = options.findIndex((opt) => opt.value === value && !opt.disabled);
    setHighlightedIndex(idx >= 0 ? idx : 0);
    setOpen(true);
  }, [disabled, options, updatePosition, value]);

  const selectOption = useCallback(
    (opt: ComboboxOption) => {
      if (opt.disabled) return;
      onChange(opt.value);
      closeDropdown();
      triggerRef.current?.focus();
    },
    [closeDropdown, onChange],
  );

  useEffect(() => {
    if (!open) return;

    updatePosition();
    const focusTimer = isSearchable
      ? setTimeout(() => searchInputRef.current?.focus(), 10)
      : undefined;

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      closeDropdown();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        closeDropdown();
        triggerRef.current?.focus();
      }
    };

    const handleReposition = () => updatePosition();

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, true);

    return () => {
      if (focusTimer) clearTimeout(focusTimer);
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
    };
  }, [open, isSearchable, updatePosition, closeDropdown]);

  // Keep highlighted option scrolled into view
  useEffect(() => {
    if (!open || activeIndex < 0 || !listRef.current) return;
    const item = listRef.current.children[activeIndex] as HTMLElement | undefined;
    item?.scrollIntoView({ block: "nearest" });
  }, [open, activeIndex]);

  const handleNavigationKey = (e: ReactKeyboardEvent) => {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openDropdown();
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (filtered.length === 0) return;
      setHighlightedIndex((prev) => (prev + 1) % filtered.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (filtered.length === 0) return;
      setHighlightedIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
    } else if (e.key === "Home") {
      e.preventDefault();
      if (filtered.length > 0) setHighlightedIndex(0);
    } else if (e.key === "End") {
      e.preventDefault();
      if (filtered.length > 0) setHighlightedIndex(filtered.length - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (activeIndex >= 0 && filtered[activeIndex]) {
        selectOption(filtered[activeIndex]);
      }
    } else if (e.key === "Tab") {
      closeDropdown();
    }
  };

  const isPlaceholder = !selected || selected.value === "";

  const menuContent =
    open && menuPos ? (
      <div
        ref={menuRef}
        id={listboxId}
        role="listbox"
        aria-label={ariaLabel}
        onKeyDown={!isSearchable ? handleNavigationKey : undefined}
        style={{
          position: "fixed",
          top: menuPos.openUpward ? undefined : menuPos.top,
          bottom: menuPos.openUpward ? window.innerHeight - menuPos.top : undefined,
          left: menuPos.left,
          minWidth: menuPos.width,
          zIndex: 9999,
        }}
        className={`max-w-[calc(100vw-16px)] overflow-hidden rounded-xl border border-border bg-card text-foreground shadow-2xl ring-1 ring-black/40 ${menuClassName}`}
      >
        {isSearchable && (
          <div className="border-b border-border/80 bg-background/60 p-2">
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-2.5 size-3.5 text-muted-foreground" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setHighlightedIndex(0);
                }}
                onKeyDown={handleNavigationKey}
                placeholder={searchPlaceholder}
                className="w-full rounded-lg border border-border/70 bg-background py-1.5 pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground/70 focus:border-primary focus:outline-none"
              />
            </div>
          </div>
        )}

        <div
          ref={listRef}
          style={{ maxHeight: menuPos.maxHeight }}
          className="overflow-y-auto p-1.5 space-y-0.5"
        >
          {filtered.length === 0 ? (
            <div className="px-3 py-4 text-center text-xs text-muted-foreground">
              {emptyMessage}
            </div>
          ) : (
            filtered.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isHighlighted = idx === activeIndex;
              return (
                <button
                  key={`${opt.value}-${idx}`}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  disabled={opt.disabled}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onClick={() => selectOption(opt)}
                  className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 ${
                    isSelected
                      ? "bg-primary/15 text-foreground font-semibold"
                      : isHighlighted
                        ? "bg-secondary text-foreground"
                        : "text-foreground/90 hover:bg-secondary/80"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate leading-snug">{opt.label}</div>
                    {opt.description && (
                      <div className="truncate text-[11px] text-muted-foreground">
                        {opt.description}
                      </div>
                    )}
                  </div>
                  {isSelected && (
                    <Check className="size-3.5 shrink-0 text-primary" />
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    ) : null;

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => (open ? closeDropdown() : openDropdown())}
        onKeyDown={handleNavigationKey}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        data-required={required || undefined}
        data-invalid={hasError || undefined}
        aria-label={ariaLabel}
        className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-xs transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
          open
            ? "border-primary bg-background ring-2 ring-primary/20"
            : hasError
              ? "border-red-500/80 bg-red-500/5 ring-2 ring-red-500/20 hover:border-red-500"
              : "border-border bg-background hover:border-primary/50"
        } ${triggerClassName}`}
      >
        <span className="flex min-w-0 flex-1 items-center gap-2">
          {icon && <span className="shrink-0 text-muted-foreground">{icon}</span>}
          <span
            className={`truncate ${
              isPlaceholder ? "text-muted-foreground" : "text-foreground"
            }`}
          >
            {selected ? selected.label : placeholder}
          </span>
        </span>
        <ChevronDown
          className={`size-3.5 shrink-0 text-muted-foreground transition-transform duration-150 ${
            open ? "rotate-180 text-primary" : ""
          }`}
        />
      </button>

      {typeof document !== "undefined" && menuContent
        ? createPortal(menuContent, document.body)
        : null}
    </div>
  );
}
