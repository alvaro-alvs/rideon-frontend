"use client";

import { useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Cpu,
  CreditCard,
  FileSignature,
  HandCoins,
  Lock,
  PartyPopper,
  Plus,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wifi,
  Wrench,
} from "lucide-react";

import {
  formatBillingCycleLabel,
  formatCurrencyCents,
  PAYMENT_METHOD_LABELS,
} from "@/lib/financial-format";
import type {
  AdhesionStageKey,
  OnboardingReadModel,
  PaymentMethod,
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
    case "contract_issuance":
      return <FileSignature className={className} />;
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

function MethodIcon({
  method,
  className,
}: {
  method: PaymentMethod;
  className?: string;
}) {
  if (method === "pix") return <QrCode className={className} />;
  if (method === "card") return <CreditCard className={className} />;
  return <HandCoins className={className} />;
}

interface AdhesionTimelineProps {
  onboarding: OnboardingReadModel;
  busyAction: string | null;
  onCreateCharge: (step: TimelineStepView) => void;
  onApproveStage: (step: TimelineStepView, charge?: StageChargeView) => void;
  onToggleWaiver: (step: TimelineStepView, waived: boolean) => void;
  onDeleteCharge: (invoiceId: string) => void;
}

export function AdhesionTimeline({
  onboarding,
  busyAction,
  onCreateCharge,
  onApproveStage,
  onToggleWaiver,
  onDeleteCharge,
}: AdhesionTimelineProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const steps = onboarding.timeline ?? [];

  return (
    <div className="space-y-5">
      {/* Horizontal Step-by-Step Progress Overview */}
      <div className="rounded-2xl border border-border/80 bg-background/50 p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold uppercase tracking-wider text-foreground">
              Linha do Tempo da Adesão
            </h3>
            <p className="text-xs text-muted-foreground">
              Conforme cada pagamento é aprovado, a etapa fica{" "}
              <span className="font-semibold text-emerald-400">verde</span> e
              libera a próxima até o{" "}
              <span className="font-semibold text-emerald-400">Tudo Pronto!</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`rounded-full border px-3 py-1 font-mono text-xs font-bold ${
                onboarding.is_all_ready
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                  : "border-border bg-secondary/70 text-foreground"
              }`}
            >
              {onboarding.completed_stages}/{onboarding.total_billable_stages}{" "}
              etapas • {onboarding.progress_percent}%
            </span>
          </div>
        </div>

        {/* Stepper Track */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
          {steps.map((step, idx) => {
            const isGreen = step.is_green;
            const isWaiting =
              step.status === "awaiting_payment" || step.status === "overdue";
            const isCurrent = step.status === "current";
            const isFinal = step.key === "all_ready";

            return (
              <div key={step.key} className="relative flex items-center">
                <div
                  className={`flex w-full items-center gap-2.5 rounded-xl border p-2.5 transition-all ${
                    isGreen
                      ? isFinal
                        ? "border-emerald-400/60 bg-emerald-500/20 shadow-md shadow-emerald-500/10"
                        : "border-emerald-500/40 bg-emerald-500/10"
                      : isWaiting
                        ? "border-amber-500/40 bg-amber-500/10"
                        : isCurrent
                          ? "border-primary/50 bg-primary/10"
                          : "border-border/70 bg-card/60 opacity-65"
                  }`}
                >
                  <div
                    className={`flex size-8 shrink-0 items-center justify-center rounded-lg font-bold transition ${
                      isGreen
                        ? "bg-emerald-500 text-white shadow-sm shadow-emerald-500/40"
                        : isWaiting
                          ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                          : isCurrent
                            ? "bg-primary text-white"
                            : "bg-secondary text-muted-foreground"
                    }`}
                  >
                    {isGreen ? (
                      <Check className="size-4 stroke-[2.75]" />
                    ) : (
                      <StageIcon stageKey={step.key} className="size-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      Passo {step.step_number}
                    </div>
                    <div
                      className={`truncate text-xs font-bold ${
                        isGreen
                          ? "text-emerald-300"
                          : isWaiting
                            ? "text-amber-200"
                            : "text-foreground"
                      }`}
                    >
                      {step.title}
                    </div>
                  </div>
                </div>
                {idx < steps.length - 1 && (
                  <div
                    className={`hidden h-0.5 w-3 shrink-0 sm:block ${
                      isGreen ? "bg-emerald-500" : "bg-border"
                    }`}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Celebratory "Tudo Pronto!" Banner when 100% Complete */}
      {onboarding.is_all_ready && (
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-emerald-500/50 bg-gradient-to-r from-emerald-500/20 via-emerald-500/10 to-card p-5 shadow-lg shadow-emerald-950/30 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3.5">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-white shadow-md shadow-emerald-500/30">
              <ShieldCheck className="size-6" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-emerald-300">
                <Sparkles className="size-3" />
                Adesão 100% Concluída
              </div>
              <h4 className="mt-1 font-display text-lg font-bold text-foreground">
                Tudo Pronto! Proteção e Monitoramento Liberados
              </h4>
              <p className="text-xs text-emerald-100/85">
                Contrato jurídico regularizado, equipamentos quitados, instalação
                concluída e planos de dados M2M ativos para{" "}
                <strong>{onboarding.customer_name}</strong>.
              </p>
            </div>
          </div>
          <div className="shrink-0 text-left sm:text-right">
            <div className="text-[11px] text-emerald-200/80">Total Aprovado</div>
            <div className="font-mono text-lg font-extrabold text-emerald-300">
              {formatCurrencyCents(onboarding.paid_total_cents)}
            </div>
            {onboarding.completed_at && (
              <div className="text-[10px] text-emerald-200/70">
                Liberado em {formatShortDate(onboarding.completed_at)}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Detailed Vertical Timeline Cards */}
      <div className="relative space-y-4 pl-2 sm:pl-3">
        {steps.map((step, index) => {
          const isLast = index === steps.length - 1;
          const isFinal = step.key === "all_ready";
          const isGreen = step.is_green;
          const isWaiting =
            step.status === "awaiting_payment" || step.status === "overdue";
          const isCurrent = step.status === "current";

          return (
            <div key={step.key} className="relative flex gap-3.5 sm:gap-4">
              {/* Vertical Connector Line */}
              {!isLast && (
                <div
                  aria-hidden="true"
                  className={`absolute left-4.5 top-10 -bottom-4 w-0.5 transition-colors ${
                    isGreen ? "bg-emerald-500" : "bg-border"
                  }`}
                />
              )}

              {/* Timeline Node Circle */}
              <div
                className={`relative z-10 mt-1 flex size-9 shrink-0 items-center justify-center rounded-full border-2 transition-all ${
                  isGreen
                    ? "border-emerald-400 bg-emerald-500 text-white shadow-md shadow-emerald-500/30"
                    : isWaiting
                      ? "border-amber-400 bg-amber-500/20 text-amber-300"
                      : isCurrent
                        ? "border-primary bg-primary text-white shadow-md shadow-primary/30"
                        : "border-border bg-card text-muted-foreground"
                }`}
              >
                {isGreen ? (
                  <Check className="size-4.5 stroke-[2.75]" />
                ) : !step.unlocked ? (
                  <Lock className="size-3.5" />
                ) : (
                  <StageIcon stageKey={step.key} className="size-4" />
                )}
              </div>

              {/* Step Content Card */}
              <div
                className={`min-w-0 flex-1 rounded-2xl border p-4 transition-all sm:p-5 ${
                  isGreen
                    ? isFinal
                      ? "border-emerald-500/50 bg-emerald-500/[0.12]"
                      : "border-emerald-500/35 bg-emerald-500/[0.05]"
                    : isWaiting
                      ? "border-amber-500/40 bg-amber-500/[0.04]"
                      : isCurrent
                        ? "border-primary/45 bg-card shadow-sm"
                        : "border-border/70 bg-card/50"
                }`}
              >
                {/* Card Header */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                        Etapa {step.step_number}
                      </span>
                      {isGreen && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                          <CheckCircle2 className="size-3" />
                          {step.waived
                            ? "Liberada (Isenta)"
                            : isFinal
                              ? "Tudo Pronto!"
                              : "Pagamento Aprovado"}
                        </span>
                      )}
                      {step.status === "awaiting_payment" && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
                          <Clock className="size-3" />
                          Aguardando Pagamento
                        </span>
                      )}
                      {step.status === "overdue" && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/40 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-rose-300">
                          <AlertCircle className="size-3" />
                          Cobrança Vencida
                        </span>
                      )}
                      {step.status === "current" && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/15 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                          Etapa da Vez — Liberada para Cobrança
                        </span>
                      )}
                      {step.status === "locked" && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                          <Lock className="size-2.5" />
                          Aguardando Etapa Anterior
                        </span>
                      )}
                    </div>

                    <h4
                      className={`font-display text-base font-bold ${
                        isGreen ? "text-emerald-300" : "text-foreground"
                      }`}
                    >
                      {step.title}
                    </h4>
                    <p className="text-xs text-muted-foreground">
                      {step.description}
                    </p>
                  </div>

                  {/* Suggested or Billed Value */}
                  {!isFinal && (
                    <div className="text-left sm:text-right">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {step.billed_amount_cents > 0
                          ? "Total da Etapa"
                          : "Valor Sugerido"}
                      </div>
                      <div
                        className={`font-mono text-base font-bold ${
                          isGreen ? "text-emerald-400" : "text-foreground"
                        }`}
                      >
                        {step.waived
                          ? "Isento"
                          : formatCurrencyCents(
                              step.billed_amount_cents > 0
                                ? step.billed_amount_cents
                                : step.suggested_amount_cents,
                            )}
                      </div>
                      {step.approved_at && isGreen && (
                        <div className="text-[10px] text-emerald-400/80">
                          Liberado em {formatShortDate(step.approved_at)}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Allowed Payment Methods Strip (for Billable Stages) */}
                {!isFinal && step.allowed_payment_methods?.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="text-muted-foreground">
                      Meios aceitos:
                    </span>
                    {step.allowed_payment_methods.map((m) => (
                      <span
                        key={m}
                        className="inline-flex items-center gap-1 rounded-md border border-border/80 bg-background/60 px-2 py-0.5 font-semibold text-foreground"
                      >
                        <MethodIcon method={m} className="size-3 text-primary" />
                        {PAYMENT_METHOD_LABELS[m]}
                      </span>
                    ))}
                  </div>
                )}

                {/* Waived Note */}
                {step.waived && step.waived_reason && (
                  <div className="mt-3 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                    <strong>Justificativa:</strong> {step.waived_reason}
                  </div>
                )}

                {/* Itemized Charges List inside this Stage */}
                {step.charges.length > 0 && (
                  <div className="mt-3.5 divide-y divide-border/60 rounded-xl border border-border/70 bg-background/60">
                    {step.charges.map((ch) => {
                      const chPaid = ch.status === "paid" || Boolean(ch.paid_at);
                      const isDeleting = confirmDeleteId === ch.invoice_id;
                      return (
                        <div
                          key={ch.invoice_id}
                          className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 text-xs"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2 font-semibold text-foreground">
                              <span>{ch.plan_name}</span>
                              <span className="font-mono font-bold text-primary">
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
                              {ch.notes ? ` • ${ch.notes}` : ""}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            {chPaid ? (
                              <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
                                <CheckCircle2 className="size-3" />
                                Aprovado
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onApproveStage(step, ch)}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-emerald-500 cursor-pointer"
                              >
                                <CheckCircle2 className="size-3" />
                                Aprovar Pagamento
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
                                  className="rounded-lg border border-rose-500/40 bg-rose-500/20 px-2 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/30 cursor-pointer"
                                >
                                  Confirmar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="rounded-lg border border-border bg-secondary px-2 py-1 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
                                >
                                  Não
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                title="Excluir cobrança"
                                onClick={() => setConfirmDeleteId(ch.invoice_id)}
                                className="rounded-lg border border-border/80 bg-card p-1.5 text-muted-foreground transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-400 cursor-pointer"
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

                {/* Stage Action Footer */}
                {!isFinal && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onCreateCharge(step)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                          step.charges.length === 0 && !step.waived
                            ? "bg-primary text-primary-foreground shadow-sm hover:opacity-90"
                            : "border border-border bg-secondary/70 text-foreground hover:bg-secondary"
                        }`}
                      >
                        <Plus className="size-3.5" />
                        {step.charges.length === 0
                          ? "Criar Cobrança desta Etapa"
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
                          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20 cursor-pointer"
                        >
                          <CheckCircle2 className="size-3.5" />
                          Aprovar Etapa Direto
                        </button>
                      )}
                    </div>

                    {step.charges.length === 0 && (
                      <button
                        type="button"
                        disabled={busyAction === `waive:${step.key}`}
                        onClick={() => onToggleWaiver(step, !step.waived)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground transition hover:text-foreground cursor-pointer disabled:opacity-50"
                      >
                        {step.waived ? (
                          <>
                            <RotateCcw className="size-3" />
                            Reabrir cobrança da etapa
                          </>
                        ) : (
                          "Isentar / dispensar etapa"
                        )}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
