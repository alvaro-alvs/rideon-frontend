"use client";

import { ExternalLink, ShieldCheck } from "lucide-react";

type InfinitePayBadgeProps = {
  className?: string;
};

/**
 * Compact, refined glassmorphic pill identifying external Credit Card checkout via InfinitePay.
 */
export function InfinitePayBadge({ className = "" }: InfinitePayBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-gradient-to-r from-emerald-500/[0.12] via-white/[0.04] to-teal-400/[0.10] px-2.5 py-1 text-[11px] font-medium text-foreground/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-sm ${className}`}
    >
      <span className="relative flex size-1.5 shrink-0">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-50" />
        <span className="relative inline-flex size-1.5 rounded-full bg-emerald-400" />
      </span>
      <ShieldCheck className="size-3.5 shrink-0 text-emerald-400" />
      <span className="text-muted-foreground">Checkout externo</span>
      <span className="text-white/25" aria-hidden="true">
        ·
      </span>
      <span className="font-display font-bold tracking-tight text-foreground">
        Infinite<span className="text-emerald-400">Pay</span>
      </span>
      <ExternalLink className="size-3 shrink-0 text-muted-foreground/80" />
    </span>
  );
}

type InfinitePayCardNoticeProps = {
  allowInstallments?: boolean;
};

/**
 * Subtle, transparent strip clarifying that Card payments open InfinitePay's hosted checkout
 * while PIX stays instant and native inside RideOn.
 */
export function InfinitePayCardNotice({ allowInstallments = false }: InfinitePayCardNoticeProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-white/[0.08] bg-gradient-to-r from-white/[0.03] via-emerald-500/[0.03] to-white/[0.02] px-3.5 py-2.5">
      <div className="flex flex-wrap items-center gap-2 text-[11px] leading-relaxed text-muted-foreground">
        <InfinitePayBadge />
        <span>
          Cartões de crédito{allowInstallments ? " (até 12x)" : ""}, Apple Pay e Google Pay são
          concluídos no ambiente seguro da{" "}
          <strong className="font-semibold text-foreground/90">InfinitePay</strong>, com retorno
          automático.
        </span>
      </div>
    </div>
  );
}
