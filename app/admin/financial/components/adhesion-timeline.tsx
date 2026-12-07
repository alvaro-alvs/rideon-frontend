"use client";

import { useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Cpu,
  Lock,
  PartyPopper,
  Plus,
  Receipt,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Wifi,
  Wrench,
} from "lucide-react";

import {
  formatBillingCycleLabel,
  formatCurrencyCents,
  PAYMENT_METHOD_LABELS,
  PLAN_CATEGORY_SHORT_LABELS,
} from "@/lib/financial-format";
import type {
  AdhesionStageKey,
  OnboardingReadModel,
  PlanCategory,
  StageChargeView,
  TimelineStepView,
} from "@/lib/types/financial";

function formatShortDate(iso?: string): string {
  if (!iso) return "—";
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (dateOnly) {
    return `${dateOnly[3]}/${dateOnly[2]}/${dateOnly[1]}`;
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("pt-BR");
}

function StageIcon({
  stageKey,
  className,
}: {
  stageKey: AdhesionStageKey;
  className?: string;
}) {
  switch (stageKey) {
    case "tracker_equipment":
      return <Cpu className={className} />;
    case "installation_labor":
      return <Wrench className={className} />;
    case "m2m_data_plan":
      return <Wifi className={className} />;
    default:
      return <PartyPopper className={className} />;
  }
}

interface AdhesionTimelineProps {
  onboarding: OnboardingReadModel;
  busyAction: string | null;
  onCreateCharge: (step: TimelineStepView) => void;
  onApproveStage: (step: TimelineStepView, charge?: StageChargeView) => void;
  onApproveUnifiedCharge?: (charge: StageChargeView) => void;
  onToggleWaiver: (step: TimelineStepView, waived: boolean) => void;
  onDeleteCharge: (invoiceId: string) => void;
}

export function AdhesionTimeline({
  onboarding,
  busyAction,
  onCreateCharge,
  onApproveStage,
  onApproveUnifiedCharge,
  onToggleWaiver,
  onDeleteCharge,
}: AdhesionTimelineProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [manualOpenMap, setManualOpenMap] = useState<Record<string, boolean>>(
    {},
  );

  const billableSteps = (onboarding.timeline ?? []).filter(
    (st) => st.key !== "all_ready",
  );

  const isStepExpanded = (step: TimelineStepView) => {
    const mapKey = `${onboarding.rider_id}:${step.key}`;
    if (mapKey in manualOpenMap) {
      return manualOpenMap[mapKey];
    }
    // Automatically focus on actionable steps; collapse already-completed or locked ones
    return (
      step.status === "awaiting_payment" ||
      step.status === "overdue" ||
      step.status === "current"
    );
  };

  const toggleStep = (step: TimelineStepView) => {
    const mapKey = `${onboarding.rider_id}:${step.key}`;
    const current = isStepExpanded(step);
    setManualOpenMap((prev) => ({ ...prev, [mapKey]: !current }));
  };

  return (
    <div className="space-y-4">
      {/* Clean Smooth Progress Header */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-foreground">
            Etapas da Adesão
          </span>
          <span className="font-mono text-[11px] text-muted-foreground">
            {onboarding.completed_stages}/{onboarding.total_billable_stages}{" "}
            concluídas • {onboarding.progress_percent}%
          </span>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
            style={{ width: `${onboarding.progress_percent}%` }}
          />
        </div>
      </div>

      {/* Soft Completion Banner when 100% Ready */}
      {onboarding.is_all_ready && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-emerald-500/15 via-emerald-500/[0.06] to-transparent px-4 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-white">
              <ShieldCheck className="size-5" />
            </div>
            <div>
              <h4 className="font-display text-sm font-bold text-emerald-300">
                Tudo Pronto! Proteção e monitoramento liberados
              </h4>
              <p className="text-[11px] text-emerald-100/75">
                {onboarding.completed_at
                  ? `Adesão concluída em ${formatShortDate(onboarding.completed_at)}`
                  : "Todas as etapas financeiras foram aprovadas"}
              </p>
            </div>
          </div>

          <div className="font-mono text-sm font-bold text-emerald-300">
            {formatCurrencyCents(onboarding.paid_total_cents)}
          </div>
        </div>
      )}

      {/* Unified Adhesion Charge Cards */}
      {(onboarding.unified_charges?.length ?? 0) > 0 && (
        <div className="space-y-2">
          {onboarding.unified_charges!.map((ch) => {
            const chPaid = ch.status === "paid" || Boolean(ch.paid_at);
            const chOverdue = !chPaid && ch.status === "overdue";
            const isDeleting = confirmDeleteId === ch.invoice_id;
            const covered = ch.covered_stages ?? [];

            return (
              <div
                key={ch.invoice_id}
                className={`rounded-2xl border p-4 transition-colors ${
                  chPaid
                    ? "border-emerald-500/25 bg-emerald-500/[0.05]"
                    : chOverdue
                      ? "border-rose-500/30 bg-rose-500/[0.05]"
                      : "border-primary/25 bg-primary/[0.06]"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-primary/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary">
                        <Receipt className="size-3" />
                        Cobrança Unificada
                      </span>
                      {chPaid ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                          <CheckCircle2 className="size-2.5" />
                          Pago
                        </span>
                      ) : chOverdue ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-300">
                          <AlertCircle className="size-2.5" />
                          Vencida
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                          <Clock className="size-2.5" />
                          Aguardando pgto
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="text-sm font-bold text-foreground">
                        {ch.plan_name}
                      </span>
                      <span className="font-mono text-sm font-bold text-foreground">
                        {formatCurrencyCents(ch.amount_cents)}
                      </span>
                    </div>

                    {covered.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {covered.map((stageKey) => {
                          const label =
                            PLAN_CATEGORY_SHORT_LABELS[
                              stageKey as PlanCategory
                            ] ?? stageKey;
                          const part = ch.stage_breakdown?.[stageKey];
                          return (
                            <span
                              key={stageKey}
                              className="inline-flex items-center gap-1 rounded-lg bg-background/60 px-2 py-0.5 text-[11px] text-muted-foreground"
                            >
                              <span>{label}</span>
                              {typeof part === "number" && (
                                <strong className="font-mono text-foreground">
                                  {part === 0
                                    ? "Cortesia"
                                    : formatCurrencyCents(part)}
                                </strong>
                              )}
                            </span>
                          );
                        })}
                      </div>
                    )}

                    <div className="text-[11px] text-muted-foreground">
                      {formatBillingCycleLabel(
                        ch.billing_cycle,
                        ch.allow_installments,
                      )}{" "}
                      •{" "}
                      {chPaid
                        ? `Pago em ${formatShortDate(ch.paid_at || ch.due_date)} (${PAYMENT_METHOD_LABELS[ch.payment_method] || ch.payment_method})`
                        : `Vence em ${formatShortDate(ch.due_date)}`}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {!chPaid && onApproveUnifiedCharge && (
                      <button
                        type="button"
                        onClick={() => onApproveUnifiedCharge(ch)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-emerald-500 cursor-pointer"
                      >
                        <CheckCircle2 className="size-3" />
                        Aprovar
                      </button>
                    )}

                    {isDeleting ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={busyAction === `del:${ch.invoice_id}`}
                          onClick={() => {
                            setConfirmDeleteId(null);
                            onDeleteCharge(ch.invoice_id);
                          }}
                          className="rounded-lg bg-rose-500/20 px-2 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/30 cursor-pointer"
                        >
                          Excluir
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg bg-white/[0.06] px-2 py-1 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
                        >
                          Não
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        title="Excluir cobrança unificada"
                        onClick={() => setConfirmDeleteId(ch.invoice_id)}
                        className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-rose-500/15 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Focused Stage List — Actionable Expanded, Completed/Locked Compact */}
      <div className="space-y-2">
        {billableSteps.map((step) => {
          const isGreen = step.is_green;
          const isWaiting =
            step.status === "awaiting_payment" || step.status === "overdue";
          const isOverdue = step.status === "overdue";
          const isCurrent = step.status === "current";
          const expanded = isStepExpanded(step);

          const displayAmount = step.waived
            ? "Isento"
            : formatCurrencyCents(
                step.billed_amount_cents > 0
                  ? step.billed_amount_cents
                  : step.suggested_amount_cents,
              );

          return (
            <div
              key={step.key}
              className={`rounded-2xl transition-colors ${
                expanded
                  ? isWaiting
                    ? "bg-amber-500/[0.05] p-4"
                    : isCurrent
                      ? "bg-white/[0.045] p-4"
                      : isGreen
                        ? "bg-emerald-500/[0.05] p-4"
                        : "bg-white/[0.03] p-4"
                  : "bg-white/[0.025] px-3.5 py-2.5 hover:bg-white/[0.04]"
              }`}
            >
              {/* Clickable Stage Header */}
              <button
                type="button"
                onClick={() => toggleStep(step)}
                className="flex w-full items-center justify-between gap-3 text-left cursor-pointer"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={`flex size-7 shrink-0 items-center justify-center rounded-full transition ${
                      isGreen
                        ? "bg-emerald-500/20 text-emerald-400"
                        : isOverdue
                          ? "bg-rose-500/20 text-rose-400"
                          : isWaiting
                            ? "bg-amber-500/20 text-amber-300"
                            : isCurrent
                              ? "bg-primary text-white"
                              : "bg-white/[0.06] text-muted-foreground"
                    }`}
                  >
                    {isGreen ? (
                      <Check className="size-3.5 stroke-[2.75]" />
                    ) : !step.unlocked ? (
                      <Lock className="size-3" />
                    ) : (
                      <StageIcon stageKey={step.key} className="size-3.5" />
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`truncate text-xs font-semibold ${
                          isGreen
                            ? "text-foreground/90"
                            : !step.unlocked
                              ? "text-muted-foreground"
                              : "text-foreground"
                        }`}
                      >
                        {step.step_number}. {step.title}
                      </span>

                      {isOverdue && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-300">
                          <AlertCircle className="size-2.5" />
                          Vencida
                        </span>
                      )}
                      {step.status === "awaiting_payment" && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                          <Clock className="size-2.5" />
                          Aguardando pgto
                        </span>
                      )}
                      {isCurrent && (
                        <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary">
                          Etapa atual
                        </span>
                      )}
                    </div>

                    {expanded && (
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {step.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2.5">
                  <div className="text-right">
                    <span
                      className={`font-mono text-xs font-semibold ${
                        isGreen
                          ? "text-emerald-400"
                          : isWaiting
                            ? "text-amber-300"
                            : !step.unlocked
                              ? "text-muted-foreground"
                              : "text-foreground"
                      }`}
                    >
                      {displayAmount}
                    </span>
                    {!expanded && isGreen && (
                      <span className="ml-1.5 hidden text-[10px] text-emerald-400/75 sm:inline">
                        • {step.waived ? "isenta" : "pago"}
                      </span>
                    )}
                  </div>

                  <ChevronDown
                    className={`size-3.5 text-muted-foreground transition-transform ${
                      expanded ? "rotate-180" : ""
                    }`}
                  />
                </div>
              </button>

              {/* Expanded Details & Actions */}
              {expanded && (
                <div className="mt-3.5 space-y-3 pl-10">
                  {step.waived && step.waived_reason && (
                    <div className="rounded-xl bg-emerald-500/10 px-3 py-2 text-[11px] text-emerald-200">
                      {step.waived_reason}
                    </div>
                  )}

                  {/* Clean Borderless Charge Rows */}
                  {step.charges.length > 0 && (
                    <div className="space-y-1.5">
                      {step.charges.map((ch) => {
                        const chPaid =
                          ch.status === "paid" || Boolean(ch.paid_at);
                        const isDeleting = confirmDeleteId === ch.invoice_id;

                        if (ch.is_unified) {
                          return (
                            <div
                              key={ch.invoice_id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-background/40 px-3 py-2 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2 font-medium text-foreground">
                                  <span className="rounded-md bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                                    Incluso na cobrança unificada
                                  </span>
                                  <span className="font-mono font-semibold text-foreground">
                                    {(ch.stage_amount_cents ?? 0) === 0
                                      ? "Cortesia"
                                      : formatCurrencyCents(
                                          ch.stage_amount_cents ?? 0,
                                        )}
                                  </span>
                                </div>
                                <div className="mt-0.5 text-[11px] text-muted-foreground">
                                  Total da fatura:{" "}
                                  <span className="font-mono">
                                    {formatCurrencyCents(ch.amount_cents)}
                                  </span>{" "}
                                  •{" "}
                                  {chPaid
                                    ? `Pago em ${formatShortDate(ch.paid_at || ch.due_date)}`
                                    : `Vence em ${formatShortDate(ch.due_date)}`}
                                </div>
                              </div>

                              {chPaid ? (
                                <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2 py-1 text-[11px] font-semibold text-emerald-300">
                                  <CheckCircle2 className="size-3" />
                                  Pago
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2 py-1 text-[11px] font-semibold text-amber-300">
                                  <Clock className="size-3" />
                                  Aguardando pgto
                                </span>
                              )}
                            </div>
                          );
                        }

                        return (
                          <div
                            key={ch.invoice_id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-background/50 px-3 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2 font-medium text-foreground">
                                <span className="truncate">{ch.plan_name}</span>
                                <span className="font-mono font-semibold text-foreground">
                                  {formatCurrencyCents(ch.amount_cents)}
                                </span>
                              </div>
                              <div className="text-[11px] text-muted-foreground">
                                {formatBillingCycleLabel(
                                  ch.billing_cycle,
                                  ch.allow_installments,
                                )}{" "}
                                •{" "}
                                {chPaid
                                  ? `Pago em ${formatShortDate(ch.paid_at || ch.due_date)} (${PAYMENT_METHOD_LABELS[ch.payment_method] || ch.payment_method})`
                                  : `Vence em ${formatShortDate(ch.due_date)}`}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5">
                              {chPaid ? (
                                <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2 py-1 text-[11px] font-semibold text-emerald-300">
                                  <CheckCircle2 className="size-3" />
                                  Pago
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => onApproveStage(step, ch)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-emerald-500 cursor-pointer"
                                >
                                  <CheckCircle2 className="size-3" />
                                  Aprovar
                                </button>
                              )}

                              {isDeleting ? (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={
                                      busyAction === `del:${ch.invoice_id}`
                                    }
                                    onClick={() => {
                                      setConfirmDeleteId(null);
                                      onDeleteCharge(ch.invoice_id);
                                    }}
                                    className="rounded-lg bg-rose-500/20 px-2 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/30 cursor-pointer"
                                  >
                                    Excluir
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="rounded-lg bg-white/[0.06] px-2 py-1 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
                                  >
                                    Não
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  title="Excluir cobrança"
                                  onClick={() =>
                                    setConfirmDeleteId(ch.invoice_id)
                                  }
                                  className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-rose-500/15 hover:text-rose-400 cursor-pointer"
                                >
                                  <Trash2 className="size-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Stage Actions (No harsh top border) */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onCreateCharge(step)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                          step.charges.length === 0 && !step.waived
                            ? "bg-primary text-primary-foreground shadow-sm hover:opacity-90"
                            : "bg-white/[0.06] text-foreground hover:bg-white/[0.1]"
                        }`}
                      >
                        <Plus className="size-3.5" />
                        {step.charges.length === 0
                          ? "Criar Cobrança"
                          : "Nova Cobrança"}
                      </button>

                      {step.open_charges_count > 1 && (
                        <button
                          type="button"
                          onClick={() => onApproveStage(step)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500 cursor-pointer"
                        >
                          <CheckCircle2 className="size-3.5" />
                          Aprovar Todas ({step.open_charges_count})
                        </button>
                      )}

                      {step.charges.length === 0 && !step.waived && (
                        <button
                          type="button"
                          onClick={() => onApproveStage(step)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25 cursor-pointer"
                        >
                          <CheckCircle2 className="size-3.5" />
                          Aprovar Direto
                        </button>
                      )}
                    </div>

                    {step.charges.length === 0 && (
                      <button
                        type="button"
                        disabled={busyAction === `waive:${step.key}`}
                        onClick={() => onToggleWaiver(step, !step.waived)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground transition hover:text-foreground cursor-pointer disabled:opacity-50"
                      >
                        {step.waived ? (
                          <>
                            <RotateCcw className="size-3" />
                            Reabrir etapa
                          </>
                        ) : (
                          "Dispensar etapa"
                        )}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
