"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowUpRight,
  Bike,
  CheckCircle2,
  ChevronDown,
  Clock,
  Cpu,
  Pencil,
  Receipt,
  RefreshCw,
  Search,
  Trash2,
  User,
  Wand2,
  Wifi,
} from "lucide-react";

import { AdhesionTimeline } from "@/app/admin/financial/components/adhesion-timeline";
import { ApprovePaymentModal } from "@/app/admin/financial/components/approve-payment-modal";
import { ContractAcceptanceCard } from "@/app/admin/financial/components/contract-acceptance-card";
import { EquipmentPlanModal } from "@/app/admin/financial/components/equipment-plan-modal";
import { AdhesionInsights } from "@/app/admin/financial/components/financial-insights";
import { GenerateAdhesionChargeModal } from "@/app/admin/financial/components/generate-adhesion-charge-modal";
import { IssueContractModal } from "@/app/admin/financial/components/issue-contract-modal";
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
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
          <CheckCircle2 className="size-3" />
          Tudo Pronto
        </span>
      );
    case "awaiting_payment":
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
          <Clock className="size-3" />
          Aguardando Pgto
        </span>
      );
    case "in_progress":
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-sky-300">
          Em Adesão
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
          Nova Adesão
        </span>
      );
  }
}

interface AdhesionWorkspaceTabProps {
  plans: BillingPlan[];
  userRole?: string;
  focusRiderId?: string | null;
  refreshTrigger?: number;
  headerSlot?: React.ReactNode;
  onOpenPlansTab?: () => void;
  onBillingMutated?: () => Promise<void> | void;
  onPortfolioLoaded?: (total: number, allReady: number) => void;
}

