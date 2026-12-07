"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowUpRight,
  Bike,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  Layers,
  PartyPopper,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";

import { DashboardShell } from "@/app/components/dashboard-shell";
import { AdhesionWorkspaceTab } from "@/app/admin/financial/components/adhesion-workspace-tab";
import { ChargeModal } from "@/app/admin/financial/components/charge-modal";
import { ComplianceInsights } from "@/app/admin/financial/components/financial-insights";
import { PlansTab } from "@/app/admin/financial/components/plans-tab";
import { useCurrentUser } from "@/hooks/use-current-user";
import { billingCommands } from "@/hooks/use-onboarding-cqrs";
import { isMasterAdmin, isPlatformOrTenantAdmin } from "@/lib/auth";
import {
  formatBillingCycleLabel,
  formatCurrencyCents,
} from "@/lib/financial-format";
import type {
  BillingPlan,
  ComplianceStatus,
  CustomerBillingSummary,
  InvoiceItem,
  ManagerCustomersBillingResponse,
} from "@/lib/types/financial";
import type { TenantItem } from "@/lib/types/tenant";

function formatDate(iso?: string) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("pt-BR");
}

function ComplianceBadge({ status }: { status: ComplianceStatus }) {
  if (status === "compliant") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-400">
        <CheckCircle2 className="size-3" />
        Adimplente
      </span>
    );
  }
  if (status === "overdue") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-rose-400">
        <AlertCircle className="size-3" />
        Inadimplente
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-400">
      <Clock className="size-3" />
      Pendente
    </span>
  );
}

