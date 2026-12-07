"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  AlertCircle,
  Bike,
  Check,
  ChevronLeft,
  ChevronRight,
  Cpu,
  CreditCard,
  PlugZap,
  Plus,
  Trash2,
  Wifi,
  Wrench,
  X,
} from "lucide-react";

import { PaymentMethodsPicker } from "@/app/admin/financial/components/payment-methods-picker";
import { Combobox } from "@/app/components/ui/combobox";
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
  DeviceOptionView,
  OnboardingReadModel,
  PaymentMethod,
  VehicleOptionView,
} from "@/lib/types/financial";

type StepId = "vehicle" | "tracker" | "installation" | "m2m" | "payment";

type PeripheralDraft = {
  id: string;
  name: string;
  amountReais: string;
};

const PERIPHERAL_PRESETS = [
  "Bloqueador / Relé",
  "Leitor RFID",
  "Sirene",
  "Botão de Pânico",
  "Sensor de Ignição",
];

function generateAdhesionCode(): string {
  const randomPart =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase()
      : Math.random().toString(36).slice(2, 8).toUpperCase();
  const timePart = Date.now().toString(36).slice(-3).toUpperCase();
  return `ADS-${timePart}${randomPart}`;
}

interface EquipmentPlanModalProps {
  open: boolean;
  riderId: string;
  customerName: string;
  editingEquipment: AcquiredEquipment | null;
  plans: BillingPlan[];
  vehicles: VehicleOptionView[];
  devices: DeviceOptionView[];
  onClose: () => void;
  onSaved: (updated: OnboardingReadModel) => void;
}


