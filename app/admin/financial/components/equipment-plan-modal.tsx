"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  AlertCircle,
  Bike,
  Cpu,
  Sparkles,
  Wifi,
  Wrench,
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
  DeviceOptionView,
  OnboardingReadModel,
  PaymentMethod,
  VehicleOptionView,
} from "@/lib/types/financial";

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
  devices,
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
      devices={devices}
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
  devices,
  onClose,
  onSaved,
}: Omit<EquipmentPlanModalProps, "open">) {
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

  const [motorcycleId, setMotorcycleId] = useState(
    editingEquipment?.motorcycle_id || "",
  );
  const [deviceId, setDeviceId] = useState(editingEquipment?.device_id || "");
  const [label, setLabel] = useState(editingEquipment?.label || "");
  const [vehiclePlate, setVehiclePlate] = useState(
    editingEquipment?.vehicle_plate || "",
  );
  const [serialNumber, setSerialNumber] = useState(
    editingEquipment?.serial_number || "",
  );

  const [equipmentPlanId, setEquipmentPlanId] = useState(
    editingEquipment?.equipment_plan_id || defaultTracker?.id || "",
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
        : (defaultTracker?.amount_cents ?? 28900),
    ),
  );

  const [installationPlanId, setInstallationPlanId] = useState(
    editingEquipment?.installation_plan_id || defaultInstall?.id || "",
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
    editingEquipment?.data_plan_id || defaultM2M?.id || "",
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

  const handleSelectVehicle = (vid: string) => {
    setMotorcycleId(vid);
    const v = vehicles.find((item) => item.id === vid);
    if (v) {
      setVehiclePlate(v.license_plate);
      setLabel(
        v.license_plate
          ? `${v.display_name} • ${v.license_plate}`
          : v.display_name,
      );
    }
  };

  const handleSelectDevice = (did: string) => {
    setDeviceId(did);
    const d = devices.find((item) => item.id === did);
    if (d) {
      setSerialNumber(d.serial_number);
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
      if (p.allowed_payment_methods?.length) {
        setAllowedMethods(normalizeSelectedMethods(p.allowed_payment_methods));
      }
    }
  };

  const equipmentCents = parsePriceInputToCents(equipmentAmountReais);
  const installCents = parsePriceInputToCents(installationAmountReais);
  const dataPlanCents = parsePriceInputToCents(dataPlanAmountReais);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!dataPlanName.trim() || dataPlanCents <= 0) {
      setError("Defina um plano M2M válido com valor maior que R$ 0,00 para este equipamento.");
      return;
    }
    if (allowedMethods.length === 0) {
      setError("Selecione pelo menos um meio de pagamento permitido.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const updated = await billingCommands.saveEquipment({
        riderId,
        equipmentId: editingEquipment?.id,
        label: label.trim(),
        tracker_model: trackerModel.trim(),
        serial_number: serialNumber.trim(),
        device_id: deviceId || undefined,
        motorcycle_id: motorcycleId || undefined,
        vehicle_plate: vehiclePlate.trim(),
        equipment_plan_id: equipmentPlanId || undefined,
        equipment_plan_name: trackerModel.trim(),
        equipment_amount_cents: equipmentCents,
        installation_plan_id:
          installationPlanId && installationPlanId !== "free"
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
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border/70 px-5 py-4">
          <div>
            <h2 className="font-display text-base font-bold tracking-tight text-foreground">
              {editingEquipment
                ? "Editar Equipamento & Plano Vinculado"
                : "Adicionar Equipamento na Adesão & Definir Plano"}
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Cliente: <strong className="text-foreground">{customerName}</strong> — configure o rastreador, instalação e o plano M2M exclusivo desta unidade.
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
          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4 text-xs">
            {/* Section 1: Vehicle & Hardware Link */}
            <div className="space-y-3 rounded-xl border border-border/70 bg-background/40 p-3.5">
              <div className="flex items-center gap-2 font-semibold text-foreground">
                <Bike className="size-4 text-primary" />
                <span>1. Identificação do Veículo & Módulo IMEI</span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {vehicles.length > 0 && (
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
                      Vincular veículo já cadastrado (opcional)
                    </label>
                    <select
                      value={motorcycleId}
                      onChange={(e) => handleSelectVehicle(e.target.value)}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground focus:border-primary focus:outline-none"
                    >
                      <option value="">Digitar manualmente...</option>
                      {vehicles.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.display_name} ({v.license_plate || "Sem placa"})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {devices.length > 0 && (
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
                      Vincular rastreador do estoque (opcional)
                    </label>
                    <select
                      value={deviceId}
                      onChange={(e) => handleSelectDevice(e.target.value)}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground focus:border-primary focus:outline-none"
                    >
                      <option value="">Definir IMEI depois / manual...</option>
                      {devices.map((d) => (
                        <option key={d.id} value={d.id}>
                          IMEI {d.serial_number} • {d.protocol.toUpperCase()} ({d.status})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-5">
                  <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
                    Identificação na Adesão
                  </label>
                  <input
                    type="text"
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder="Ex: Honda CG 160 Titan"
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
                    Placa (opcional)
                  </label>
                  <input
                    type="text"
                    value={vehiclePlate}
                    onChange={(e) => setVehiclePlate(e.target.value.toUpperCase())}
                    placeholder="ABC1D23"
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-xs uppercase text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
                    IMEI / Nº de Série (opcional)
                  </label>
                  <input
                    type="text"
                    value={serialNumber}
                    onChange={(e) => setSerialNumber(e.target.value)}
                    placeholder="Ex: 865432059102938"
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-xs text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Section 2: Tracker Hardware Cost & Installation */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-2.5 rounded-xl border border-border/70 bg-background/40 p-3.5">
                <div className="flex items-center gap-2 font-semibold text-foreground">
                  <Cpu className="size-4 text-cyan-400" />
                  <span>2. Custo do Rastreador</span>
                </div>
                {trackerPlans.length > 0 && (
                  <select
                    value={equipmentPlanId}
                    onChange={(e) => handleSelectTrackerPlan(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-2.5 py-2 text-xs text-foreground focus:border-primary focus:outline-none"
                  >
                    <option value="">Valor personalizado...</option>
                    {trackerPlans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} — {formatCurrencyCents(p.amount_cents)}
                      </option>
                    ))}
                  </select>
                )}
                <input
                  type="text"
                  value={trackerModel}
                  onChange={(e) => setTrackerModel(e.target.value)}
                  placeholder="Modelo do rastreador"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground focus:border-primary focus:outline-none"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  value={equipmentAmountReais}
                  onChange={(e) =>
                    setEquipmentAmountReais(
                      formatPriceInputFromDigits(e.target.value),
                    )
                  }
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm font-bold text-foreground focus:border-primary focus:outline-none"
                />
              </div>

              <div className="space-y-2.5 rounded-xl border border-border/70 bg-background/40 p-3.5">
                <div className="flex items-center gap-2 font-semibold text-foreground">
                  <Wrench className="size-4 text-amber-400" />
                  <span>3. Mão de Obra da Instalação</span>
                </div>
                <select
                  value={installationPlanId}
                  onChange={(e) => handleSelectInstallPlan(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-2.5 py-2 text-xs text-foreground focus:border-primary focus:outline-none"
                >
                  {installPlans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {formatCurrencyCents(p.amount_cents)}
                    </option>
                  ))}
                  <option value="free">Cortesia / Isento (R$ 0,00)</option>
                  <option value="">Valor personalizado...</option>
                </select>
                <input
                  type="text"
                  value={installationPlanName}
                  onChange={(e) => setInstallationPlanName(e.target.value)}
                  placeholder="Descrição da instalação"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground focus:border-primary focus:outline-none"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  value={installationAmountReais}
                  onChange={(e) =>
                    setInstallationAmountReais(
                      formatPriceInputFromDigits(e.target.value),
                    )
                  }
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm font-bold text-foreground focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            {/* Section 3: Dedicated M2M Data Plan for THIS Equipment */}
            <div className="space-y-3 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.04] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold text-foreground">
                  <Wifi className="size-4 text-emerald-400" />
                  <span>4. Plano de Dados M2M definido para este Equipamento</span>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                  <Sparkles className="size-2.5" />
                  Por Equipamento
                </span>
              </div>

              {m2mPlans.length > 0 && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {m2mPlans.slice(0, 6).map((p) => {
                    const selected = dataPlanId === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleSelectM2MPlan(p.id)}
                        className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition cursor-pointer ${
                          selected
                            ? "border-emerald-500 bg-emerald-500/15 text-foreground shadow-sm"
                            : "border-border bg-card/80 text-muted-foreground hover:border-emerald-500/40 hover:text-foreground"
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
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-5">
                  <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
                    Nome do Plano M2M
                  </label>
                  <input
                    type="text"
                    value={dataPlanName}
                    onChange={(e) => setDataPlanName(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
                    Ciclo do Plano
                  </label>
                  <select
                    value={dataPlanCycle}
                    onChange={(e) =>
                      setDataPlanCycle(e.target.value as BillingCycle)
                    }
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground focus:border-primary focus:outline-none"
                  >
                    <option value="monthly">Mensal Recorrente</option>
                    <option value="yearly">Anual (12 meses)</option>
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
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
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-xs font-bold text-foreground focus:border-primary focus:outline-none"
                  />
                </div>
              </div>

              {dataPlanCycle === "yearly" && (
                <label className="flex cursor-pointer items-center gap-2 text-[11px] text-foreground">
                  <input
                    type="checkbox"
                    checked={allowInstallments}
                    onChange={(e) => setAllowInstallments(e.target.checked)}
                    className="size-4 rounded border-border accent-emerald-500"
                  />
                  <span>Permitir parcelamento em até 12x no cartão de crédito</span>
                </label>
              )}

              <PaymentMethodsPicker
                label="Meios de pagamento liberados para este equipamento"
                selectedMethods={allowedMethods}
                onChange={setAllowedMethods}
                billingCycle={dataPlanCycle}
                allowInstallments={allowInstallments}
              />

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
                  Observação técnica / comercial (opcional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ex: Instalação oculta sob carenagem + relé de bloqueio"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground/60 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-rose-300">
                <AlertCircle className="size-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          {/* Summary Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 bg-background/40 px-5 py-3.5 text-xs">
            <div className="text-[11px] text-muted-foreground">
              Adesão unidade:{" "}
              <strong className="font-mono text-foreground">
                {formatCurrencyCents(equipmentCents + installCents)}
              </strong>{" "}
              • Plano M2M:{" "}
              <strong className="font-mono text-emerald-400">
                {formatCurrencyCents(dataPlanCents)}
              </strong>
            </div>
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
                className="rounded-xl bg-primary px-4 py-2 font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                {saving
                  ? "Salvando..."
                  : editingEquipment
                    ? "Salvar Equipamento"
                    : "Adicionar à Adesão"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