export default function AdminFinancialPage() {
  const router = useRouter();
  const currentUser = useCurrentUser();

  const [activeTab, setActiveTab] = useState<
    "adhesion" | "customers" | "plans"
  >(() => {
    if (typeof window === "undefined") return "adhesion";
    const sp = new URLSearchParams(window.location.search);
    const qTab = sp.get("tab");
    if (qTab === "customers" || qTab === "plans" || qTab === "adhesion") {
      return qTab;
    }
    if (sp.get("rider_id")) return "adhesion";
    return "adhesion";
  });
  const [focusRiderId, setFocusRiderId] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return new URLSearchParams(window.location.search).get("rider_id");
  });
  const [adhesionRefreshTick, setAdhesionRefreshTick] = useState(0);
  const [adhesionReadyCount, setAdhesionReadyCount] = useState<number | null>(
    null,
  );

  const [data, setData] = useState<ManagerCustomersBillingResponse | null>(null);
  const [plans, setPlans] = useState<BillingPlan[]>([]);
  const [tenants, setTenants] = useState<TenantItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [plansLoading, setPlansLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState(() => {
    if (typeof window === "undefined") return "";
    return new URLSearchParams(window.location.search).get("search") || "";
  });
  const [statusFilter, setStatusFilter] = useState<"all" | ComplianceStatus>(
    "all",
  );
  const autoOpenedChargesRef = useRef(false);

  // Create / Edit charge modal
  const [selectedCustomer, setSelectedCustomer] =
    useState<CustomerBillingSummary | null>(null);
  const [editingInvoice, setEditingInvoice] = useState<InvoiceItem | null>(null);

  // Customer charges list modal (Edit / Delete)
  const [chargesCustomer, setChargesCustomer] =
    useState<CustomerBillingSummary | null>(null);
  const [customerInvoices, setCustomerInvoices] = useState<InvoiceItem[]>([]);
  const [loadingInvoices, setLoadingInvoices] = useState(false);
  const [deletingInvoiceId, setDeletingInvoiceId] = useState<string | null>(
    null,
  );

  const userRole =
    currentUser.status === "authenticated" ? currentUser.user.role : undefined;
  const currentUserId =
    currentUser.status === "authenticated" ? currentUser.user.id : null;
  const isMaster = isMasterAdmin(userRole);

  useEffect(() => {
    if (
      currentUser.status === "authenticated" &&
      !isPlatformOrTenantAdmin(userRole)
    ) {
      router.replace("/dashboard/financial");
    }
  }, [currentUser.status, userRole, router]);

  const loadPlans = useCallback(async () => {
    setPlansLoading(true);
    try {
      const res = await fetch("/api/admin/financial/plans", {
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (res.ok) {
        const loaded = Array.isArray(body?.plans) ? body.plans : [];
        if (loaded.length === 0) {
          try {
            await billingCommands.seedPresets(false);
            const retryRes = await fetch("/api/admin/financial/plans", {
              cache: "no-store",
            });
            const retryBody = await retryRes.json().catch(() => null);
            if (retryRes.ok && Array.isArray(retryBody?.plans)) {
              setPlans(retryBody.plans);
              return;
            }
          } catch {
            // ignore if user lacks plan-seed permission
          }
        }
        setPlans(loaded);
      }
    } catch {
      // Keep existing plans on transient failure
    } finally {
      setPlansLoading(false);
    }
  }, []);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/financial/customers", {
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(
          body?.error?.message || body?.message || "Erro ao carregar financeiro.",
        );
        return;
      }
      setData(body);
    } catch {
      setError("Erro de conexão ao carregar dados financeiros.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const openChargesModal = useCallback(async (c: CustomerBillingSummary) => {
    setChargesCustomer(c);
    setLoadingInvoices(true);
    try {
      const res = await fetch(
        `/api/admin/financial/customers/${c.rider_id}/invoices`,
        { cache: "no-store" },
      );
      const body = await res.json().catch(() => null);
      setCustomerInvoices(Array.isArray(body?.invoices) ? body.invoices : []);
    } catch {
      setCustomerInvoices([]);
    } finally {
      setLoadingInvoices(false);
    }
  }, []);

  useEffect(() => {
    if (
      currentUser.status !== "authenticated" ||
      !isPlatformOrTenantAdmin(userRole)
    ) {
      return;
    }

    let active = true;

    fetch("/api/admin/financial/customers", { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!active) return;
        if (!res.ok) {
          setError(
            body?.error?.message || body?.message || "Erro ao carregar financeiro.",
          );
          return;
        }
        setData(body);

        if (!autoOpenedChargesRef.current && typeof window !== "undefined") {
          const sp = new URLSearchParams(window.location.search);
          const targetRiderId = sp.get("rider_id");
          if (sp.get("open") === "charges" && targetRiderId) {
            const list: CustomerBillingSummary[] = Array.isArray(body?.customers)
              ? body.customers
              : [];
            const match = list.find((c) => c.rider_id === targetRiderId);
            if (match) {
              autoOpenedChargesRef.current = true;
              void openChargesModal(match);
            }
          }
        }
      })
      .catch(() => {
        if (active) setError("Erro de conexão ao carregar dados financeiros.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    fetch("/api/admin/financial/plans", { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!active || !res.ok) return;
        const loaded = Array.isArray(body?.plans) ? body.plans : [];
        if (loaded.length === 0) {
          try {
            await billingCommands.seedPresets(false);
            const retryRes = await fetch("/api/admin/financial/plans", {
              cache: "no-store",
            });
            const retryBody = await retryRes.json().catch(() => null);
            if (active && retryRes.ok && Array.isArray(retryBody?.plans)) {
              setPlans(retryBody.plans);
              return;
            }
          } catch {
            // ignore
          }
        }
        if (active) setPlans(loaded);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setPlansLoading(false);
      });

    if (isMasterAdmin(userRole)) {
      fetch("/api/admin/tenants", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : []))
        .then((list) => {
          if (!active) return;
          if (Array.isArray(list)) setTenants(list);
          else if (Array.isArray(list?.data)) setTenants(list.data);
        })
        .catch(() => {});
    }

    return () => {
      active = false;
    };
  }, [currentUser.status, userRole, openChargesModal]);

  const filteredCustomers = useMemo(() => {
    const list = data?.customers ?? [];
    const q = searchQuery.trim().toLowerCase();
    return list.filter((c) => {
      if (statusFilter !== "all" && c.compliance_status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q)
      );
    });
  }, [data, searchQuery, statusFilter]);

  const openPaymentModal = (c: CustomerBillingSummary) => {
    setEditingInvoice(null);
    setSelectedCustomer(c);
  };

  const openEditInvoiceModal = (c: CustomerBillingSummary, inv: InvoiceItem) => {
    setEditingInvoice(inv);
    setSelectedCustomer(c);
  };

  const handleDeleteInvoice = async (invoiceId: string) => {
    if (!chargesCustomer) return;
    setDeletingInvoiceId(invoiceId);
    try {
      const res = await fetch(`/api/admin/financial/invoices/${invoiceId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setCustomerInvoices((prev) => prev.filter((i) => i.id !== invoiceId));
        await loadData(true);
        setAdhesionRefreshTick((t) => t + 1);
      }
    } finally {
      setDeletingInvoiceId(null);
    }
  };

  const handleChargeSaved = async () => {
    if (chargesCustomer) {
      await openChargesModal(chargesCustomer);
    }
    await loadData(true);
    setAdhesionRefreshTick((t) => t + 1);
  };

  const openCustomerTimeline = (riderId: string) => {
    setFocusRiderId(riderId);
    setActiveTab("adhesion");
  };

  const headerSlot = (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <div>
        <h1 className="flex items-center gap-2 font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          <CreditCard className="size-5 text-primary" />
          Financeiro & Cobranças
        </h1>
        <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
          {activeTab === "adhesion"
            ? "Acompanhe faturamento, progresso de adesão e liberações da carteira."
            : activeTab === "customers"
              ? "Situação de adimplência e histórico de mensalidades dos clientes."
              : "Catálogo de planos recorrentes e taxas de adesão."}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div
          role="tablist"
          aria-label="Módulos do Financeiro e Cobranças"
          className="inline-flex flex-wrap items-center gap-1 rounded-2xl bg-background/60 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "adhesion"}
            onClick={() => setActiveTab("adhesion")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
              activeTab === "adhesion"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <PartyPopper className="size-3.5" />
            Adesão
            {adhesionReadyCount !== null ? (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  activeTab === "adhesion"
                    ? "bg-black/20 text-white"
                    : "bg-emerald-500/15 text-emerald-400"
                }`}
              >
                {adhesionReadyCount}
              </span>
            ) : null}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "customers"}
            onClick={() => setActiveTab("customers")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
              activeTab === "customers"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Users className="size-3.5" />
            Mensalidades
            {data ? (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  activeTab === "customers"
                    ? "bg-black/20 text-white"
                    : "bg-white/[0.06] text-muted-foreground"
                }`}
              >
                {data.total}
              </span>
            ) : null}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "plans"}
            onClick={() => setActiveTab("plans")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
              activeTab === "plans"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Layers className="size-3.5" />
            Planos
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                activeTab === "plans"
                  ? "bg-black/20 text-white"
                  : "bg-white/[0.06] text-muted-foreground"
              }`}
            >
              {plans.length}
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            void loadData(true);
            void loadPlans();
            setAdhesionRefreshTick((t) => t + 1);
          }}
          disabled={refreshing}
          title="Atualizar dados"
          className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.05] px-3 py-2 text-xs font-semibold text-foreground transition hover:bg-white/[0.09] disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw
            className={`size-3.5 ${refreshing ? "animate-spin" : ""}`}
          />
          <span className="hidden sm:inline">Atualizar</span>
        </button>
      </div>
    </div>
  );

  return (
    <DashboardShell>
      <div className="w-full space-y-6">
        {error && (
          <div className="rounded-2xl bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
            {error}
          </div>
        )}

        {activeTab === "adhesion" ? (
          <AdhesionWorkspaceTab
            plans={plans}
            userRole={userRole}
            focusRiderId={focusRiderId}
            refreshTrigger={adhesionRefreshTick}
            headerSlot={headerSlot}
            onOpenPlansTab={() => setActiveTab("plans")}
            onBillingMutated={() => loadData(true)}
            onPortfolioLoaded={(_total, allReady) =>
              setAdhesionReadyCount(allReady)
            }
          />
        ) : activeTab === "plans" ? (
          <section className="w-full space-y-6 rounded-3xl bg-card/85 p-5 sm:p-7">
            {headerSlot}
            <PlansTab
              plans={plans}
              loading={plansLoading}
              isMaster={isMaster}
              userRole={userRole}
              currentUserId={currentUserId}
              tenants={tenants}
              onRefresh={loadPlans}
            />
          </section>
        ) : (
          <div className="space-y-6">
            <section className="w-full space-y-6 rounded-3xl bg-card/85 p-5 sm:p-7">
              {headerSlot}
              <ComplianceInsights
                data={data}
                statusFilter={statusFilter}
                onStatusFilterChange={setStatusFilter}
              />
            </section>

            <section className="w-full space-y-5 rounded-3xl bg-card/85 p-5 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] pb-4">
                <div>
                  <h2 className="font-display text-base font-bold tracking-tight text-foreground sm:text-lg">
                    Gestão de Mensalidades & Cobranças
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Consulte faturas, adimplência e registre novas cobranças recorrentes.
                  </p>
                </div>
                <span className="rounded-full bg-white/[0.04] px-3 py-1 text-[11px] font-medium tabular-nums text-muted-foreground">
                  {filteredCustomers.length}{" "}
                  {filteredCustomers.length === 1 ? "cliente" : "clientes"}
                </span>
              </div>

              {/* Filters Toolbar */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1 sm:max-w-xs">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar cliente por nome ou e-mail..."
                    className="w-full rounded-xl bg-white/[0.035] py-2.5 pl-10 pr-14 text-xs text-foreground placeholder:text-muted-foreground/70 focus:bg-white/[0.06] focus:outline-none focus:ring-1 focus:ring-primary/40"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      Limpar
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1 rounded-xl bg-white/[0.025] p-1">
                  {(
                    [
                      { id: "all", label: "Todos" },
                      { id: "compliant", label: "Adimplentes" },
                      { id: "overdue", label: "Inadimplentes" },
                      { id: "pending", label: "Pendentes" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setStatusFilter(opt.id)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                        statusFilter === opt.id
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Clean Borderless Customer List */}
              <div className="overflow-x-auto rounded-2xl bg-white/[0.02] p-2">
                <table className="w-full text-left text-xs">
                  <thead className="text-[11px] font-medium text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2.5">Cliente</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5">Último Pagamento</th>
                      <th className="px-4 py-2.5 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-4 py-10 text-center text-muted-foreground"
                        >
                          Carregando clientes...
                        </td>
                      </tr>
                    ) : filteredCustomers.length === 0 ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-4 py-10 text-center text-muted-foreground"
                        >
                          Nenhum cliente encontrado.
                        </td>
                      </tr>
                    ) : (
                      filteredCustomers.map((c) => {
                        const isActive = c.registration_status === "active";
                        return (
                          <tr
                            key={c.rider_id}
                            className="transition hover:bg-white/[0.035]"
                          >
                            <td className="rounded-l-xl px-4 py-3">
                              <div className="flex items-center gap-2">
                                <Link
                                  href={`/admin/customers?search=${encodeURIComponent(c.email || c.name)}`}
                                  title="Ver cadastro do cliente"
                                  className="group/link inline-flex items-center gap-1 font-semibold text-foreground transition-colors hover:text-primary"
                                >
                                  <span>{c.name}</span>
                                  <ArrowUpRight className="size-3 text-muted-foreground opacity-50 transition-transform group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5 group-hover/link:opacity-100" />
                                </Link>
                                {!isActive && (
                                  <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                                    Inativo
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground/75">
                                {(c.phone || c.email) && (
                                  <span>{c.phone || c.email}</span>
                                )}
                                <Link
                                  href={`/admin/vehicles?customer_id=${encodeURIComponent(c.rider_id)}`}
                                  title={`Ver veículos de ${c.name}`}
                                  className="group/qlink inline-flex items-center gap-1 rounded px-1 py-0.5 text-[11px] text-muted-foreground/75 transition-colors hover:bg-white/[0.06] hover:text-foreground"
                                >
                                  <Bike className="size-2.5 text-muted-foreground/70 group-hover/qlink:text-primary transition-colors" />
                                  <span>Veículos</span>
                                  <ArrowUpRight className="size-2.5 opacity-50 transition-transform group-hover/qlink:translate-x-0.5 group-hover/qlink:-translate-y-0.5 group-hover/qlink:opacity-100" />
                                </Link>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <ComplianceBadge status={c.compliance_status} />
                            </td>
                            <td className="px-4 py-3">
                              <div className="font-medium text-foreground">
                                {c.last_paid_amount_cents
                                  ? formatCurrencyCents(
                                      c.last_paid_amount_cents,
                                    )
                                  : "—"}
                              </div>
                              <div className="text-[11px] text-muted-foreground">
                                {formatDate(c.last_paid_at)}
                              </div>
                            </td>
                            <td className="rounded-r-xl px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    openCustomerTimeline(c.rider_id)
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/12 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/20 cursor-pointer"
                                >
                                  <Receipt className="size-3" />
                                  Adesão
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openChargesModal(c)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-[11px] font-semibold text-muted-foreground transition hover:bg-white/[0.09] hover:text-foreground cursor-pointer"
                                >
                                  <FileText className="size-3" />
                                  Faturas
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openPaymentModal(c)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-white/[0.06] px-2.5 py-1.5 text-[11px] font-semibold text-foreground transition hover:bg-primary hover:text-primary-foreground cursor-pointer"
                                >
                                  <Plus className="size-3" />
                                  Cobrar
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </div>

      {/* Create / Edit Charge Modal */}
      <ChargeModal
        customer={selectedCustomer}
        editingInvoice={editingInvoice}
        plans={plans}
        plansLoading={plansLoading}
        onManagePlans={() => {
          setSelectedCustomer(null);
          setEditingInvoice(null);
          setActiveTab("plans");
        }}
        onClose={() => {
          setSelectedCustomer(null);
          setEditingInvoice(null);
        }}
        onSaved={handleChargeSaved}
      />

      {/* Customer Charges List Modal (Edit / Delete) */}
      {chargesCustomer && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-card p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-foreground">
                  Faturas — {chargesCustomer.name}
                </h2>
                <p className="text-xs text-muted-foreground">
                  Histórico de cobranças lançadas para este cliente.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setChargesCustomer(null)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-white/[0.06] hover:text-foreground cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            {loadingInvoices ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                Carregando cobranças...
              </p>
            ) : customerInvoices.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                Nenhuma cobrança criada para este cliente.
              </p>
            ) : (
              <div className="calendar-scrollbar max-h-80 space-y-2 overflow-y-auto pr-1 text-xs">
                {customerInvoices.map((inv) => {
                  const isPaid = inv.status === "paid" || Boolean(inv.paid_at);
                  const statusLabel = isPaid
                    ? "Paga"
                    : inv.status === "overdue"
                      ? "Vencida"
                      : inv.status === "cancelled"
                        ? "Cancelada"
                        : "Em aberto";
                  const statusColor = isPaid
                    ? "text-emerald-400"
                    : inv.status === "overdue"
                      ? "text-rose-400"
                      : "text-amber-400";

                  return (
                    <div
                      key={inv.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/[0.03] px-3.5 py-2.5"
                    >
                      <div>
                        <div className="font-semibold text-foreground">
                          {inv.plan_name} •{" "}
                          <span className="font-mono">
                            {formatCurrencyCents(inv.amount_cents)}
                          </span>
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {isPaid ? "Pago em " : "Vence "}
                          {formatDate(
                            isPaid ? inv.paid_at || inv.due_date : inv.due_date,
                          )}{" "}
                          •{" "}
                          {formatBillingCycleLabel(
                            inv.billing_cycle,
                            inv.allow_installments,
                          )}{" "}
                          •{" "}
                          <span className={`font-semibold ${statusColor}`}>
                            {statusLabel}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            openEditInvoiceModal(chargesCustomer, inv)
                          }
                          className="rounded-lg bg-white/[0.06] px-2.5 py-1.5 text-[11px] font-semibold text-foreground transition hover:bg-white/[0.1] cursor-pointer"
                        >
                          <Pencil className="size-3" />
                        </button>
                        <button
                          type="button"
                          disabled={deletingInvoiceId === inv.id}
                          onClick={() => handleDeleteInvoice(inv.id)}
                          className="rounded-lg bg-rose-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-rose-400 transition hover:bg-rose-500/25 disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="size-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
