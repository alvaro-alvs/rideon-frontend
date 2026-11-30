"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Bike,
  CheckCircle2,
  Clock,
  Cpu,
  FileSignature,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Users,
  Wand2,
  Wifi,
  Wrench,
} from "lucide-react";

import { AdhesionTimeline } from "@/app/admin/financial/components/adhesion-timeline";
import { ApprovePaymentModal } from "@/app/admin/financial/components/approve-payment-modal";
import { EquipmentPlanModal } from "@/app/admin/financial/components/equipment-plan-modal";
import { StageChargeModal } from "@/app/admin/financial/components/stage-charge-modal";
import { billingCommands, billingQueries } from "@/hooks/use-onboarding-cqrs";
import {
  formatBillingCycleLabel,
  formatCurrencyCents,
  PAYMENT_METHOD_LABELS,
} from "@/lib/financial-format";
import type {
  AcquiredEquipment,
  BillingPlan,
  DeviceOptionView,
  OnboardingPortfolioResponse,
  OnboardingReadModel,
  OnboardingStatus,
  StageChargeView,
  TimelineStepView,
  VehicleOptionView,
} from "@/lib/types/financial";

function OnboardingStatusBadge({ status }: { status: OnboardingStatus }) {
  switch (status) {
    case "all_ready":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
          <CheckCircle2 className="size-3" />
          Tudo Pronto!
        </span>
      );
    case "awaiting_payment":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
          <Clock className="size-3" />
          Aguardando Pgto
        </span>
      );
    case "in_progress":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/15 px-2.5 py-0.5 text-[10px] font-bold text-primary">
          Em Adesão
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary px-2.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
          Nova Adesão
        </span>
      );
  }
}

interface AdhesionWorkspaceTabProps {
  plans: BillingPlan[];
  focusRiderId?: string | null;
  refreshTrigger?: number;
  onOpenPlansTab: () => void;
  onBillingMutated?: () => Promise<void> | void;
  onPortfolioLoaded?: (total: number, allReady: number) => void;
}

