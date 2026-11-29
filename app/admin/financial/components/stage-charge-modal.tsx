"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Sparkles,
  X,
} from "lucide-react";

import { PaymentMethodsPicker } from "@/app/admin/financial/components/payment-methods-picker";
import { billingCommands } from "@/hooks/use-onboarding-cqrs";
import {
  formatBillingCycleLabel,
  formatCurrencyCents,
  formatPriceInputFromDigits,
  normalizeSelectedMethods,
  parsePriceInputToCents,
} from "@/lib/financial-format";
import type {
  AcquiredEquipment,
  BillingCycle,
  BillingPlan,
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

interface StageChargeModalProps {
  step: TimelineStepView | null;
  riderId: string;
  customerName: string;
  plans: BillingPlan[];
  equipments: AcquiredEquipment[];
  onClose: () => void;
  onSaved: (updated: OnboardingReadModel) => void;
}

export function StageChargeModal({
  step,
  riderId,
  customerName,
  plans,
  equipments,
  onClose,
  onSaved,
}: StageChargeModalProps) {
  if (!step) return null;
  return (
    <StageChargeDialog
      key={`${riderId}:${step.key}`}
      step={step}
      riderId={riderId}
      customerName={customerName}
      plans={plans}
      equipments={equipments}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}

function StageChargeDialog({
  step,
  riderId,
  customerName,
  plans,
  equipments,
  onClose,
  onSaved,
}: Omit<StageChargeModalProps, "step"> & { step: TimelineStepView }) {
  const matchingPlans = useMemo(
    () =>
      plans.filter(
        (p) =>
          p.active !== false &&
          (p.category === step.plan_category ||
            (step.plan_category === "m2m_data_plan" &&
              p.category === "general")),
      ),
    [plans, step.plan_category],
  );

  const [selectedPlanId, setSelectedPlanId] = useState(
    matchingPlans[0]?.id || "",
  );
  const [equipmentId, setEquipmentId] = useState("");
  const [planName, setPlanName] = useState(
    step.suggested_label || matchingPlans[0]?.name || step.title,
  );
  const [billingCycle, setBillingCycle] = useState<BillingCycle>(
    step.default_cycle || matchingPlans[0]?.billing_cycle || "one_time",
  );
  const [amountReais, setAmountReais] = useState(
    formatCurrencyCents(
      step.suggested_amount_cents || matchingPlans[0]?.amount_cents || 4990,
    ),
  );
  const [allowInstallments, setAllowInstallments] = useState(
    step.default_cycle === "yearly",
  );
  const [allowedMethods, setAllowedMethods] = useState<PaymentMethod[]>(
    step.allowed_payment_methods?.length
      ? normalizeSelectedMethods(step.allowed_payment_methods)
      : ["pix", "card", "manual"],
  );
  const [dueDate, setDueDate] = useState(() => addDaysLocalISO(5));
  const [paidAt, setPaidAt] = useState(() => formatLocalDateISO(new Date()));
  const [approveImmediately, setApproveImmediately] = useState(false);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [saving, onClose]);

  const handlePickPreset = (p: BillingPlan) => {
    setSelectedPlanId(p.id);
    setPlanName(p.name);
    setBillingCycle(p.billing_cycle);
    setAmountReais(formatCurrencyCents(p.amount_cents));
    setAllowInstallments(
      p.billing_cycle === "yearly" ? Boolean(p.allow_installments) : false,
    );
    if (p.allowed_payment_methods?.length) {
      setAllowedMethods(normalizeSelectedMethods(p.allowed_payment_methods));
    }
  };

  const handlePickEquipment = (eqId: string) => {
    setEquipmentId(eqId);
    if (!eqId) {
      setPlanName(step.suggested_label || step.title);
      setAmountReais(formatCurrencyCents(step.suggested_amount_cents));
      return;
    }
    const eq = equipments.find((item) => item.id === eqId);
    if (!eq) return;
    if (step.key === "tracker_equipment") {
      setPlanName(`${eq.equipment_plan_name} • ${eq.label}`);
      setAmountReais(formatCurrencyCents(eq.equipment_amount_cents));
      setBillingCycle("one_time");
    } else if (step.key === "installation_labor") {
      setPlanName(`${eq.installation_plan_name || "Mão de Obra"} • ${eq.label}`);
      setAmountReais(formatCurrencyCents(eq.installation_amount_cents));
      setBillingCycle("one_time");
    } else if (step.key === "m2m_data_plan") {
      setPlanName(`${eq.data_plan_name} • ${eq.label}`);
      setAmountReais(formatCurrencyCents(eq.data_plan_amount_cents));
      setBillingCycle(eq.data_plan_cycle || "monthly");
      setAllowInstallments(Boolean(eq.allow_installments));
      if (eq.allowed_payment_methods?.length) {
        setAllowedMethods(normalizeSelectedMethods(eq.allowed_payment_methods));
      }
    }
  };

  const amountCents = parsePriceInputToCents(amountReais);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!amountCents || amountCents <= 0) {
      setError("Informe um valor maior que R$ 0,00.");
      return;
    }
    if (allowedMethods.length === 0) {
      setError("Selecione pelo menos um meio de pagamento.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const res = await billingCommands.createStageCharge({
        riderId,
        stageKey: step.key,
        equipment_id: equipmentId || undefined,
        plan_id: selectedPlanId || undefined,
        plan_name: planName.trim() || step.title,
        billing_cycle: billingCycle,
        amount_cents: amountCents,
        allow_installments: billingCycle === "yearly" && allowInstallments,
        installments: billingCycle === "yearly" && allowInstallments ? 12 : 1,
        payment_method: allowedMethods[0],
        allowed_payment_methods: allowedMethods,
        due_date: dueDate,
        approve_immediately: approveImmediately,
        paid_at: approveImmediately ? paidAt : undefined,
        notes: notes.trim(),
      });
      onSaved(res.onboarding);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao gerar cobrança da etapa.",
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
        className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border/70 px-5 py-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary">
              Etapa {step.step_number} de 4
            </div>
            <h2 className="mt-1 font-display text-base font-bold text-foreground">
              Criar Cobrança — {step.title}
            </h2>
            <p className="text-xs text-muted-foreground">
              Cliente: <strong className="text-foreground">{customerName}</strong>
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
            {/* Mode Switch: Open Charge vs Immediately Approved */}
            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-background p-1">
              <button
                type="button"
                onClick={() => setApproveImmediately(false)}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 font-semibold transition cursor-pointer ${
                  !approveImmediately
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
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 font-semibold transition cursor-pointer ${
                  approveImmediately
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <CheckCircle2 className="size-3.5" />
                Já Pago (Liberar Verde)
              </button>
            </div>

            {/* Pre-defined Plans for this Stage */}
            {matchingPlans.length > 0 && (
              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 font-semibold text-muted-foreground">
                  <Sparkles className="size-3.5 text-emerald-400" />
                  Planos pré-definidos desta etapa
                </label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {matchingPlans.map((p) => {
                    const active = selectedPlanId === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handlePickPreset(p)}
                        className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition cursor-pointer ${
                          active
                            ? "border-primary bg-primary/10 text-foreground"
                            : "border-border bg-background/60 text-muted-foreground hover:border-border/90 hover:text-foreground"
                        }`}
                      >
                        <span className="line-clamp-1 font-semibold text-foreground">
                          {p.name}
                        </span>
                        <span className="mt-0.5 font-mono text-xs font-bold text-primary">
                          {formatCurrencyCents(p.amount_cents)} •{" "}
                          {formatBillingCycleLabel(
                            p.billing_cycle,
                            p.allow_installments,
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Equipment Scope Selector (when equipments exist and stage is hardware/install/M2M) */}
            {equipments.length > 0 && step.key !== "contract_issuance" && (
              <div>
                <label className="mb-1 block font-semibold text-muted-foreground">
                  Escopo dos Equipamentos da Adesão
                </label>
                <select
                  value={equipmentId}
                  onChange={(e) => handlePickEquipment(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-xs text-foreground focus:border-primary focus:outline-none"
                >
                  <option value="">
                    Consolidado ({equipments.length}{" "}
                    {equipments.length === 1 ? "equipamento" : "equipamentos"} —{" "}
                    {formatCurrencyCents(step.suggested_amount_cents)})
                  </option>
                  {equipments.map((eq) => (
                    <option key={eq.id} value={eq.id}>
                      Somente: {eq.label} ({eq.data_plan_name})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Description & Value */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="sm:col-span-7">
                <label className="mb-1 block font-semibold text-muted-foreground">
                  Descrição na Fatura
                </label>
                <input
                  type="text"
                  value={planName}
                  onChange={(e) => setPlanName(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-xs text-foreground focus:border-primary focus:outline-none"
                />
              </div>
              <div className="sm:col-span-5">
                <label className="mb-1 block font-semibold text-muted-foreground">
                  Valor (R$)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={amountReais}
                  onChange={(e) =>
                    setAmountReais(formatPriceInputFromDigits(e.target.value))
                  }
                  className="w-full rounded-xl border border-border bg-background px-3 py-2.5 font-mono text-sm font-bold text-foreground focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            {/* Recurrence */}
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "one_time", label: "Única (Adesão)" },
                  { id: "monthly", label: "Mensal" },
                  { id: "yearly", label: "Anual (12x)" },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setBillingCycle(c.id);
                    if (c.id === "yearly") setAllowInstallments(true);
                  }}
                  className={`rounded-xl border px-3 py-2 font-semibold transition cursor-pointer ${
                    billingCycle === c.id
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border bg-background/60 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            {/* Payment Methods */}
            <PaymentMethodsPicker
              label="Meios de pagamento liberados para o cliente"
              selectedMethods={allowedMethods}
              onChange={setAllowedMethods}
              billingCycle={billingCycle}
              allowInstallments={allowInstallments}
            />

            {/* Date */}
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 font-semibold text-muted-foreground">
                <Calendar className="size-3.5" />
                {approveImmediately ? "Data do Pagamento" : "Data de Vencimento"}
              </label>
              <input
                type="date"
                value={approveImmediately ? paidAt : dueDate}
                onChange={(e) =>
                  approveImmediately
                    ? setPaidAt(e.target.value)
                    : setDueDate(e.target.value)
                }
                className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-xs text-foreground focus:border-primary focus:outline-none"
              />
              {!approveImmediately && (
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
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                        dueDate === pr.val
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

            {/* Notes */}
            <div>
              <label className="mb-1 block font-semibold text-muted-foreground">
                Observação jurídica / comercial (opcional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex: Contrato assinado digitalmente • Cláusula de comodato/compra"
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none"
              />
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-rose-300">
                <AlertCircle className="size-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-border/70 bg-background/40 px-5 py-3.5 text-xs">
            <span className="font-mono font-bold text-foreground">
              {amountReais}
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
                disabled={saving}
                className={`rounded-xl px-4 py-2 font-semibold text-white transition hover:opacity-90 disabled:opacity-50 cursor-pointer ${
                  approveImmediately ? "bg-emerald-600" : "bg-primary"
                }`}
              >
                {saving
                  ? "Processando..."
                  : approveImmediately
                    ? "Registrar & Liberar Etapa"
                    : "Criar Cobrança"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
