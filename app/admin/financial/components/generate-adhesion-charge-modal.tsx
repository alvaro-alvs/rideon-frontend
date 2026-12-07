"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Cpu,
  Info,
  Layers,
  Receipt,
  Wand2,
  Wifi,
  Wrench,
  X,
} from "lucide-react";

import { PaymentMethodsPicker } from "@/app/admin/financial/components/payment-methods-picker";
import { billingCommands } from "@/hooks/use-onboarding-cqrs";
import {
  formatBillingCycleLabel,
  formatCurrencyCents,
  normalizeSelectedMethods,
} from "@/lib/financial-format";
import type {
  AdhesionStageKey,
  ChargeGenerationMode,
  OnboardingReadModel,
  PaymentMethod,
  TimelineStepView,
} from "@/lib/types/financial";

function formatLocalDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDaysLocalISO(days: number): string {
  const now = new Date();
  return formatLocalDateISO(
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + days),
  );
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
      return <Receipt className={className} />;
  }
}

interface GenerateAdhesionChargeModalProps {
  open: boolean;
  onboarding: OnboardingReadModel;
  onClose: () => void;
  onGenerated: (result: {
    created_count: number;
    onboarding: OnboardingReadModel;
    mode: ChargeGenerationMode;
  }) => void;
}

export function GenerateAdhesionChargeModal({
  open,
  onboarding,
  onClose,
  onGenerated,
}: GenerateAdhesionChargeModalProps) {
  if (!open) return null;
  return (
    <GenerateAdhesionChargeDialog
      key={`${onboarding.rider_id}:${onboarding.version}`}
      onboarding={onboarding}
      onClose={onClose}
      onGenerated={onGenerated}
    />
  );
}

type StepEligibility = {
  step: TimelineStepView;
  eligible: boolean;
  reason?: "Pago" | "Isento" | "Já cobrado";
  amountCents: number;
};