export function AdhesionWorkspaceTab({
  plans,
  focusRiderId,
  refreshTrigger = 0,
  onOpenPlansTab,
  onBillingMutated,
  onPortfolioLoaded,
}: AdhesionWorkspaceTabProps) {
  const [portfolio, setPortfolio] =
    useState<OnboardingPortfolioResponse | null>(null);
  const [selectedRiderId, setSelectedRiderId] = useState<string>(
    () => focusRiderId || "",
  );
  const [prevFocusRiderId, setPrevFocusRiderId] = useState<
    string | null | undefined
  >(focusRiderId);
  if (focusRiderId && focusRiderId !== prevFocusRiderId) {
    setPrevFocusRiderId(focusRiderId);
    setSelectedRiderId(focusRiderId);
  }
  const [selectedDetail, setSelectedDetail] =
    useState<OnboardingReadModel | null>(null);
  const [customerVehicles, setCustomerVehicles] = useState<VehicleOptionView[]>(
    [],
  );
  const [availableDevices, setAvailableDevices] = useState<DeviceOptionView[]>(
    [],
  );

  const [loadingPortfolio, setLoadingPortfolio] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [toastMessage, setToastMessage] = useState("");

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | OnboardingStatus>(
    "all",
  );

  // Modals
  const [equipmentModalOpen, setEquipmentModalOpen] = useState(false);
  const [editingEquipment, setEditingEquipment] =
    useState<AcquiredEquipment | null>(null);
  const [chargeModalStep, setChargeModalStep] =
    useState<TimelineStepView | null>(null);
  const [approveModalState, setApproveModalState] = useState<{
    step: TimelineStepView;
    charge?: StageChargeView;
  } | null>(null);
  const [confirmRemoveEqId, setConfirmRemoveEqId] = useState<string | null>(
    null,
  );

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? "" : curr));
    }, 4000);
  }, []);

  const loadCustomerDetail = useCallback(async (riderId: string) => {
    if (!riderId) return;
    setLoadingDetail(true);
    try {
      const detail = await billingQueries.getCustomerDetail(riderId);
      setSelectedDetail(detail.onboarding);
      setCustomerVehicles(detail.customer_vehicles ?? []);
      setAvailableDevices(detail.available_devices ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Falha ao carregar timeline do cliente.",
      );
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    billingQueries
      .listPortfolio()
      .then(async (data) => {
        if (!active) return;
        setPortfolio(data);
        onPortfolioLoaded?.(data.total_customers, data.all_ready);
        const list = data.customers ?? [];
        if (list.length === 0) {
          setSelectedRiderId("");
          setSelectedDetail(null);
          return;
        }
        const urlRider =
          typeof window !== "undefined"
            ? new URLSearchParams(window.location.search).get("rider_id") || ""
            : "";
        const targetId = focusRiderId || selectedRiderId || urlRider;
        const match = list.find((c) => c.rider_id === targetId) ?? list[0];
        setSelectedRiderId(match.rider_id);
        setSelectedDetail(match);
        setLoadingDetail(true);
        try {
          const detail = await billingQueries.getCustomerDetail(match.rider_id);
          if (!active) return;
          setSelectedDetail(detail.onboarding);
          setCustomerVehicles(detail.customer_vehicles ?? []);
          setAvailableDevices(detail.available_devices ?? []);
        } catch {
          // keep summary detail
        } finally {
          if (active) setLoadingDetail(false);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Erro ao carregar carteira de adesões.",
        );
      })
      .finally(() => {
        if (active) setLoadingPortfolio(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshTrigger, focusRiderId]);

  const applyUpdatedOnboarding = useCallback(
    (updated: OnboardingReadModel) => {
      setSelectedDetail(updated);
      setPortfolio((prev) => {
        if (!prev) return prev;
        const customers = prev.customers.map((c) =>
          c.rider_id === updated.rider_id ? updated : c,
        );
        let notStarted = 0;
        let inProgress = 0;
        let awaitingPayment = 0;
        let allReady = 0;
        let approvedRev = 0;
        let pendingRev = 0;
        let mrr = 0;
        for (const item of customers) {
          if (item.overall_status === "all_ready") allReady++;
          else if (item.overall_status === "awaiting_payment")
            awaitingPayment++;
          else if (item.overall_status === "in_progress") inProgress++;
          else notStarted++;
          approvedRev += item.paid_total_cents;
          pendingRev += item.pending_total_cents;
          mrr += item.recurring_monthly_cents;
        }
        onPortfolioLoaded?.(customers.length, allReady);
        return {
          ...prev,
          not_started: notStarted,
          in_progress: inProgress,
          awaiting_payment: awaitingPayment,
          all_ready: allReady,
          approved_revenue_cents: approvedRev,
          pending_revenue_cents: pendingRev,
          recurring_monthly_cents: mrr,
          customers,
        };
      });
      void onBillingMutated?.();
    },
    [onBillingMutated, onPortfolioLoaded],
  );

  const filteredCustomers = useMemo(() => {
    const list = portfolio?.customers ?? [];
    const q = searchQuery.trim().toLowerCase();
    return list.filter((c) => {
      if (statusFilter !== "all" && c.overall_status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        c.customer_name.toLowerCase().includes(q) ||
        c.customer_email.toLowerCase().includes(q) ||
        c.customer_phone.toLowerCase().includes(q) ||
        c.equipments.some(
          (eq) =>
            eq.label.toLowerCase().includes(q) ||
            (eq.serial_number || "").toLowerCase().includes(q) ||
            (eq.vehicle_plate || "").toLowerCase().includes(q),
        )
      );
    });
  }, [portfolio, searchQuery, statusFilter]);

  const presetShowcase = useMemo(() => {
    const active = plans.filter((p) => p.active !== false);
    return {
      contract: active.find((p) => p.category === "contract_issuance"),
      tracker: active.find((p) => p.category === "tracker_equipment"),
      install: active.find((p) => p.category === "installation_labor"),
      m2m: active.find((p) => p.category === "m2m_data_plan"),
    };
  }, [plans]);

  const handleSelectCustomer = async (riderId: string) => {
    setSelectedRiderId(riderId);
    const cached = portfolio?.customers.find((c) => c.rider_id === riderId);
    if (cached) setSelectedDetail(cached);
    await loadCustomerDetail(riderId);
  };

  const handleGenerateAllCharges = async () => {
    if (!selectedDetail) return;
    setBusyAction("generate-package");
    setError("");
    try {
      const res = await billingCommands.generatePackageCharges({
        riderId: selectedDetail.rider_id,
      });
      applyUpdatedOnboarding(res.onboarding);
      showToast(
        res.created_count > 0
          ? `${res.created_count} cobrança(s) gerada(s) na linha do tempo!`
          : "Todas as etapas já possuem cobrança ou estão liberadas.",
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Falha ao gerar pacote de cobranças.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleWaiver = async (step: TimelineStepView, waived: boolean) => {
    if (!selectedDetail) return;
    setBusyAction(`waive:${step.key}`);
    setError("");
    try {
      const updated = await billingCommands.toggleStageWaiver({
        riderId: selectedDetail.rider_id,
        stageKey: step.key,
        waived,
        reason: waived
          ? `Etapa "${step.title}" liberada/isenta pelo gestor`
          : "",
      });
      applyUpdatedOnboarding(updated);
      showToast(
        waived
          ? `Etapa "${step.title}" liberada em verde!`
          : `Etapa "${step.title}" reaberta para cobrança.`,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao atualizar etapa.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteCharge = async (invoiceId: string) => {
    if (!selectedDetail) return;
    setBusyAction(`del:${invoiceId}`);
    setError("");
    try {
      await billingCommands.deleteInvoice(invoiceId);
      const refreshed = await billingQueries.getCustomerDetail(
        selectedDetail.rider_id,
      );
      applyUpdatedOnboarding(refreshed.onboarding);
      showToast("Cobrança removida e timeline atualizada.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao remover cobrança.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleRemoveEquipment = async (equipmentId: string) => {
    if (!selectedDetail) return;
    setBusyAction(`rm-eq:${equipmentId}`);
    setError("");
    try {
      const updated = await billingCommands.removeEquipment(
        selectedDetail.rider_id,
        equipmentId,
      );
      setConfirmRemoveEqId(null);
      applyUpdatedOnboarding(updated);
      showToast("Equipamento removido da adesão.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao remover equipamento.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          <AlertCircle className="size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {toastMessage && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs font-semibold text-emerald-200">
          <CheckCircle2 className="size-4 shrink-0 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-border/60 bg-background/40 p-3.5">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <Users className="size-4 text-primary" />
            <span>Clientes na Carteira</span>
          </div>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-foreground">
            {portfolio?.total_customers ?? 0}
          </p>
        </div>

        <div className="rounded-xl border border-border/60 bg-background/40 p-3.5">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <Clock className="size-4 text-amber-400" />
            <span>Aguardando Pagamento</span>
          </div>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-amber-400">
            {portfolio?.awaiting_payment ?? 0}
          </p>
          <p className="font-mono text-[11px] text-muted-foreground">
            {formatCurrencyCents(portfolio?.pending_revenue_cents)} em aberto
          </p>
        </div>

        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/[0.06] p-3.5">
          <div className="flex items-center gap-2 text-xs font-medium text-emerald-300">
            <CheckCircle2 className="size-4 text-emerald-400" />
            <span>Tudo Pronto!</span>
          </div>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-emerald-400">
            {portfolio?.all_ready ?? 0}
          </p>
          <p className="font-mono text-[11px] text-emerald-300/80">
            {formatCurrencyCents(portfolio?.approved_revenue_cents)} aprovados
          </p>
        </div>

        <div className="rounded-xl border border-border/60 bg-background/40 p-3.5">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <Wifi className="size-4 text-sky-400" />
            <span>Receita M2M Mensal</span>
          </div>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-sky-400">
            {formatCurrencyCents(portfolio?.recurring_monthly_cents)}
          </p>
          <p className="text-[11px] text-muted-foreground">
            Planos ativos nos equipamentos
          </p>
        </div>
      </div>

      {/* Quick Pre-defined Plans Reference Strip */}
      <div className="rounded-2xl border border-border/70 bg-background/40 p-3.5">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
            <Sparkles className="size-3.5 text-emerald-400" />
            Valores Pré-definidos Prontos para Uso na Adesão
          </span>
          <button
            type="button"
            onClick={onOpenPlansTab}
            className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
          >
            Gerenciar planos e valores →
          </button>
        </div>
        <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-4">
          {[
            {
              icon: FileSignature,
              color: "text-violet-400",
              label: "Emissão de Contrato",
              plan: presetShowcase.contract,
              fallback: "R$ 49,90 • Única",
            },
            {
              icon: Cpu,
              color: "text-cyan-400",
              label: "Rastreador em si",
              plan: presetShowcase.tracker,
              fallback: "R$ 289,00 • Única",
            },
            {
              icon: Wrench,
              color: "text-amber-400",
              label: "Mão de Obra Instalação",
              plan: presetShowcase.install,
              fallback: "R$ 120,00 • Única",
            },
            {
              icon: Wifi,
              color: "text-emerald-400",
              label: "Plano de Dados M2M",
              plan: presetShowcase.m2m,
              fallback: "R$ 39,90 • Mensal",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="flex items-center gap-2.5 rounded-xl border border-border/70 bg-card/70 px-3 py-2.5"
              >
                <Icon className={`size-4 shrink-0 ${item.color}`} />
                <div className="min-w-0">
                  <div className="truncate text-[11px] text-muted-foreground">
                    {item.plan?.name || item.label}
                  </div>
                  <div className="font-mono text-xs font-bold text-foreground">
                    {item.plan
                      ? `${formatCurrencyCents(item.plan.amount_cents)} • ${formatBillingCycleLabel(item.plan.billing_cycle, item.plan.allow_installments)}`
                      : item.fallback}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Master-Detail Workspace */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left Column: Customer List */}
        <div className="space-y-3 xl:col-span-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar cliente, placa ou IMEI..."
              className="w-full rounded-xl border border-border bg-background/70 py-2.5 pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1 rounded-xl bg-background/50 p-1">
            {(
              [
                { id: "all", label: "Todos" },
                { id: "awaiting_payment", label: "Em Aberto" },
                { id: "in_progress", label: "Em Adesão" },
                { id: "all_ready", label: "Tudo Pronto!" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                  statusFilter === f.id
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="max-h-[680px] space-y-2 overflow-y-auto pr-1">
            {loadingPortfolio ? (
              <div className="rounded-xl border border-border/60 bg-background/40 p-8 text-center text-xs text-muted-foreground">
                Carregando clientes...
              </div>
            ) : filteredCustomers.length === 0 ? (
              <div className="rounded-xl border border-border/60 bg-background/40 p-8 text-center text-xs text-muted-foreground">
                Nenhum cliente encontrado neste filtro.
              </div>
            ) : (
              filteredCustomers.map((cust) => {
                const isSelected = cust.rider_id === selectedRiderId;
                return (
                  <button
                    key={cust.rider_id}
                    type="button"
                    onClick={() => void handleSelectCustomer(cust.rider_id)}
                    className={`w-full rounded-xl border p-3.5 text-left transition cursor-pointer ${
                      isSelected
                        ? cust.is_all_ready
                          ? "border-emerald-500/60 bg-emerald-500/10 shadow-sm"
                          : "border-primary bg-primary/10 shadow-sm"
                        : "border-border/70 bg-background/40 hover:border-border hover:bg-secondary/40"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-foreground">
                          {cust.customer_name}
                        </div>
                        <div className="truncate text-[11px] text-muted-foreground">
                          {cust.customer_email ||
                            cust.customer_phone ||
                            "Sem contato"}
                        </div>
                      </div>
                      <OnboardingStatusBadge status={cust.overall_status} />
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {(cust.timeline ?? []).map((st) => (
                          <span
                            key={st.key}
                            title={`${st.step_number}. ${st.title}`}
                            className={`h-2 rounded-full transition-all ${
                              st.key === "all_ready" ? "w-5" : "w-3.5"
                            } ${
                              st.is_green
                                ? "bg-emerald-500"
                                : st.status === "awaiting_payment" ||
                                    st.status === "overdue"
                                  ? "bg-amber-400"
                                  : st.status === "current"
                                    ? "bg-primary/80"
                                    : "bg-border"
                            }`}
                          />
                        ))}
                      </div>
                      <span className="font-mono text-[10px] font-semibold text-muted-foreground">
                        {cust.equipment_count}{" "}
                        {cust.equipment_count === 1 ? "equip." : "equips."} •{" "}
                        {cust.progress_percent}%
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Selected Customer Equipments + Adhesion Timeline */}
        <div className="space-y-6 xl:col-span-8">
          {!selectedDetail ? (
            <div className="flex min-h-[380px] flex-col items-center justify-center rounded-2xl border border-border/70 bg-background/30 p-8 text-center">
              <Receipt className="size-10 text-muted-foreground/50" />
              <h3 className="mt-3 font-display text-base font-bold text-foreground">
                Selecione um cliente para gerenciar a adesão e cobranças
              </h3>
              <p className="mt-1 max-w-md text-xs text-muted-foreground">
                Cadastre os equipamentos adquiridos pelo cliente, defina o plano
                de dados M2M de cada um e aprove cada etapa na timeline até o
                Tudo Pronto!
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/80 bg-background/50 p-4 sm:p-5">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-bold text-foreground sm:text-xl">
                      {selectedDetail.customer_name}
                    </h2>
                    <OnboardingStatusBadge
                      status={selectedDetail.overall_status}
                    />
                    {loadingDetail && (
                      <RefreshCw className="size-3.5 animate-spin text-muted-foreground" />
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {selectedDetail.customer_email || "Sem e-mail"}
                    {selectedDetail.customer_phone
                      ? ` • ${selectedDetail.customer_phone}`
                      : ""}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingEquipment(null);
                      setEquipmentModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-secondary px-3.5 py-2 text-xs font-semibold text-foreground transition hover:bg-secondary/80 cursor-pointer"
                  >
                    <Cpu className="size-3.5 text-cyan-400" />
                    + Equipamento & Plano
                  </button>

                  {!selectedDetail.is_all_ready && (
                    <button
                      type="button"
                      disabled={busyAction === "generate-package"}
                      onClick={handleGenerateAllCharges}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground shadow-sm transition hover:opacity-90 disabled:opacity-50 cursor-pointer"
                    >
                      <Wand2 className="size-3.5" />
                      {busyAction === "generate-package"
                        ? "Gerando..."
                        : "Gerar Cobranças da Adesão"}
                    </button>
                  )}
                </div>
              </div>

              {/* Acquired Equipments & Per-Equipment Plans Panel */}
              <div className="space-y-3 rounded-2xl border border-border/80 bg-background/40 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="flex items-center gap-2 font-display text-sm font-bold uppercase tracking-wider text-foreground">
                      <Cpu className="size-4 text-cyan-400" />
                      Equipamentos Adquiridos & Planos Definidos
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Vincule cada rastreador adquirido na adesão e o plano M2M
                      recorrente exclusivo de cada unidade.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingEquipment(null);
                      setEquipmentModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-300 transition hover:bg-cyan-500/20 cursor-pointer"
                  >
                    <Plus className="size-3.5" />
                    Adicionar Equipamento
                  </button>
                </div>

                {selectedDetail.equipments.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border bg-card/40 p-5 text-center text-xs text-muted-foreground">
                    Nenhum equipamento vinculado ainda nesta adesão. Clique em{" "}
                    <strong className="text-foreground">
                      Adicionar Equipamento
                    </strong>{" "}
                    para configurar o rastreador, mão de obra e plano M2M do
                    veículo (ou gere cobranças diretas nos passos abaixo).
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {selectedDetail.equipments.map((eq) => {
                      const isConfirming = confirmRemoveEqId === eq.id;
                      return (
                        <div
                          key={eq.id}
                          className="flex flex-col justify-between gap-3 rounded-xl border border-border/80 bg-card p-3.5"
                        >
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                                  <Bike className="size-3.5 shrink-0 text-primary" />
                                  <span className="truncate">{eq.label}</span>
                                </div>
                                <div className="mt-0.5 text-[11px] text-muted-foreground">
                                  {eq.tracker_model}
                                  {eq.serial_number
                                    ? ` • IMEI ${eq.serial_number}`
                                    : ""}
                                </div>
                              </div>

                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  title="Editar equipamento e plano"
                                  onClick={() => {
                                    setEditingEquipment(eq);
                                    setEquipmentModalOpen(true);
                                  }}
                                  className="rounded-lg border border-border bg-secondary/70 p-1.5 text-muted-foreground hover:text-foreground cursor-pointer"
                                >
                                  <Pencil className="size-3" />
                                </button>
                                {isConfirming ? (
                                  <button
                                    type="button"
                                    disabled={busyAction === `rm-eq:${eq.id}`}
                                    onClick={() =>
                                      void handleRemoveEquipment(eq.id)
                                    }
                                    className="rounded-lg border border-rose-500/40 bg-rose-500/20 px-2 py-1 text-[10px] font-bold text-rose-300 cursor-pointer"
                                  >
                                    Excluir?
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    title="Remover equipamento"
                                    onClick={() => setConfirmRemoveEqId(eq.id)}
                                    className="rounded-lg border border-border bg-secondary/70 p-1.5 text-muted-foreground hover:border-rose-500/40 hover:text-rose-400 cursor-pointer"
                                  >
                                    <Trash2 className="size-3" />
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2 rounded-lg bg-background/60 p-2 text-[11px]">
                              <div>
                                <span className="text-muted-foreground">
                                  Rastreador:
                                </span>{" "}
                                <strong className="font-mono text-foreground">
                                  {formatCurrencyCents(
                                    eq.equipment_amount_cents,
                                  )}
                                </strong>
                              </div>
                              <div>
                                <span className="text-muted-foreground">
                                  Instalação:
                                </span>{" "}
                                <strong className="font-mono text-foreground">
                                  {formatCurrencyCents(
                                    eq.installation_amount_cents,
                                  )}
                                </strong>
                              </div>
                              {(eq.peripherals_amount_cents ?? 0) > 0 ||
                              eq.peripherals_description ? (
                                <div className="col-span-2 flex items-center justify-between gap-2 border-t border-border/50 pt-1.5">
                                  <span className="truncate text-muted-foreground">
                                    Periféricos
                                    {eq.peripherals_description
                                      ? ` (${eq.peripherals_description})`
                                      : ""}
                                    :
                                  </span>
                                  <strong className="shrink-0 font-mono text-foreground">
                                    {formatCurrencyCents(
                                      eq.peripherals_amount_cents ?? 0,
                                    )}
                                  </strong>
                                </div>
                              ) : null}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/[0.06] px-2.5 py-2 text-[11px]">
                              <div className="flex items-center gap-1.5 font-semibold text-emerald-300">
                                <Wifi className="size-3.5" />
                                <span className="truncate">
                                  {eq.data_plan_name}
                                </span>
                              </div>
                              <span className="font-mono font-bold text-emerald-400">
                                {formatCurrencyCents(eq.data_plan_amount_cents)}{" "}
                                •{" "}
                                {formatBillingCycleLabel(
                                  eq.data_plan_cycle,
                                  eq.allow_installments,
                                )}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-1">
                            {(eq.allowed_payment_methods ?? []).map((m) => (
                              <span
                                key={m}
                                className="rounded border border-border bg-background/60 px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground"
                              >
                                {PAYMENT_METHOD_LABELS[m]}
                              </span>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Step-by-Step Adhesion Timeline */}
              <AdhesionTimeline
                onboarding={selectedDetail}
                busyAction={busyAction}
                onCreateCharge={(step) => setChargeModalStep(step)}
                onApproveStage={(step, charge) =>
                  setApproveModalState({ step, charge })
                }
                onToggleWaiver={handleToggleWaiver}
                onDeleteCharge={handleDeleteCharge}
              />
            </>
          )}
        </div>
      </div>

      {/* Equipment + Assigned M2M Plan Modal */}
      {selectedDetail && (
        <EquipmentPlanModal
          open={equipmentModalOpen}
          riderId={selectedDetail.rider_id}
          customerName={selectedDetail.customer_name}
          editingEquipment={editingEquipment}
          plans={plans}
          vehicles={customerVehicles}
          devices={availableDevices}
          onClose={() => {
            setEquipmentModalOpen(false);
            setEditingEquipment(null);
          }}
          onSaved={(updated) => {
            applyUpdatedOnboarding(updated);
            showToast("Equipamento e plano M2M salvos com sucesso!");
          }}
        />
      )}

      {/* Stage Charge Creation Modal */}
      {selectedDetail && (
        <StageChargeModal
          step={chargeModalStep}
          riderId={selectedDetail.rider_id}
          customerName={selectedDetail.customer_name}
          plans={plans}
          equipments={selectedDetail.equipments}
          onClose={() => setChargeModalStep(null)}
          onSaved={(updated) => {
            applyUpdatedOnboarding(updated);
            showToast("Cobrança da etapa registrada na timeline!");
          }}
        />
      )}

      {/* Stage Payment Approval Modal */}
      {selectedDetail && (
        <ApprovePaymentModal
          step={approveModalState?.step ?? null}
          targetCharge={approveModalState?.charge ?? null}
          riderId={selectedDetail.rider_id}
          customerName={selectedDetail.customer_name}
          onClose={() => setApproveModalState(null)}
          onApproved={(updated) => {
            applyUpdatedOnboarding(updated);
            showToast(
              updated.is_all_ready
                ? "Tudo Pronto! Todas as etapas da adesão estão aprovadas e verdes!"
                : "Pagamento aprovado! Etapa liberada em verde na timeline.",
            );
          }}
        />
      )}
    </div>
  );
}