export function EquipmentPlanModal({
  open,
  riderId,
  customerName,
  editingEquipment,
  plans,
  vehicles,
  onClose,
  onSaved,
}: EquipmentPlanModalProps) {
  if (!open) return null;
  const key = editingEquipment ? `eq:${editingEquipment.id}` : `new:${riderId}`;
  return (
    <EquipmentPlanDialog
      key={key}
      riderId={riderId}
      customerName={customerName}
      editingEquipment={editingEquipment}
      plans={plans}
      vehicles={vehicles}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}

function EquipmentPlanDialog({
  riderId,
  customerName,
  editingEquipment,
  plans,
  vehicles,
  onClose,
  onSaved,
}: Omit<EquipmentPlanModalProps, "open" | "devices">) {
  const activePlans = useMemo(
    () => plans.filter((p) => p.active !== false),
    [plans],
  );
  const trackerPlans = useMemo(
    () => activePlans.filter((p) => p.category === "tracker_equipment"),
    [activePlans],
  );
  const installPlans = useMemo(
    () => activePlans.filter((p) => p.category === "installation_labor"),
    [activePlans],
  );
  const m2mPlans = useMemo(
    () =>
      activePlans.filter(
        (p) => p.category === "m2m_data_plan" || p.category === "general",
      ),
    [activePlans],
  );

  const defaultTracker = trackerPlans[0];
  const defaultInstall = installPlans[0];
  const defaultM2M = m2mPlans[0];

  const [activeStep, setActiveStep] = useState<StepId>("vehicle");
  const [visitedSteps, setVisitedSteps] = useState<Record<StepId, boolean>>({
    vehicle: true,
    tracker: Boolean(editingEquipment),
    installation: Boolean(editingEquipment),
    m2m: Boolean(editingEquipment),
    payment: Boolean(editingEquipment),
  });

  const [adhesionCode] = useState(
    () => editingEquipment?.label || generateAdhesionCode(),
  );
  const [motorcycleId, setMotorcycleId] = useState(
    editingEquipment?.motorcycle_id || "",
  );
  const [vehiclePlate, setVehiclePlate] = useState(
    editingEquipment?.vehicle_plate || "",
  );

  const [equipmentPlanId, setEquipmentPlanId] = useState(
    editingEquipment
      ? (editingEquipment.equipment_plan_id ?? "")
      : (defaultTracker?.id ?? ""),
  );
  const [trackerModel, setTrackerModel] = useState(
    editingEquipment?.tracker_model ||
    defaultTracker?.name ||
    "Rastreador Veicular J16 4G LTE",
  );
  const [equipmentAmountReais, setEquipmentAmountReais] = useState(
    formatCurrencyCents(
      editingEquipment
        ? editingEquipment.equipment_amount_cents
        : (defaultTracker?.amount_cents ?? 12000),
    ),
  );

  const [peripherals, setPeripherals] = useState<PeripheralDraft[]>(() => {
    if (editingEquipment?.peripherals?.length) {
      return editingEquipment.peripherals.map((item, idx) => ({
        id: `p-${idx}-${Date.now()}`,
        name: item.name,
        amountReais: formatCurrencyCents(item.amount_cents),
      }));
    }
    if (editingEquipment?.peripherals_description) {
      const names = editingEquipment.peripherals_description
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (names.length > 0) {
        return names.map((name, idx) => ({
          id: `p-${idx}-${Date.now()}`,
          name,
          amountReais:
            idx === 0
              ? formatCurrencyCents(editingEquipment.peripherals_amount_cents ?? 0)
              : formatCurrencyCents(0),
        }));
      }
    }
    return [];
  });

  const [installationPlanId, setInstallationPlanId] = useState(
    editingEquipment
      ? (editingEquipment.installation_plan_id ??
          (editingEquipment.installation_amount_cents === 0 ? "free" : ""))
      : (defaultInstall?.id ?? ""),
  );
  const [installationPlanName, setInstallationPlanName] = useState(
    editingEquipment?.installation_plan_name ||
    defaultInstall?.name ||
    "Mão de Obra — Instalação Técnica Padrão",
  );
  const [installationAmountReais, setInstallationAmountReais] = useState(
    formatCurrencyCents(
      editingEquipment
        ? editingEquipment.installation_amount_cents
        : (defaultInstall?.amount_cents ?? 12000),
    ),
  );

  const [dataPlanId, setDataPlanId] = useState(
    editingEquipment
      ? (editingEquipment.data_plan_id ?? "")
      : (defaultM2M?.id ?? ""),
  );
  const [dataPlanName, setDataPlanName] = useState(
    editingEquipment?.data_plan_name ||
    defaultM2M?.name ||
    "Plano de Dados M2M 4G Multi-Operadora",
  );
  const [dataPlanCycle, setDataPlanCycle] = useState<BillingCycle>(
    editingEquipment?.data_plan_cycle ||
    (defaultM2M?.billing_cycle === "yearly" ? "yearly" : "monthly"),
  );
  const [dataPlanAmountReais, setDataPlanAmountReais] = useState(
    formatCurrencyCents(
      editingEquipment
        ? editingEquipment.data_plan_amount_cents
        : (defaultM2M?.amount_cents ?? 3990),
    ),
  );
  const [allowInstallments, setAllowInstallments] = useState(
    editingEquipment
      ? Boolean(editingEquipment.allow_installments)
      : Boolean(defaultM2M?.allow_installments ?? true),
  );
  const [allowedMethods, setAllowedMethods] = useState<PaymentMethod[]>(
    editingEquipment?.allowed_payment_methods?.length
      ? normalizeSelectedMethods(editingEquipment.allowed_payment_methods)
      : ["pix", "card", "manual"],
  );
  const [notes, setNotes] = useState(editingEquipment?.notes || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [saving, onClose]);

  const equipmentCents = parsePriceInputToCents(equipmentAmountReais);
  const peripheralsCents = peripherals.reduce(
    (sum, item) => sum + parsePriceInputToCents(item.amountReais),
    0,
  );
  const installCents = parsePriceInputToCents(installationAmountReais);
  const dataPlanCents = parsePriceInputToCents(dataPlanAmountReais);

  const steps = useMemo(() => {
    const selectedVehicle = vehicles.find((v) => v.id === motorcycleId);
    const vehicleSummary = selectedVehicle
      ? selectedVehicle.license_plate || selectedVehicle.display_name
      : vehiclePlate.trim()
        ? `Placa ${vehiclePlate.trim()}`
        : adhesionCode;

    const trackerValid = trackerModel.trim().length > 0;
    const installValid = installationPlanName.trim().length > 0;
    const m2mValid = dataPlanName.trim().length > 0 && dataPlanCents > 0;
    const paymentValid = allowedMethods.length > 0;

    return [
      {
        id: "vehicle" as StepId,
        title: "1. Veículo",
        subtitle: vehicleSummary,
        valid: Boolean(adhesionCode),
        icon: Bike,
      },
      {
        id: "tracker" as StepId,
        title: "2. Rastreador & Periféricos",
        subtitle: `${formatCurrencyCents(equipmentCents + peripheralsCents)}${peripheralsCents > 0 ? " (+perif.)" : ""}`,
        valid: trackerValid,
        icon: Cpu,
      },
      {
        id: "installation" as StepId,
        title: "3. Instalação",
        subtitle:
          installCents === 0
            ? "Cortesia / Isento"
            : formatCurrencyCents(installCents),
        valid: installValid,
        icon: Wrench,
      },
      {
        id: "m2m" as StepId,
        title: "4. Plano M2M",
        subtitle: m2mValid
          ? `${formatCurrencyCents(dataPlanCents)} • ${dataPlanCycle === "yearly" ? "Anual" : "Mensal"}`
          : "Defina o valor",
        valid: m2mValid,
        icon: Wifi,
      },
      {
        id: "payment" as StepId,
        title: "5. Pagamento",
        subtitle: paymentValid
          ? `${allowedMethods.length} ${allowedMethods.length === 1 ? "meio ativo" : "meios ativos"}`
          : "Selecione ao menos 1",
        valid: paymentValid,
        icon: CreditCard,
      },
    ];
  }, [
    vehicles,
    motorcycleId,
    vehiclePlate,
    adhesionCode,
    trackerModel,
    equipmentCents,
    peripheralsCents,
    installationPlanName,
    installCents,
    dataPlanName,
    dataPlanCents,
    dataPlanCycle,
    allowedMethods,
  ]);

  const activeIndex = steps.findIndex((s) => s.id === activeStep);
  const validCount = steps.filter((s) => s.valid).length;
  const allValid = validCount === steps.length;

  const goToStep = (nextId: StepId) => {
    setError("");
    setActiveStep(nextId);
    setVisitedSteps((prev) => ({ ...prev, [nextId]: true }));
  };

  const handleNext = () => {
    if (activeIndex < steps.length - 1) {
      goToStep(steps[activeIndex + 1].id);
    }
  };

  const handlePrev = () => {
    if (activeIndex > 0) {
      goToStep(steps[activeIndex - 1].id);
    }
  };

  const handleSelectVehicle = (vid: string) => {
    setMotorcycleId(vid);
    const v = vehicles.find((item) => item.id === vid);
    if (v) {
      setVehiclePlate(v.license_plate);
    }
  };

  const handleSelectTrackerPlan = (pid: string) => {
    setEquipmentPlanId(pid);
    const p = trackerPlans.find((item) => item.id === pid);
    if (p) {
      setTrackerModel(p.name);
      setEquipmentAmountReais(formatCurrencyCents(p.amount_cents));
    }
  };

  const handleTogglePeripheralPreset = (item: string) => {
    setPeripherals((prev) => {
      const exists = prev.some(
        (p) => p.name.trim().toLowerCase() === item.toLowerCase(),
      );
      if (exists) {
        return prev.filter(
          (p) => p.name.trim().toLowerCase() !== item.toLowerCase(),
        );
      }
      return [
        ...prev,
        {
          id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: item,
          amountReais: formatCurrencyCents(0),
        },
      ];
    });
  };

  const handleAddPeripheral = () => {
    setPeripherals((prev) => [
      ...prev,
      {
        id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: "",
        amountReais: formatCurrencyCents(0),
      },
    ]);
  };

  const handleUpdatePeripheral = (
    id: string,
    patch: Partial<Pick<PeripheralDraft, "name" | "amountReais">>,
  ) => {
    setPeripherals((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  };

  const handleRemovePeripheral = (id: string) => {
    setPeripherals((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSelectInstallPlan = (pid: string) => {
    setInstallationPlanId(pid);
    if (pid === "free") {
      setInstallationPlanName("Instalação Isenta / Cortesia");
      setInstallationAmountReais(formatCurrencyCents(0));
      return;
    }
    const p = installPlans.find((item) => item.id === pid);
    if (p) {
      setInstallationPlanName(p.name);
      setInstallationAmountReais(formatCurrencyCents(p.amount_cents));
    }
  };

  const handleSelectM2MPlan = (pid: string) => {
    setDataPlanId(pid);
    const p = m2mPlans.find((item) => item.id === pid);
    if (p) {
      setDataPlanName(p.name);
      const nextCycle =
        p.billing_cycle === "yearly" ? "yearly" : ("monthly" as BillingCycle);
      setDataPlanCycle(nextCycle);
      setDataPlanAmountReais(formatCurrencyCents(p.amount_cents));
      setAllowInstallments(
        nextCycle === "yearly" ? Boolean(p.allow_installments) : false,
      );
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!trackerModel.trim()) {
      goToStep("tracker");
      setError("Informe o modelo do rastreador.");
      return;
    }
    if (!installationPlanName.trim()) {
      goToStep("installation");
      setError("Informe a descrição da instalação.");
      return;
    }
    if (!dataPlanName.trim() || dataPlanCents <= 0) {
      goToStep("m2m");
      setError(
        "Defina um plano M2M válido com valor maior que R$ 0,00 para este equipamento.",
      );
      return;
    }
    if (allowedMethods.length === 0) {
      goToStep("payment");
      setError("Selecione pelo menos um meio de pagamento permitido.");
      return;
    }

    const normalizedPeripherals = peripherals
      .map((item) => ({
        name: item.name.trim(),
        amount_cents: parsePriceInputToCents(item.amountReais),
      }))
      .filter((item) => item.name.length > 0 || item.amount_cents > 0);

    setSaving(true);
    setError("");
    try {
      const updated = await billingCommands.saveEquipment({
        riderId,
        equipmentId: editingEquipment?.id,
        label: adhesionCode,
        tracker_model: trackerModel.trim(),
        motorcycle_id: motorcycleId || undefined,
        vehicle_plate: vehiclePlate.trim(),
        equipment_plan_id:
          equipmentCents > 0 && equipmentPlanId ? equipmentPlanId : undefined,
        equipment_plan_name: trackerModel.trim(),
        equipment_amount_cents: equipmentCents,
        peripherals: normalizedPeripherals,
        peripherals_description: normalizedPeripherals
          .map((p) => p.name)
          .filter(Boolean)
          .join(", "),
        peripherals_amount_cents: peripheralsCents,
        installation_plan_id:
          installCents > 0 &&
          installationPlanId &&
          installationPlanId !== "free"
            ? installationPlanId
            : undefined,
        installation_plan_name: installationPlanName.trim(),
        installation_amount_cents: installCents,
        data_plan_id: dataPlanId || undefined,
        data_plan_name: dataPlanName.trim(),
        data_plan_cycle: dataPlanCycle,
        data_plan_amount_cents: dataPlanCents,
        allow_installments: dataPlanCycle === "yearly" && allowInstallments,
        allowed_payment_methods: allowedMethods,
        notes: notes.trim(),
      });
      onSaved(updated);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao salvar equipamento.",
      );
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    "w-full rounded-lg border border-border/70 bg-transparent px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground/50 focus:border-primary focus:outline-none transition-colors";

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
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border/80 bg-card shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border/50 px-6 py-4">
          <div>
            <h2 className="font-display text-base font-bold tracking-tight text-foreground">
              {editingEquipment
                ? "Editar Equipamento & Plano Vinculado"
                : "Adicionar Equipamento na Adesão & Definir Plano"}
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Cliente:{" "}
              <strong className="text-foreground">{customerName}</strong> •
              Adesão{" "}
              <span className="font-mono text-foreground">{adhesionCode}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-secondary/60 hover:text-foreground cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          {/* Body: Lateral Vertical Timeline + Single Context */}
          <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[225px_1fr]">
            {/* Vertical Lateral Timeline (Desktop) + Compact Progress (Mobile) */}
            <aside className="border-b border-border/50 px-5 py-4 md:border-b-0 md:border-r">
              <div className="mb-3 flex items-center justify-between text-[11px]">
                <span className="font-semibold uppercase tracking-wider text-muted-foreground">
                  Validação
                </span>
                <span className="font-mono font-semibold text-emerald-400">
                  {validCount}/{steps.length}
                </span>
              </div>

              {/* Subtle progress bar */}
              <div className="mb-4 h-1 w-full overflow-hidden rounded-full bg-border/50">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-300 ease-out"
                  style={{ width: `${(validCount / steps.length) * 100}%` }}
                />
              </div>

              {/* Mobile horizontal pills */}
              <div className="flex gap-1.5 overflow-x-auto pb-1 md:hidden">
                {steps.map((step) => {
                  const isCurrent = step.id === activeStep;
                  const isDone = step.valid && visitedSteps[step.id];
                  return (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() => goToStep(step.id)}
                      className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition cursor-pointer ${isCurrent
                          ? "border-primary text-foreground"
                          : isDone
                            ? "border-emerald-500/40 text-emerald-400"
                            : "border-border/60 text-muted-foreground"
                        }`}
                    >
                      {step.title}
                    </button>
                  );
                })}
              </div>

              {/* Desktop vertical timeline */}
              <nav aria-label="Etapas de configuração" className="hidden md:block">
                <ol className="space-y-0">
                  {steps.map((step, idx) => {
                    const isCurrent = step.id === activeStep;
                    const isVisited = visitedSteps[step.id];
                    const isDone = step.valid && isVisited && !isCurrent;
                    const hasIssue = !step.valid && isVisited;
                    const isLast = idx === steps.length - 1;

                    return (
                      <li key={step.id} className="relative flex gap-3 pb-4 last:pb-0">
                        {!isLast && (
                          <span
                            aria-hidden="true"
                            className={`absolute left-[11px] top-6 bottom-0 w-px transition-colors duration-200 ${step.valid && isVisited
                                ? "bg-emerald-500/50"
                                : "bg-border/60"
                              }`}
                          />
                        )}
                        <button
                          type="button"
                          onClick={() => goToStep(step.id)}
                          className="group flex w-full items-start gap-3 text-left cursor-pointer"
                        >
                          <span
                            className={`relative z-10 mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold transition-all duration-200 ${isCurrent
                                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                                : hasIssue
                                  ? "border-rose-500/70 text-rose-400"
                                  : isDone
                                    ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-400"
                                    : "border-border/80 bg-card text-muted-foreground group-hover:border-foreground/40"
                              }`}
                          >
                            {isDone ? (
                              <Check className="size-3.5" />
                            ) : (
                              <span>{idx + 1}</span>
                            )}
                          </span>

                          <div className="min-w-0 flex-1">
                            <div
                              className={`text-xs font-semibold transition-colors ${isCurrent
                                  ? "text-foreground"
                                  : "text-muted-foreground group-hover:text-foreground"
                                }`}
                            >
                              {step.title.replace(/^\d+\.\s*/, "")}
                            </div>
                            <div
                              className={`mt-0.5 truncate text-[11px] ${hasIssue
                                  ? "text-rose-400"
                                  : "text-muted-foreground/80"
                                }`}
                            >
                              {step.subtitle}
                            </div>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </nav>
            </aside>

            {/* Active Context Panel */}
            <div className="min-h-[340px] overflow-y-auto px-6 py-5 text-xs">
              <div key={activeStep} className="animate-step-enter space-y-4">
                {activeStep === "vehicle" && (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-3">
                      <div className="flex items-center gap-2 font-semibold text-foreground">
                        <Bike className="size-4 text-primary" />
                        <span>1. Identificação do Veículo</span>
                      </div>
                      <span className="rounded-md border border-border/60 px-2.5 py-1 font-mono text-[11px] text-muted-foreground">
                        Adesão:{" "}
                        <strong className="text-foreground">
                          {adhesionCode}
                        </strong>
                      </span>
                    </div>

                    <p className="text-[11px] text-muted-foreground">
                      A identificação única desta adesão é gerada
                      automaticamente. Vincule um veículo cadastrado ou informe
                      a placa, se desejar.
                    </p>

                    <div className="space-y-3">
                      {vehicles.length > 0 && (
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                            Vincular veículo já cadastrado (opcional)
                          </label>
                          <Combobox
                            value={motorcycleId}
                            onChange={handleSelectVehicle}
                            placeholder="Selecionar ou informar apenas a placa..."
                            searchPlaceholder="Buscar veículo ou placa..."
                            options={[
                              {
                                value: "",
                                label: "Selecionar ou informar apenas a placa...",
                              },
                              ...vehicles.map((v) => ({
                                value: v.id,
                                label: `${v.display_name} (${v.license_plate || "Sem placa"})`,
                              })),
                            ]}
                          />
                        </div>
                      )}

                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                          Placa (opcional)
                        </label>
                        <input
                          type="text"
                          value={vehiclePlate}
                          onChange={(e) =>
                            setVehiclePlate(e.target.value.toUpperCase())
                          }
                          placeholder="ABC1D23"
                          className={`${inputCls} max-w-xs font-mono uppercase`}
                        />
                      </div>
                    </div>
                  </>
                )}

                {activeStep === "tracker" && (
                  <>
                    <div className="flex items-center gap-2 border-b border-border/40 pb-3 font-semibold text-foreground">
                      <Cpu className="size-4 text-cyan-400" />
                      <span>2. Custo do Rastreador & Periféricos</span>
                    </div>

                    <div className="space-y-3">
                      {trackerPlans.length > 0 && (
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                            Equipamento do catálogo
                          </label>
                          <Combobox
                            value={equipmentPlanId}
                            onChange={handleSelectTrackerPlan}
                            placeholder="Valor personalizado..."
                            searchPlaceholder="Buscar equipamento..."
                            options={[
                              {
                                value: "",
                                label: "Valor personalizado...",
                              },
                              ...trackerPlans.map((p) => ({
                                value: p.id,
                                label: `${p.name} — ${formatCurrencyCents(p.amount_cents)}`,
                              })),
                            ]}
                          />
                        </div>
                      )}

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                        <div className="sm:col-span-8">
                          <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                            Modelo do rastreador
                          </label>
                          <input
                            type="text"
                            value={trackerModel}
                            onChange={(e) => setTrackerModel(e.target.value)}
                            placeholder="Modelo do rastreador"
                            className={inputCls}
                          />
                        </div>
                        <div className="sm:col-span-4">
                          <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                            Valor (R$)
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={equipmentAmountReais}
                            onChange={(e) =>
                              setEquipmentAmountReais(
                                formatPriceInputFromDigits(e.target.value),
                              )
                            }
                            className={`${inputCls} font-mono text-sm font-bold`}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3 border-t border-border/40 pt-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-semibold text-foreground">
                          <PlugZap className="size-4 text-violet-400" />
                          <span>Periféricos (Bloqueadores, RFID, etc.)</span>
                        </div>
                        <button
                          type="button"
                          onClick={handleAddPeripheral}
                          className="inline-flex items-center gap-1 rounded-md border border-border/70 px-2 py-1 text-[11px] font-medium text-muted-foreground transition hover:border-primary/60 hover:text-foreground cursor-pointer"
                        >
                          <Plus className="size-3" />
                          Adicionar item
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {PERIPHERAL_PRESETS.map((item) => {
                          const active = peripherals.some(
                            (p) =>
                              p.name.trim().toLowerCase() === item.toLowerCase(),
                          );
                          return (
                            <button
                              key={item}
                              type="button"
                              onClick={() => handleTogglePeripheralPreset(item)}
                              className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${active
                                  ? "border-primary/60 text-primary"
                                  : "border-border/70 text-muted-foreground hover:border-border hover:text-foreground"
                                }`}
                            >
                              {active ? `✓ ${item}` : `+ ${item}`}
                            </button>
                          );
                        })}
                      </div>

                      {peripherals.length > 0 ? (
                        <div className="space-y-2">
                          {peripherals.map((item, idx) => (
                            <div
                              key={item.id}
                              className="grid grid-cols-12 items-center gap-2"
                            >
                              <div className="col-span-7">
                                <input
                                  type="text"
                                  value={item.name}
                                  onChange={(e) =>
                                    handleUpdatePeripheral(item.id, {
                                      name: e.target.value,
                                    })
                                  }
                                  placeholder={`Periférico #${idx + 1} (ex: Bloqueador 12V)`}
                                  className={inputCls}
                                />
                              </div>
                              <div className="col-span-4">
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  value={item.amountReais}
                                  onChange={(e) =>
                                    handleUpdatePeripheral(item.id, {
                                      amountReais: formatPriceInputFromDigits(
                                        e.target.value,
                                      ),
                                    })
                                  }
                                  aria-label={`Valor do periférico ${item.name || idx + 1}`}
                                  className={`${inputCls} font-mono font-semibold`}
                                />
                              </div>
                              <div className="col-span-1 flex justify-end">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleRemovePeripheral(item.id)
                                  }
                                  title="Remover periférico"
                                  className="rounded-md p-1.5 text-muted-foreground transition hover:text-rose-400 cursor-pointer"
                                >
                                  <Trash2 className="size-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}

                          <div className="flex items-center justify-between border-t border-border/30 pt-2 text-[11px] text-muted-foreground">
                            <span>Subtotal periféricos ({peripherals.length})</span>
                            <strong className="font-mono text-foreground">
                              {formatCurrencyCents(peripheralsCents)}
                            </strong>
                          </div>
                        </div>
                      ) : (
                        <p className="text-[11px] text-muted-foreground/80">
                          Selecione acima ou clique em &ldquo;Adicionar item&rdquo;
                          para informar periféricos com valores individuais.
                        </p>
                      )}
                    </div>
                  </>
                )}

                {activeStep === "installation" && (
                  <>
                    <div className="flex items-center gap-2 border-b border-border/40 pb-3 font-semibold text-foreground">
                      <Wrench className="size-4 text-amber-400" />
                      <span>3. Mão de Obra da Instalação</span>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                          Tabela de instalação
                        </label>
                        <Combobox
                          value={installationPlanId}
                          onChange={handleSelectInstallPlan}
                          placeholder="Valor personalizado..."
                          searchPlaceholder="Buscar tabela de instalação..."
                          options={[
                            ...installPlans.map((p) => ({
                              value: p.id,
                              label: `${p.name} — ${formatCurrencyCents(p.amount_cents)}`,
                            })),
                            {
                              value: "free",
                              label: "Cortesia / Isento (R$ 0,00)",
                            },
                            {
                              value: "",
                              label: "Valor personalizado...",
                            },
                          ]}
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                        <div className="sm:col-span-8">
                          <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                            Descrição da instalação
                          </label>
                          <input
                            type="text"
                            value={installationPlanName}
                            onChange={(e) =>
                              setInstallationPlanName(e.target.value)
                            }
                            placeholder="Descrição da instalação"
                            className={inputCls}
                          />
                        </div>
                        <div className="sm:col-span-4">
                          <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                            Valor (R$)
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={installationAmountReais}
                            onChange={(e) =>
                              setInstallationAmountReais(
                                formatPriceInputFromDigits(e.target.value),
                              )
                            }
                            className={`${inputCls} font-mono text-sm font-bold`}
                          />
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {activeStep === "m2m" && (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-3">
                      <div className="flex items-center gap-2 font-semibold text-foreground">
                        <Wifi className="size-4 text-emerald-400" />
                        <span>
                          4. Plano de Dados M2M definido para este Equipamento
                        </span>
                      </div>
                      <span className="text-[11px] font-medium text-emerald-400">
                        Por Equipamento
                      </span>
                    </div>

                    {/* Inputs ABOVE plan presets/info */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                      <div className="sm:col-span-5">
                        <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                          Nome do Plano M2M
                        </label>
                        <input
                          type="text"
                          value={dataPlanName}
                          onChange={(e) => setDataPlanName(e.target.value)}
                          className={inputCls}
                        />
                      </div>
                      <div className="sm:col-span-4">
                        <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                          Ciclo do Plano
                        </label>
                        <Combobox
                          value={dataPlanCycle}
                          onChange={(val) =>
                            setDataPlanCycle(val as BillingCycle)
                          }
                          searchable={false}
                          options={[
                            { value: "monthly", label: "Mensal Recorrente" },
                            { value: "yearly", label: "Anual (12 meses)" },
                          ]}
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                          Valor Plano (R$)
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={dataPlanAmountReais}
                          onChange={(e) =>
                            setDataPlanAmountReais(
                              formatPriceInputFromDigits(e.target.value),
                            )
                          }
                          className={`${inputCls} font-mono font-bold`}
                        />
                      </div>
                    </div>

                    {dataPlanCycle === "yearly" && (
                      <label className="flex cursor-pointer items-center gap-2 text-[11px] text-foreground">
                        <input
                          type="checkbox"
                          checked={allowInstallments}
                          onChange={(e) =>
                            setAllowInstallments(e.target.checked)
                          }
                          className="size-4 rounded border-border accent-emerald-500"
                        />
                        <span>
                          Permitir parcelamento em até 12x no cartão de crédito
                        </span>
                      </label>
                    )}

                    {/* Plan presets / infos BELOW inputs */}
                    {m2mPlans.length > 0 && (
                      <div className="space-y-1.5 border-t border-border/40 pt-3">
                        <span className="block text-[11px] font-medium text-muted-foreground">
                          Planos do catálogo (clique para preencher)
                        </span>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {m2mPlans.slice(0, 6).map((p) => {
                            const selected = dataPlanId === p.id;
                            return (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => handleSelectM2MPlan(p.id)}
                                className={`flex flex-col items-start rounded-lg border p-2.5 text-left transition cursor-pointer ${selected
                                    ? "border-emerald-500/80 text-foreground"
                                    : "border-border/60 text-muted-foreground hover:border-border hover:text-foreground"
                                  }`}
                              >
                                <span className="line-clamp-1 font-semibold text-foreground">
                                  {p.name}
                                </span>
                                <span className="mt-1 font-mono text-xs font-bold text-emerald-400">
                                  {formatCurrencyCents(p.amount_cents)}
                                </span>
                                <span className="text-[10px] opacity-80">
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
                  </>
                )}

                {activeStep === "payment" && (
                  <>
                    <div className="flex items-center gap-2 border-b border-border/40 pb-3 font-semibold text-foreground">
                      <CreditCard className="size-4 text-primary" />
                      <span>5. Meios de Pagamento</span>
                    </div>

                    <PaymentMethodsPicker
                      label="Meios de pagamento liberados para este equipamento"
                      selectedMethods={allowedMethods}
                      onChange={setAllowedMethods}
                      billingCycle={dataPlanCycle}
                      allowInstallments={allowInstallments}
                    />

                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                        Observação técnica / comercial (opcional)
                      </label>
                      <input
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Ex: Instalação oculta sob carenagem + relé de bloqueio"
                        className={inputCls}
                      />
                    </div>
                  </>
                )}

                {error && (
                  <div className="flex items-center gap-2 rounded-lg border border-rose-500/40 px-3 py-2.5 text-rose-400">
                    <AlertCircle className="size-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Summary & Navigation Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/50 px-6 py-3.5 text-xs">
            <div className="text-[11px] text-muted-foreground">
              Adesão unidade:{" "}
              <strong className="font-mono text-foreground">
                {formatCurrencyCents(
                  equipmentCents + peripheralsCents + installCents,
                )}
              </strong>{" "}
              • Plano M2M:{" "}
              <strong className="font-mono text-emerald-400">
                {formatCurrencyCents(dataPlanCents)}
              </strong>
            </div>

            <div className="flex items-center gap-2">
              {activeIndex > 0 ? (
                <button
                  type="button"
                  onClick={handlePrev}
                  disabled={saving}
                  className="inline-flex items-center gap-1 rounded-lg border border-border/80 px-3 py-2 font-semibold text-muted-foreground transition hover:bg-secondary/60 hover:text-foreground cursor-pointer"
                >
                  <ChevronLeft className="size-3.5" />
                  Anterior
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  disabled={saving}
                  className="rounded-lg border border-border/80 px-3.5 py-2 font-semibold text-muted-foreground transition hover:bg-secondary/60 hover:text-foreground cursor-pointer"
                >
                  Cancelar
                </button>
              )}

              {activeIndex < steps.length - 1 ? (
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-1 rounded-lg border border-primary/60 px-3.5 py-2 font-semibold text-primary transition hover:bg-primary/10 cursor-pointer"
                >
                  Próximo
                  <ChevronRight className="size-3.5" />
                </button>
              ) : null}

              {(activeIndex === steps.length - 1 || allValid) && (
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50 cursor-pointer"
                >
                  {saving
                    ? "Salvando..."
                    : editingEquipment
                      ? "Salvar Equipamento"
                      : "Adicionar à Adesão"}
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