function GenerateAdhesionChargeDialog({
  onboarding,
  onClose,
  onGenerated,
}: Omit<GenerateAdhesionChargeModalProps, "open">) {
  const billableSteps = useMemo(
    () => (onboarding.timeline ?? []).filter((s) => s.key !== "all_ready"),
    [onboarding.timeline],
  );

  const stepItems = useMemo<StepEligibility[]>(
    () =>
      billableSteps.map((step) => {
        const alreadyPaid = step.status === "approved";
        const alreadyWaived = step.status === "waived";
        const alreadyBilled = step.open_charges_count > 0;
        const eligible = !alreadyPaid && !alreadyWaived && !alreadyBilled;
        const reason = alreadyPaid
          ? "Pago"
          : alreadyWaived
            ? "Isento"
            : alreadyBilled
              ? "Já cobrado"
              : undefined;
        return {
          step,
          eligible,
          reason,
          amountCents: step.suggested_amount_cents || 0,
        };
      }),
    [billableSteps],
  );

  const [mode, setMode] = useState<ChargeGenerationMode>("unified");
  const [selectedMap, setSelectedMap] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const item of stepItems) {
      // M2M Data Plan is ALWAYS disabled (unchecked) by default;
      // the remaining eligible items start enabled.
      if (item.step.key === "m2m_data_plan") {
        init[item.step.key] = false;
      } else {
        init[item.step.key] = item.eligible;
      }
    }
    return init;
  });

  const [allowedMethods, setAllowedMethods] = useState<PaymentMethod[]>(() => {
    const eqMethods = normalizeSelectedMethods(
      onboarding.equipments.flatMap((eq) => eq.allowed_payment_methods || []),
    );
    return eqMethods.length > 0 ? eqMethods : ["pix", "card", "manual"];
  });

  const [dueDate, setDueDate] = useState(() => addDaysLocalISO(5));
  const [approveImmediately, setApproveImmediately] = useState(false);
  const [paidAt, setPaidAt] = useState(() => formatLocalDateISO(new Date()));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [saving, onClose]);

  const toggleStage = (key: AdhesionStageKey, eligible: boolean) => {
    if (!eligible) return;
    setSelectedMap((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const eligibleItems = useMemo(
    () => stepItems.filter((item) => item.eligible),
    [stepItems],
  );

  const selectedStageKeys = useMemo(
    () =>
      eligibleItems
        .filter((item) => Boolean(selectedMap[item.step.key]))
        .map((item) => item.step.key),
    [eligibleItems, selectedMap],
  );

  const deselectedItems = useMemo(
    () => eligibleItems.filter((item) => !selectedMap[item.step.key]),
    [eligibleItems, selectedMap],
  );

  const totalEligibleCents = useMemo(
    () => eligibleItems.reduce((sum, item) => sum + item.amountCents, 0),
    [eligibleItems],
  );

  const selectedTotalCents = useMemo(
    () =>
      eligibleItems
        .filter((item) => Boolean(selectedMap[item.step.key]))
        .reduce((sum, item) => sum + item.amountCents, 0),
    [eligibleItems, selectedMap],
  );

  const m2mRecurrenceHint = useMemo(() => {
    if (onboarding.equipments.length === 1) {
      const eq = onboarding.equipments[0];
      return `${formatCurrencyCents(eq.data_plan_amount_cents)} (${formatBillingCycleLabel(eq.data_plan_cycle, eq.allow_installments)})`;
    }
    if (onboarding.recurring_monthly_cents > 0) {
      return `${formatCurrencyCents(onboarding.recurring_monthly_cents)}/mês`;
    }
    return "";
  }, [onboarding.equipments, onboarding.recurring_monthly_cents]);

  const effectiveApproveImmediately =
    mode === "unified" && approveImmediately;

  const separatePositiveCount = useMemo(
    () =>
      eligibleItems.filter(
        (item) => Boolean(selectedMap[item.step.key]) && item.amountCents > 0,
      ).length,
    [eligibleItems, selectedMap],
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (selectedStageKeys.length === 0 || selectedTotalCents <= 0) {
      setError("Selecione pelo menos um item com valor maior que R$ 0,00.");
      return;
    }
    if (allowedMethods.length === 0) {
      setError("Ative pelo menos um meio de pagamento.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const res = await billingCommands.generatePackageCharges({
        riderId: onboarding.rider_id,
        mode,
        selected_stages: selectedStageKeys,
        allowed_payment_methods: allowedMethods,
        due_date: effectiveApproveImmediately ? undefined : dueDate,
        approve_immediately: effectiveApproveImmediately,
        paid_at: effectiveApproveImmediately ? paidAt : undefined,
      });
      onGenerated({
        created_count: res.created_count,
        onboarding: res.onboarding,
        mode,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Falha ao gerar cobrança da adesão.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border/70 px-5 py-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary">
              <Wand2 className="size-3" />
              Cobrança de Adesão
            </div>
            <h2 className="mt-1 font-display text-base font-bold text-foreground">
              Gerar Cobrança — {onboarding.customer_name}
            </h2>
            <p className="text-xs text-muted-foreground">
              Selecione os itens que entram na adesão. Itens desmarcados são
              subtraídos automaticamente.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-secondary hover:text-foreground cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 text-xs">
            {/* Primary Mode Toggle: Unified vs Separate */}
            <div className="space-y-1.5">
              <label className="block font-semibold text-muted-foreground">
                Formato da Cobrança
              </label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setMode("unified")}
                  className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition cursor-pointer ${mode === "unified"
                      ? "border-primary bg-primary/10 shadow-sm"
                      : "border-border bg-background/50 hover:bg-background/80"
                    }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                      <Receipt className="size-3.5 text-primary" />
                      Cobrança Única Unificada
                    </span>
                    <span className="rounded-full bg-primary/20 px-2 py-0.5 text-[10px] font-bold text-primary">
                      Principal
                    </span>
                  </div>
                  <p className="text-[11px] leading-snug text-muted-foreground">
                    Gera 1 única fatura consolidada com os itens selecionados
                    abaixo.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setMode("separate")}
                  className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition cursor-pointer ${mode === "separate"
                      ? "border-primary bg-primary/10 shadow-sm"
                      : "border-border bg-background/50 hover:bg-background/80"
                    }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                      <Layers className="size-3.5 text-muted-foreground" />
                      Cobranças Separadas
                    </span>
                  </div>
                  <p className="text-[11px] leading-snug text-muted-foreground">
                    Gera cobranças individuais para cada etapa selecionada.
                  </p>
                </button>
              </div>
            </div>

            {/* Payment status switch when generating a unified charge */}
            {mode === "unified" && (
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-background p-1">
                <button
                  type="button"
                  onClick={() => setApproveImmediately(false)}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 font-semibold transition cursor-pointer ${!approveImmediately
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                    }`}
                >
                  <Clock className="size-3.5" />
                  Cobrança em Aberto
                </button>
                <button
                  type="button"
                  onClick={() => setApproveImmediately(true)}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 font-semibold transition cursor-pointer ${approveImmediately
                      ? "bg-emerald-600 text-white shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                    }`}
                >
                  <CheckCircle2 className="size-3.5" />
                  Já Pago (Liberar Verde)
                </button>
              </div>
            )}

            {/* Selectable Adhesion Items */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="font-semibold text-muted-foreground">
                  Itens incluídos na cobrança
                </label>
                <span className="text-[11px] text-muted-foreground">
                  {selectedStageKeys.length} de {eligibleItems.length}{" "}
                  selecionado(s)
                </span>
              </div>

              {eligibleItems.length === 0 ? (
                <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-3 text-[11px] text-amber-200">
                  <Info className="mt-0.5 size-4 shrink-0 text-amber-400" />
                  <span>
                    Todas as etapas já possuem cobrança em aberto, foram pagas
                    ou dispensadas. Para gerar uma cobrança unificada, remova as
                    cobranças individuais em aberto na linha do tempo primeiro.
                  </span>
                </div>
              ) : null}

              <div className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border bg-background/60">
                {stepItems.map(({ step, eligible, reason, amountCents }) => {
                  const checked = eligible && Boolean(selectedMap[step.key]);
                  const isM2M = step.key === "m2m_data_plan";

                  return (
                    <button
                      key={step.key}
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      disabled={!eligible}
                      onClick={() => toggleStage(step.key, eligible)}
                      className={`flex w-full items-start justify-between gap-3 px-3.5 py-3 text-left transition ${!eligible
                          ? "cursor-not-allowed opacity-55"
                          : checked
                            ? "bg-white/[0.03] cursor-pointer hover:bg-white/[0.05]"
                            : "cursor-pointer hover:bg-white/[0.025]"
                        }`}
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <span
                          aria-hidden="true"
                          className={`mt-0.5 flex size-4.5 shrink-0 items-center justify-center rounded border transition ${checked
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-background"
                            }`}
                        >
                          {checked && <Check className="size-3 stroke-[3]" />}
                        </span>

                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <StageIcon
                              stageKey={step.key}
                              className="size-3.5 shrink-0 text-muted-foreground"
                            />
                            <span className="font-semibold text-foreground">
                              {step.step_number}. {step.title}
                            </span>
                            {reason && (
                              <span className="rounded-full bg-white/[0.08] px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                                {reason}
                              </span>
                            )}
                          </div>

                          <p className="truncate text-[11px] text-muted-foreground">
                            {step.suggested_label || step.subtitle}
                          </p>

                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <span
                          className={`font-mono font-semibold ${!eligible
                              ? "text-muted-foreground"
                              : checked
                                ? amountCents === 0
                                  ? "text-emerald-400"
                                  : "text-foreground"
                                : "text-muted-foreground line-through"
                            }`}
                        >
                          {amountCents === 0
                            ? "Cortesia"
                            : formatCurrencyCents(amountCents)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Financial Summary with Explicit Subtraction */}
            {eligibleItems.length > 0 && (
              <div className="overflow-hidden rounded-2xl border border-border/80 bg-background/60">
                <div className="space-y-1.5 px-4 py-3 text-[11px]">
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span>Total dos itens elegíveis</span>
                    <span className="font-mono font-medium">
                      {formatCurrencyCents(totalEligibleCents)}
                    </span>
                  </div>

                  {deselectedItems.map(({ step, amountCents }) => (
                    <div
                      key={step.key}
                      className="flex items-center justify-between text-amber-300/90"
                    >
                      <span>
                        − {step.title} (fora da adesão)
                      </span>
                      <span className="font-mono font-medium">
                        − {formatCurrencyCents(amountCents)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-border/70 bg-white/[0.025] px-4 py-3">
                  <div>
                    <span className="font-semibold text-foreground">
                      Total a cobrar na adesão
                    </span>
                    <p className="text-[10px] text-muted-foreground">
                      {mode === "unified"
                        ? "1 cobrança única unificada"
                        : `${separatePositiveCount} cobrança(s) separada(s)`}
                    </p>
                  </div>
                  <span className="font-mono text-sm font-bold text-foreground">
                    {formatCurrencyCents(selectedTotalCents)}
                  </span>
                </div>
              </div>
            )}

            {/* Payment Methods Picker */}
            <PaymentMethodsPicker
              label="Meios de pagamento liberados"
              selectedMethods={allowedMethods}
              onChange={setAllowedMethods}
              billingCycle="one_time"
              allowInstallments={false}
            />

            {/* Due Date or Payment Date */}
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 font-semibold text-muted-foreground">
                <Calendar className="size-3.5" />
                {effectiveApproveImmediately
                  ? "Data do Pagamento"
                  : "Data de Vencimento"}
              </label>
              <input
                type="date"
                value={effectiveApproveImmediately ? paidAt : dueDate}
                onChange={(e) =>
                  effectiveApproveImmediately
                    ? setPaidAt(e.target.value)
                    : setDueDate(e.target.value)
                }
                className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-xs text-foreground focus:border-primary focus:outline-none"
              />
              {!effectiveApproveImmediately && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {[
                    { label: "Hoje", val: addDaysLocalISO(0) },
                    { label: "+5 dias", val: addDaysLocalISO(5) },
                    { label: "+10 dias", val: addDaysLocalISO(10) },
                    { label: "+30 dias", val: addDaysLocalISO(30) },
                  ].map((pr) => (
                    <button
                      key={pr.label}
                      type="button"
                      onClick={() => setDueDate(pr.val)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${dueDate === pr.val
                          ? "border-primary/50 bg-primary/15 text-foreground"
                          : "border-border bg-background/50 text-muted-foreground hover:text-foreground"
                        }`}
                    >
                      {pr.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-rose-300">
                <AlertCircle className="size-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between gap-2 border-t border-border/70 bg-background/40 px-5 py-3.5 text-xs">
            <span className="font-mono font-bold text-foreground">
              {formatCurrencyCents(selectedTotalCents)}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="rounded-xl border border-border px-4 py-2 font-semibold text-muted-foreground transition hover:bg-secondary hover:text-foreground cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={
                  saving ||
                  selectedStageKeys.length === 0 ||
                  selectedTotalCents <= 0 ||
                  allowedMethods.length === 0
                }
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-semibold text-white transition hover:opacity-90 disabled:opacity-50 cursor-pointer ${effectiveApproveImmediately ? "bg-emerald-600" : "bg-primary"
                  }`}
              >
                <Wand2 className="size-3.5" />
                {saving
                  ? "Processando..."
                  : effectiveApproveImmediately
                    ? "Registrar Adesão Paga"
                    : mode === "unified"
                      ? "Gerar Cobrança Unificada"
                      : "Gerar Cobranças Separadas"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
