"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  HandCoins,
  QrCode,
  Sparkles,
  X,
} from "lucide-react";

import { billingCommands } from "@/hooks/use-onboarding-cqrs";
import {
  formatCurrencyCents,
  PLAN_CATEGORY_LABELS,
} from "@/lib/financial-format";
import type {
  OnboardingReadModel,
  PaymentMethod,
  PlanCategory,
  StageChargeView,
  TimelineStepView,
} from "@/lib/types/financial";

function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

interface ApprovePaymentModalProps {
  step: TimelineStepView | null;
  targetCharge?: StageChargeView | null;
  riderId: string;
  customerName: string;
  onClose: () => void;
  onApproved: (updated: OnboardingReadModel) => void;
}

export function ApprovePaymentModal({
  step,
  targetCharge,
  riderId,
  customerName,
  onClose,
  onApproved,
}: ApprovePaymentModalProps) {
  if (!step) return null;
  const key = `${riderId}:${step.key}:${targetCharge?.invoice_id ?? "all"}`;
  return (
    <ApprovePaymentDialog
      key={key}
      step={step}
      targetCharge={targetCharge}
      riderId={riderId}
      customerName={customerName}
      onClose={onClose}
      onApproved={onApproved}
    />
  );
}

function ApprovePaymentDialog({
  step,
  targetCharge,
  riderId,
  customerName,
  onClose,
  onApproved,
}: Omit<ApprovePaymentModalProps, "step"> & { step: TimelineStepView }) {
  const defaultMethod: PaymentMethod =
    targetCharge?.payment_method ||
    step.allowed_payment_methods?.[0] ||
    "pix";

  const [method, setMethod] = useState<PaymentMethod>(defaultMethod);
  const [paidAt, setPaidAt] = useState(todayISO);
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

  const isUnified =
    step.key === "adhesion_unified" || Boolean(targetCharge?.is_unified);
  const coveredLabels = (targetCharge?.covered_stages ?? [])
    .map((k) => PLAN_CATEGORY_LABELS[k as PlanCategory] ?? k)
    .filter(Boolean);

  const displayAmount = targetCharge
    ? targetCharge.amount_cents
    : step.billed_amount_cents > step.paid_amount_cents
      ? step.billed_amount_cents - step.paid_amount_cents
      : step.suggested_amount_cents;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const updated = await billingCommands.approveStagePayment({
        riderId,
        stageKey: isUnified ? "adhesion_unified" : step.key,
        invoice_id: targetCharge?.invoice_id,
        amount_cents: displayAmount,
        payment_method: method,
        paid_at: paidAt,
        notes: notes.trim(),
      });
      onApproved(updated);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao aprovar pagamento.",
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
        className="w-full max-w-md overflow-hidden rounded-2xl border border-emerald-500/30 bg-card shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border/70 bg-emerald-500/[0.06] px-5 py-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
              <CheckCircle2 className="size-3" />
              {isUnified ? "Aprovação Unificada" : "Aprovação de Etapa"}
            </div>
            <h2 className="font-display text-base font-bold text-foreground">
              {isUnified
                ? "Aprovar Cobrança Unificada"
                : `Aprovar Pagamento — ${step.title}`}
            </h2>
            <p className="text-xs text-muted-foreground">
              {customerName} •{" "}
              <strong className="font-mono text-emerald-400">
                {formatCurrencyCents(displayAmount)}
              </strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5 text-xs">
          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2.5 text-[11px] text-emerald-200">
            <span className="inline-flex items-center gap-1 font-semibold">
              <Sparkles className="size-3 text-emerald-400" />
              Efeito na Timeline:
            </span>{" "}
            {isUnified && coveredLabels.length > 0 ? (
              <>
                ao confirmar, as etapas{" "}
                <strong>{coveredLabels.join(" + ")}</strong> ficarão{" "}
                <strong>verdes</strong> simultaneamente na linha do tempo.
              </>
            ) : (
              <>
                ao confirmar, esta etapa ficará <strong>verde</strong> na linha
                do tempo e liberará automaticamente o próximo passo da adesão.
              </>
            )}
          </div>

          <div>
            <label className="mb-1.5 block font-semibold text-muted-foreground">
              Meio utilizado no pagamento
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "pix", label: "PIX", icon: QrCode },
                  { id: "card", label: "Cartão", icon: CreditCard },
                  { id: "manual", label: "Manual", icon: HandCoins },
                ] as const
              ).map((opt) => {
                const Icon = opt.icon;
                const active = method === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMethod(opt.id)}
                    className={`flex flex-col items-center justify-center gap-1 rounded-xl border py-2.5 font-semibold transition cursor-pointer ${
                      active
                        ? "border-emerald-500 bg-emerald-500/15 text-emerald-300"
                        : "border-border bg-background/60 text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Icon className="size-4" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1 block font-semibold text-muted-foreground">
              Data de Confirmação
            </label>
            <input
              type="date"
              value={paidAt}
              onChange={(e) => setPaidAt(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-xs text-foreground focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block font-semibold text-muted-foreground">
              Comprovante / Observação (opcional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: PIX confirmado no extrato / Comprovante conferido"
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground/60 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-rose-300">
              <AlertCircle className="size-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-xl border border-border px-4 py-2 font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white shadow-sm transition hover:bg-emerald-500 disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="size-4" />
              {saving ? "Aprovando..." : "Aprovar & Liberar Etapa"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