export function AdhesionWorkspaceTab({
  plans,
  userRole,
  focusRiderId,
  refreshTrigger = 0,
  headerSlot,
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

  // Progressive disclosure for equipment technical details
  const [expandedEqIds, setExpandedEqIds] = useState<Record<string, boolean>>(
    {},
  );

  // Modals
  const [equipmentModalOpen, setEquipmentModalOpen] = useState(false);
  const [generateModalOpen, setGenerateModalOpen] = useState(false);
  const [issueContractModalOpen, setIssueContractModalOpen] = useState(false);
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

  const handleSelectCustomer = async (riderId: string) => {
    setSelectedRiderId(riderId);
    setConfirmRemoveEqId(null);
    const cached = portfolio?.customers.find((c) => c.rider_id === riderId);
    if (cached) setSelectedDetail(cached);
    await loadCustomerDetail(riderId);
  };

  const handleOpenUnifiedApprove = (charge: StageChargeView) => {
    const unifiedStep: TimelineStepView = {
      step_number: 0,
      key: "adhesion_unified",
      title: "Cobrança Unificada da Adesão",
      subtitle: "Fatura consolidada",
      description: "",
      plan_category: "general",
      default_cycle: charge.billing_cycle,
      status: charge.status === "overdue" ? "overdue" : "awaiting_payment",
      is_green: false,
      unlocked: true,
      suggested_amount_cents: charge.amount_cents,
      billed_amount_cents: charge.amount_cents,
      paid_amount_cents: 0,
      open_charges_count: 1,
      allowed_payment_methods: charge.allowed_payment_methods ?? [
        "pix",
        "card",
        "manual",
      ],
      charges: [charge],
    };
    setApproveModalState({ step: unifiedStep, charge });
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
          ? `Etapa "${step.title}" liberada!`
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
      showToast("Cobrança removida.");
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

  const toggleEqExpanded = (id: string) => {
    setExpandedEqIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-6">
      {/* Top Section: Header + Unified Financial Dashboard */}
      <section className="w-full space-y-6 rounded-3xl bg-card/85 p-5 sm:p-7">
        {headerSlot}

        {error && (
          <div className="flex items-center gap-2 rounded-2xl bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
            <AlertCircle className="size-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {toastMessage && (
          <div className="flex items-center gap-2 rounded-2xl bg-emerald-500/15 px-4 py-3 text-xs font-semibold text-emerald-200">
            <CheckCircle2 className="size-4 shrink-0 text-emerald-400" />
            <span>{toastMessage}</span>
          </div>
        )}

        <AdhesionInsights
          portfolio={portfolio}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
        />
      </section>

      {/* Bottom Section: Separated Contracts & Billing Management */}
      <section className="w-full space-y-5 rounded-3xl bg-card/85 p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] pb-4">
          <div>
            <h2 className="font-display text-base font-bold tracking-tight text-foreground sm:text-lg">
              Gestão de Contratos & Cobranças
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Selecione um cliente para acompanhar contratos, equipamentos, cobranças e liberações.
            </p>
          </div>
          <span className="rounded-full bg-white/[0.04] px-3 py-1 text-[11px] font-medium tabular-nums text-muted-foreground">
            {filteredCustomers.length}{" "}
            {filteredCustomers.length === 1 ? "cliente" : "clientes"}
          </span>
        </div>

        {/* Clean Master-Detail Workspace */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left Column: Focused Customer List */}
        <div className="space-y-3 xl:col-span-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar cliente, placa ou IMEI..."
              className="w-full rounded-xl bg-white/[0.035] py-2.5 pl-10 pr-3 text-xs text-foreground placeholder:text-muted-foreground/70 transition focus:bg-white/[0.06] focus:outline-none focus:ring-1 focus:ring-primary/40"
            />
          </div>

          <div className="flex flex-wrap gap-1 rounded-xl bg-white/[0.025] p-1">
            {(
              [
                { id: "all", label: "Todos" },
                { id: "awaiting_payment", label: "Em Aberto" },
                { id: "in_progress", label: "Em Adesão" },
                { id: "all_ready", label: "Prontos" },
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

          <div className="calendar-scrollbar max-h-[640px] space-y-1 overflow-y-auto pr-1">
            {loadingPortfolio ? (
              <div className="rounded-2xl bg-white/[0.02] p-8 text-center text-xs text-muted-foreground">
                Carregando clientes...
              </div>
            ) : filteredCustomers.length === 0 ? (
              <div className="rounded-2xl bg-white/[0.02] p-8 text-center text-xs text-muted-foreground">
                Nenhum cliente neste filtro.
              </div>
            ) : (
              filteredCustomers.map((cust) => {
                const isSelected = cust.rider_id === selectedRiderId;
                const hasPending = cust.pending_total_cents > 0;

                return (
                  <button
                    key={cust.rider_id}
                    type="button"
                    onClick={() => void handleSelectCustomer(cust.rider_id)}
                    className={`w-full rounded-xl px-3.5 py-3 text-left transition-all cursor-pointer ${
                      isSelected
                        ? "bg-white/[0.075] shadow-sm"
                        : "hover:bg-white/[0.035]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`truncate text-xs font-semibold ${
                          isSelected ? "text-foreground" : "text-foreground/90"
                        }`}
                      >
                        {cust.customer_name}
                      </span>

                      {hasPending ? (
                        <span className="shrink-0 font-mono text-[11px] font-semibold text-amber-400">
                          {formatCurrencyCents(cust.pending_total_cents)}
                        </span>
                      ) : cust.is_all_ready ? (
                        <span className="shrink-0 text-[11px] font-medium text-emerald-400">
                          Pronto
                        </span>
                      ) : (
                        <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                          {cust.progress_percent}%
                        </span>
                      )}
                    </div>

                    <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/[0.06]">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          cust.is_all_ready
                            ? "bg-emerald-400"
                            : cust.overall_status === "awaiting_payment"
                              ? "bg-amber-400"
                              : "bg-sky-400"
                        }`}
                        style={{
                          width: `${Math.max(cust.progress_percent, cust.overall_status === "not_started" ? 0 : 8)}%`,
                        }}
                      />
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Unified Borderless Customer Surface */}
        <div className="xl:col-span-8">
          {!selectedDetail ? (
            <div className="flex min-h-[360px] flex-col items-center justify-center rounded-2xl bg-white/[0.02] p-8 text-center">
              <Receipt className="size-9 text-muted-foreground/40" />
              <h3 className="mt-3 font-display text-base font-bold text-foreground">
                Selecione um cliente
              </h3>
              <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                Escolha um cliente ao lado para acompanhar cobranças, aprovações
                e planos M2M.
              </p>
            </div>
          ) : (
            <div className="space-y-6 rounded-2xl bg-white/[0.02] p-5 sm:p-6">
              {/* Customer Header + Primary Actions */}
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="font-display text-xl font-bold text-foreground">
                      {selectedDetail.customer_name}
                    </h2>
                    <OnboardingStatusBadge
                      status={selectedDetail.overall_status}
                    />
                    {loadingDetail && (
                      <RefreshCw className="size-3.5 animate-spin text-muted-foreground" />
                    )}
                  </div>

                  {/* Relevant Financial Snapshot */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                    <span className="text-muted-foreground">
                      Pago:{" "}
                      <strong className="font-mono text-emerald-400">
                        {formatCurrencyCents(selectedDetail.paid_total_cents)}
                      </strong>
                    </span>
                    {selectedDetail.pending_total_cents > 0 && (
                      <span className="text-muted-foreground">
                        Em aberto:{" "}
                        <strong className="font-mono text-amber-400">
                          {formatCurrencyCents(
                            selectedDetail.pending_total_cents,
                          )}
                        </strong>
                      </span>
                    )}
                    {selectedDetail.recurring_monthly_cents > 0 && (
                      <span className="text-muted-foreground">
                        M2M:{" "}
                        <strong className="font-mono text-sky-400">
                          {formatCurrencyCents(
                            selectedDetail.recurring_monthly_cents,
                          )}
                          /mês
                        </strong>
                      </span>
                    )}
                    {(selectedDetail.customer_phone ||
                      selectedDetail.customer_email) && (
                      <span className="text-[11px] text-muted-foreground/70">
                        {selectedDetail.customer_phone ||
                          selectedDetail.customer_email}
                      </span>
                    )}
                    <Link
                      href={`/admin/customers?search=${encodeURIComponent(selectedDetail.customer_email || selectedDetail.customer_name)}`}
                      title="Ver cadastro do cliente"
                      className="group/qlink inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground/80 transition-colors hover:bg-white/[0.06] hover:text-foreground"
                    >
                      <User className="size-2.5 text-muted-foreground/70 group-hover/qlink:text-primary transition-colors" />
                      <span>Cliente</span>
                      <ArrowUpRight className="size-2.5 opacity-50 transition-transform group-hover/qlink:translate-x-0.5 group-hover/qlink:-translate-y-0.5 group-hover/qlink:opacity-100" />
                    </Link>
                    <Link
                      href={`/admin/vehicles?customer_id=${encodeURIComponent(selectedDetail.rider_id)}`}
                      title={`Ver veículos de ${selectedDetail.customer_name}`}
                      className="group/qlink inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground/80 transition-colors hover:bg-white/[0.06] hover:text-foreground"
                    >
                      <Bike className="size-2.5 text-muted-foreground/70 group-hover/qlink:text-primary transition-colors" />
                      <span>Veículos</span>
                      <ArrowUpRight className="size-2.5 opacity-50 transition-transform group-hover/qlink:translate-x-0.5 group-hover/qlink:-translate-y-0.5 group-hover/qlink:opacity-100" />
                    </Link>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingEquipment(null);
                      setEquipmentModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.06] px-3.5 py-2 text-xs font-semibold text-foreground transition hover:bg-white/[0.1] cursor-pointer"
                  >
                    <Cpu className="size-3.5 text-cyan-400" />
                    + Equipamento
                  </button>

                  {!selectedDetail.is_all_ready && (
                    <button
                      type="button"
                      onClick={() => setGenerateModalOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground shadow-sm transition hover:opacity-90 cursor-pointer"
                    >
                      <Wand2 className="size-3.5" />
                      Gerar Cobrança
                    </button>
                  )}
                </div>
              </div>

              {/* Compact Equipments Strip (Secondary Details Hidden Until Clicked) */}
              {selectedDetail.equipments.length === 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/[0.025] px-4 py-2.5 text-xs text-muted-foreground">
                  <span>Nenhum equipamento vinculado a esta adesão.</span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingEquipment(null);
                      setEquipmentModalOpen(true);
                    }}
                    className="font-semibold text-cyan-400 hover:underline cursor-pointer"
                  >
                    Vincular equipamento →
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-medium text-muted-foreground">
                    <span>
                      Equipamentos vinculados ({selectedDetail.equipments.length}
                      )
                    </span>
                    <span className="text-[10px] text-muted-foreground/70">
                      Clique para ver detalhes técnicos
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {selectedDetail.equipments.map((eq) => {
                      const isExpanded = Boolean(expandedEqIds[eq.id]);
                      const isConfirming = confirmRemoveEqId === eq.id;

                      return (
                        <div
                          key={eq.id}
                          className="rounded-xl bg-white/[0.03] px-3.5 py-2.5 transition hover:bg-white/[0.045]"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => toggleEqExpanded(eq.id)}
                              className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
                            >
                              <Bike className="size-3.5 shrink-0 text-primary" />
                              <span className="truncate text-xs font-semibold text-foreground">
                                {eq.label}
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-400">
                                <Wifi className="size-3" />
                                {formatCurrencyCents(eq.data_plan_amount_cents)}
                                /
                                {eq.data_plan_cycle === "yearly" ? "ano" : "mês"}
                              </span>
                              <ChevronDown
                                className={`size-3.5 shrink-0 text-muted-foreground transition-transform ${
                                  isExpanded ? "rotate-180" : ""
                                }`}
                              />
                            </button>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                title="Editar equipamento, valores e meios de pagamento"
                                onClick={() => {
                                  setEditingEquipment(eq);
                                  setEquipmentModalOpen(true);
                                }}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-sm transition hover:bg-emerald-500 cursor-pointer"
                              >
                                <Pencil className="size-3" />
                                Editar
                              </button>
                              {isConfirming ? (
                                <button
                                  type="button"
                                  disabled={busyAction === `rm-eq:${eq.id}`}
                                  onClick={() =>
                                    void handleRemoveEquipment(eq.id)
                                  }
                                  className="rounded-lg bg-rose-500/20 px-2 py-1 text-[10px] font-bold text-rose-300 cursor-pointer"
                                >
                                  Excluir?
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  title="Remover equipamento"
                                  onClick={() => setConfirmRemoveEqId(eq.id)}
                                  className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-rose-500/15 hover:text-rose-400 cursor-pointer"
                                >
                                  <Trash2 className="size-3" />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Hidden less-relevant technical details — shown on demand */}
                          {isExpanded && (
                            <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-lg bg-background/40 px-3 py-2 text-[11px] text-muted-foreground">
                              <span>
                                Modelo:{" "}
                                <strong className="text-foreground">
                                  {eq.tracker_model}
                                </strong>
                                {eq.serial_number
                                  ? ` • IMEI ${eq.serial_number}`
                                  : ""}
                              </span>
                              <span>
                                Aquisição:{" "}
                                <strong className="font-mono text-foreground">
                                  {formatCurrencyCents(
                                    eq.equipment_amount_cents,
                                  )}
                                </strong>
                              </span>
                              <span>
                                Instalação:{" "}
                                <strong className="font-mono text-foreground">
                                  {formatCurrencyCents(
                                    eq.installation_amount_cents,
                                  )}
                                </strong>
                              </span>
                              {(eq.peripherals_amount_cents ?? 0) > 0 && (
                                <span>
                                  Periféricos:{" "}
                                  <strong className="font-mono text-foreground">
                                    {formatCurrencyCents(
                                      eq.peripherals_amount_cents ?? 0,
                                    )}
                                  </strong>
                                </span>
                              )}
                              <span>
                                Plano: {eq.data_plan_name} (
                                {formatBillingCycleLabel(
                                  eq.data_plan_cycle,
                                  eq.allow_installments,
                                )}
                                )
                              </span>
                              {(eq.allowed_payment_methods?.length ?? 0) > 0 && (
                                <span>
                                  Meios:{" "}
                                  {eq.allowed_payment_methods
                                    .map((m) => PAYMENT_METHOD_LABELS[m])
                                    .join(", ")}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Optional Non-Blocking Contract Acceptance Tracking (Zero Cost to Customer) */}
              <ContractAcceptanceCard
                summary={selectedDetail.contract_summary}
                onOpenIssueModal={() => setIssueContractModalOpen(true)}
                onMutated={async () => {
                  const refreshed = await billingQueries.getCustomerDetail(
                    selectedDetail.rider_id,
                  );
                  applyUpdatedOnboarding(refreshed.onboarding);
                }}
                onToast={showToast}
              />

              {/* Streamlined Adhesion Timeline */}
              <AdhesionTimeline
                onboarding={selectedDetail}
                busyAction={busyAction}
                onCreateCharge={(step) => setChargeModalStep(step)}
                onApproveStage={(step, charge) =>
                  setApproveModalState({ step, charge })
                }
                onApproveUnifiedCharge={handleOpenUnifiedApprove}
                onToggleWaiver={handleToggleWaiver}
                onDeleteCharge={handleDeleteCharge}
              />
            </div>
          )}
        </div>
      </div>
      </section>

      {/* Equipment + Assigned M2M Plan Modal */}
      {selectedDetail && (
        <IssueContractModal
          open={issueContractModalOpen}
          riderId={selectedDetail.rider_id}
          customerName={selectedDetail.customer_name}
          initialTaxId={selectedDetail.customer_tax_id}
          canManageCertificate={
            userRole === "admin" ||
            userRole === "platform_admin" ||
            userRole === "tenant_owner" ||
            userRole === "tenant_admin"
          }
          onClose={() => setIssueContractModalOpen(false)}
          onIssued={async () => {
            const refreshed = await billingQueries.getCustomerDetail(
              selectedDetail.rider_id,
            );
            applyUpdatedOnboarding(refreshed.onboarding);
            showToast(
              "Contrato emitido! Copie o link para o cliente revisar e aceitar.",
            );
          }}
        />
      )}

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
          equipments={selectedDetail.equipments}
          onEditEquipment={(eq) => {
            setChargeModalStep(null);
            setEditingEquipment(eq);
            setEquipmentModalOpen(true);
          }}
          onAddEquipment={() => {
            setChargeModalStep(null);
            setEditingEquipment(null);
            setEquipmentModalOpen(true);
          }}
          onClose={() => setChargeModalStep(null)}
          onSaved={(updated) => {
            applyUpdatedOnboarding(updated);
            showToast("Cobrança da etapa registrada na timeline!");
          }}
        />
      )}

      {/* Unified / Selectable Adhesion Charge Generation Modal */}
      {selectedDetail && (
        <GenerateAdhesionChargeModal
          open={generateModalOpen}
          onboarding={selectedDetail}
          onClose={() => setGenerateModalOpen(false)}
          onGenerated={({ created_count, onboarding, mode }) => {
            applyUpdatedOnboarding(onboarding);
            if (created_count === 0) {
              showToast(
                "Nenhuma nova cobrança gerada — etapas já cobradas ou liberadas.",
              );
            } else if (mode === "unified") {
              showToast("Cobrança única unificada gerada com sucesso!");
            } else {
              showToast(
                `${created_count} cobrança(s) gerada(s) na linha do tempo!`,
              );
            }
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
                ? "Tudo Pronto! Todas as etapas da adesão estão aprovadas!"
                : "Pagamento aprovado! Próxima etapa liberada.",
            );
          }}
        />
      )}
    </div>
  );
}
