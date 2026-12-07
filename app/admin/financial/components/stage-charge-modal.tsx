"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  AlertCircle,
  Banknote,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Info,
  Pencil,
  QrCode,
  X,
} from "lucide-react";

import { Combobox } from "@/app/components/ui/combobox";
import { billingCommands } from "@/hooks/use-onboarding-cqrs";
import {
  formatBillingCycleLabel,
  formatCurrencyCents,
  normalizeSelectedMethods,
  PAYMENT_METHOD_LABELS,
} from "@/lib/financial-format";
import type {
  AcquiredEquipment,
  BillingCycle,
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

function getPeripheralsCents(eq: AcquiredEquipment): number {
  if (eq.peripherals && eq.peripherals.length > 0) {
    const sum = eq.peripherals.reduce((acc, p) => acc + (p.amount_cents || 0), 0);
    if (sum > 0) return sum;
    return eq.peripherals_amount_cents ?? 0;
  }
  return eq.peripherals_amount_cents ?? 0;
}

function PaymentMethodIcon({
  method,
  className,
}: {
  method: PaymentMethod;
  className?: string;
}) {
  switch (method) {
    case "pix":
      return <QrCode className={className} />;
    case "card":
      return <CreditCard className={className} />;
    default:
      return <Banknote className={className} />;
  }
}

type LineItem = {
  title: string;
  subtitle?: string;
  amountCents: number;
  isSubItem?: boolean;
};

interface StageChargeModalProps {
  step: TimelineStepView | null;
  riderId: string;
  customerName: string;
  equipments: AcquiredEquipment[];
  onEditEquipment?: (equipment: AcquiredEquipment) => void;
  onAddEquipment?: () => void;
  onClose: () => void;
  onSaved: (updated: OnboardingReadModel) => void;
}

export function StageChargeModal({
  step,
  riderId,
  customerName,
  equipments,
  onEditEquipment,
  onAddEquipment,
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
      equipments={equipments}
      onEditEquipment={onEditEquipment}
      onAddEquipment={onAddEquipment}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}

function StageChargeDialog({
  step,
  riderId,
  customerName,
  equipments,
  onEditEquipment,
  onAddEquipment,
  onClose,
  onSaved,
}: Omit<StageChargeModalProps, "step"> & { step: TimelineStepView }) {
  const [selectedEquipmentId, setSelectedEquipmentId] = useState(() =>
    equipments.length === 1 ? equipments[0].id : "",
  );
  const [dueDate, setDueDate] = useState(() => addDaysLocalISO(5));
  const [paidAt, setPaidAt] = useState(() => formatLocalDateISO(new Date()));
  const [approveImmediately, setApproveImmediately] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [saving, onClose]);

  const effectiveEquipmentId =
    equipments.length === 1 ? equipments[0].id : selectedEquipmentId;

  const chargeSpec = useMemo(() => {
    const selectedEq = effectiveEquipmentId
      ? equipments.find((item) => item.id === effectiveEquipmentId)
      : undefined;
    const targetEquipments = selectedEq ? [selectedEq] : equipments;

    const lineItems: LineItem[] = [];

    if (targetEquipments.length === 0) {
      lineItems.push({
        title: step.suggested_label || step.title,
        subtitle: "Valor padrão da etapa",
        amountCents: step.suggested_amount_cents,
      });
    } else {
      for (const eq of targetEquipments) {
        const eqSub = eq.vehicle_plate
          ? `${eq.label} • Placa ${eq.vehicle_plate}`
          : eq.label;

        if (step.key === "tracker_equipment") {
          lineItems.push({
            title: eq.equipment_plan_name || eq.tracker_model,
            subtitle: eqSub,
            amountCents: eq.equipment_amount_cents,
          });
          if (eq.peripherals && eq.peripherals.length > 0) {
            for (const periph of eq.peripherals) {
              lineItems.push({
                title: periph.name || "Periférico adicional",
                amountCents: periph.amount_cents || 0,
                isSubItem: true,
              });
            }
          } else if (
            (eq.peripherals_amount_cents ?? 0) > 0 ||
            eq.peripherals_description
          ) {
            lineItems.push({
              title: eq.peripherals_description || "Periféricos vinculados",
              amountCents: eq.peripherals_amount_cents ?? 0,
              isSubItem: true,
            });
          }
        } else if (step.key === "installation_labor") {
          lineItems.push({
            title:
              eq.installation_plan_name || "Mão de Obra — Instalação Técnica",
            subtitle: eqSub,
            amountCents: eq.installation_amount_cents,
          });
        } else if (step.key === "m2m_data_plan") {
          lineItems.push({
            title: eq.data_plan_name || "Plano de Dados M2M",
            subtitle: `${eq.label} • ${formatBillingCycleLabel(
              eq.data_plan_cycle,
              eq.allow_installments,
            )}`,
            amountCents: eq.data_plan_amount_cents,
          });
        }
      }
    }

    const totalAmountCents = lineItems.reduce(
      (sum, item) => sum + item.amountCents,
      0,
    );

    let invoiceDescription = step.suggested_label || step.title;
    let planId: string | undefined;

    if (targetEquipments.length === 1) {
      const eq = targetEquipments[0];
      const hasPeripherals =
        getPeripheralsCents(eq) > 0 ||
        Boolean(eq.peripherals && eq.peripherals.length > 0) ||
        Boolean(eq.peripherals_description);

      if (step.key === "tracker_equipment") {
        invoiceDescription = `${eq.equipment_plan_name || eq.tracker_model}${
          hasPeripherals ? " + Periféricos" : ""
        } • ${eq.label}`;
        planId = eq.equipment_plan_id || undefined;
      } else if (step.key === "installation_labor") {
        invoiceDescription = `${
          eq.installation_plan_name || "Mão de Obra — Instalação"
        } • ${eq.label}`;
        planId = eq.installation_plan_id || undefined;
      } else if (step.key === "m2m_data_plan") {
        invoiceDescription = `${eq.data_plan_name} • ${eq.label}`;
        planId = eq.data_plan_id || undefined;
      }
    } else if (targetEquipments.length > 1) {
      if (step.key === "tracker_equipment") {
        invoiceDescription = `Aquisição de ${targetEquipments.length} Rastreadores (Adesão)`;
      } else if (step.key === "installation_labor") {
        invoiceDescription = `Mão de Obra de Instalação (${targetEquipments.length} unidades)`;
      } else if (step.key === "m2m_data_plan") {
        invoiceDescription = `Planos de Dados M2M (${targetEquipments.length} equipamentos)`;
      }
    }

    let billingCycle: BillingCycle = "one_time";
    let allowInstallments = false;
    if (step.key === "m2m_data_plan") {
      if (targetEquipments.length === 1) {
        const eq = targetEquipments[0];
        billingCycle = eq.data_plan_cycle || "monthly";
        allowInstallments =
          billingCycle === "yearly" && Boolean(eq.allow_installments);
      } else if (targetEquipments.length > 1) {
        const allYearly = targetEquipments.every(
          (e) => e.data_plan_cycle === "yearly",
        );
        billingCycle = allYearly ? "yearly" : "monthly";
        allowInstallments =
          allYearly &&
          targetEquipments.every((e) => Boolean(e.allow_installments));
      } else {
        billingCycle = step.default_cycle || "monthly";
        allowInstallments = billingCycle === "yearly";
      }
    }

    const eqMethods = normalizeSelectedMethods(
      targetEquipments.flatMap((eq) => eq.allowed_payment_methods || []),
    );
    const stepMethods = step.allowed_payment_methods?.length
      ? normalizeSelectedMethods(step.allowed_payment_methods)
      : [];
    const allowedMethods: PaymentMethod[] =
      eqMethods.length > 0
        ? eqMethods
        : stepMethods.length > 0
          ? stepMethods
          : ["pix", "card", "manual"];

    return {
      targetEquipments,
      singleEquipment:
        targetEquipments.length === 1 ? targetEquipments[0] : null,
      lineItems,
      totalAmountCents,
      invoiceDescription,
      planId,
      billingCycle,
      allowInstallments,
      allowedMethods,
    };
  }, [step, equipments, effectiveEquipmentId]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (chargeSpec.totalAmountCents <= 0) {
      setError(
        "O valor total desta etapa está R$ 0,00 (Cortesia). Edite o equipamento vinculado ou dispense a etapa.",
      );
      return;
    }

    setSaving(true);
    setError("");
    try {
      const res = await billingCommands.createStageCharge({
        riderId,
        stageKey: step.key,
        equipment_id: chargeSpec.singleEquipment?.id || undefined,
        plan_id: chargeSpec.planId,
        plan_name: chargeSpec.invoiceDescription,
        billing_cycle: chargeSpec.billingCycle,
        amount_cents: chargeSpec.totalAmountCents,
        allow_installments:
          chargeSpec.billingCycle === "yearly" && chargeSpec.allowInstallments,
        installments:
          chargeSpec.billingCycle === "yearly" && chargeSpec.allowInstallments
            ? 12
            : 1,
        payment_method: chargeSpec.allowedMethods[0],
        allowed_payment_methods: chargeSpec.allowedMethods,
        due_date: dueDate,
        approve_immediately: approveImmediately,
        paid_at: approveImmediately ? paidAt : undefined,
        notes: "",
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
              Etapa {step.step_number} de 3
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

            {/* Scope Selector when multiple equipments are linked */}
            {equipments.length > 1 && (
              <div>
                <label className="mb-1 block font-semibold text-muted-foreground">
                  Equipamentos incluídos na cobrança
                </label>
                <Combobox
                  value={selectedEquipmentId}
                  onChange={setSelectedEquipmentId}
                  searchPlaceholder="Buscar equipamento..."
                  options={[
                    {
                      value: "",
                      label: `Consolidado (${equipments.length} equipamentos)`,
                    },
                    ...equipments.map((eq) => ({
                      value: eq.id,
                      label: `Somente: ${eq.label}${
                        eq.vehicle_plate ? ` (${eq.vehicle_plate})` : ""
                      }`,
                    })),
                  ]}
                />
              </div>
            )}

            {/* Empty equipment notice */}
            {equipments.length === 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-background/60 px-3.5 py-2.5 text-[11px] text-muted-foreground">
                <div className="flex items-center gap-2">
                  <Info className="size-3.5 shrink-0 text-cyan-400" />
                  <span>
                    Nenhum equipamento vinculado. Usando valor padrão da etapa.
                  </span>
                </div>
                {onAddEquipment && (
                  <button
                    type="button"
                    onClick={onAddEquipment}
                    className="font-semibold text-emerald-400 hover:underline cursor-pointer"
                  >
                    Vincular equipamento
                  </button>
                )}
              </div>
            )}

            {/* Clean Itemized Review Card */}
            <div className="overflow-hidden rounded-2xl border border-border/80 bg-background/60">
              <div className="flex items-center justify-between gap-2 border-b border-border/60 px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-foreground">
                    Discriminação dos itens
                  </span>
                  <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                    {formatBillingCycleLabel(
                      chargeSpec.billingCycle,
                      chargeSpec.allowInstallments,
                    )}
                  </span>
                </div>

                {chargeSpec.singleEquipment && onEditEquipment && (
                  <button
                    type="button"
                    onClick={() => onEditEquipment(chargeSpec.singleEquipment!)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm transition hover:bg-emerald-500 cursor-pointer"
                  >
                    <Pencil className="size-3" />
                    Editar
                  </button>
                )}
              </div>

              {/* Invoice Description Summary */}
              <div className="border-b border-border/40 bg-white/[0.015] px-4 py-2 text-[11px] text-muted-foreground">
                Descrição na fatura:{" "}
                <strong className="text-foreground">
                  {chargeSpec.invoiceDescription}
                </strong>
              </div>

              {/* Line Items */}
              <div className="divide-y divide-border/40 px-4">
                {chargeSpec.lineItems.map((item, idx) => (
                  <div
                    key={`${item.title}-${idx}`}
                    className={`flex items-start justify-between gap-3 py-2.5 ${
                      item.isSubItem ? "pl-3" : ""
                    }`}
                  >
                    <div className="min-w-0">
                      <p
                        className={`truncate ${
                          item.isSubItem
                            ? "text-[11px] text-muted-foreground"
                            : "font-medium text-foreground"
                        }`}
                      >
                        {item.isSubItem ? `+ ${item.title}` : item.title}
                      </p>
                      {item.subtitle && (
                        <p className="truncate text-[11px] text-muted-foreground/80">
                          {item.subtitle}
                        </p>
                      )}
                    </div>
                    <span
                      className={`shrink-0 font-mono font-semibold ${
                        item.amountCents === 0
                          ? "text-emerald-400"
                          : item.isSubItem
                            ? "text-[11px] text-foreground/85"
                            : "text-foreground"
                      }`}
                    >
                      {item.amountCents === 0
                        ? "Cortesia"
                        : formatCurrencyCents(item.amountCents)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Total Row */}
              <div className="flex items-center justify-between gap-2 border-t border-border/70 bg-white/[0.025] px-4 py-3">
                <div>
                  <span className="font-semibold text-foreground">
                    Total da cobrança
                  </span>
                  {chargeSpec.billingCycle === "yearly" &&
                    chargeSpec.allowInstallments &&
                    chargeSpec.totalAmountCents > 0 && (
                      <p className="text-[10px] text-muted-foreground">
                        Parcelável em até 12x de{" "}
                        {formatCurrencyCents(
                          Math.round(chargeSpec.totalAmountCents / 12),
                        )}
                      </p>
                    )}
                </div>
                <span className="font-mono text-sm font-bold text-foreground">
                  {formatCurrencyCents(chargeSpec.totalAmountCents)}
                </span>
              </div>

              {/* Payment Methods Read-Only Row */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 px-4 py-2.5">
                <span className="text-[11px] font-medium text-muted-foreground">
                  Meios de pagamento liberados
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {chargeSpec.allowedMethods.map((method) => (
                    <span
                      key={method}
                      className="inline-flex items-center gap-1 rounded-lg border border-border/80 bg-card px-2 py-0.5 text-[11px] font-semibold text-foreground"
                    >
                      <PaymentMethodIcon
                        method={method}
                        className="size-3 text-emerald-400"
                      />
                      {PAYMENT_METHOD_LABELS[method]}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Zero-amount notice */}
            {chargeSpec.totalAmountCents <= 0 && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-[11px] text-amber-200">
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-400" />
                <span>
                  Esta etapa está configurada como <strong>R$ 0,00 (Cortesia)</strong>{" "}
                  no equipamento vinculado. Se não houver valor a cobrar, utilize{" "}
                  <strong>Dispensar etapa</strong> na linha do tempo ou edite o
                  equipamento.
                </span>
              </div>
            )}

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

            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-rose-300">
                <AlertCircle className="size-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-border/70 bg-background/40 px-5 py-3.5 text-xs">
            <span className="font-mono font-bold text-foreground">
              {formatCurrencyCents(chargeSpec.totalAmountCents)}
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
                disabled={saving || chargeSpec.totalAmountCents <= 0}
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
