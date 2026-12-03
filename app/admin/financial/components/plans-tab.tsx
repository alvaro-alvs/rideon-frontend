"use client";

import { useMemo, useState } from "react";
import {
  Cpu,
  Layers,
  Lock,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Wifi,
  Wrench,
} from "lucide-react";

import { PlanModal } from "@/app/admin/financial/components/plan-modal";
import { billingCommands } from "@/hooks/use-onboarding-cqrs";
import {
  formatBillingCycleLabel,
  formatCurrencyCents,
  PLAN_CATEGORY_LABELS,
  PLAN_CATEGORY_SHORT_LABELS,
} from "@/lib/financial-format";
import type { BillingPlan, PlanCategory } from "@/lib/types/financial";
import type { TenantItem } from "@/lib/types/tenant";

interface PlansTabProps {
  plans: BillingPlan[];
  loading: boolean;
  isMaster: boolean;
  userRole?: string;
  currentUserId?: string | null;
  tenants: TenantItem[];
  onRefresh: () => Promise<void> | void;
}

function canUserManagePlan(
  plan: BillingPlan,
  isMaster: boolean,
  userRole: string | undefined,
  currentUserId: string | null | undefined,
): boolean {
  if (isMaster) return true;
  if (!plan.tenant_id) return false;
  if (userRole === "manager") {
    return Boolean(currentUserId && plan.manager_id === currentUserId);
  }
  if (userRole === "tenant_owner" || userRole === "tenant_admin") {
    return true;
  }
  return false;
}

function CategoryBadge({ category = "general" }: { category?: PlanCategory }) {
  const styles: Record<PlanCategory, string> = {
    tracker_equipment: "bg-sky-500/15 text-sky-300",
    installation_labor: "bg-amber-500/15 text-amber-300",
    m2m_data_plan: "bg-emerald-500/15 text-emerald-300",
    general: "bg-white/[0.06] text-muted-foreground",
  };
  const icons: Record<
    PlanCategory,
    React.ComponentType<{ className?: string }>
  > = {
    tracker_equipment: Cpu,
    installation_labor: Wrench,
    m2m_data_plan: Wifi,
    general: Layers,
  };
  const cat = styles[category] ? category : "general";
  const Icon = icons[cat];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${styles[cat]}`}
    >
      <Icon className="size-3" />
      {PLAN_CATEGORY_SHORT_LABELS[cat] || PLAN_CATEGORY_LABELS[cat]}
    </span>
  );
}

export function PlansTab({
  plans,
  loading,
  isMaster,
  userRole,
  currentUserId,
  tenants,
  onRefresh,
}: PlansTabProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "inactive"
  >("all");
  const [categoryFilter, setCategoryFilter] = useState<"all" | PlanCategory>(
    "all",
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [modalDefaultCategory, setModalDefaultCategory] = useState<
    PlanCategory | undefined
  >(undefined);
  const [editingPlan, setEditingPlan] = useState<BillingPlan | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [seedingPresets, setSeedingPresets] = useState(false);
  const [actionError, setActionError] = useState("");

  const tenantNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of tenants) {
      map.set(t.id, t.trade_name || t.legal_name || t.slug);
    }
    return map;
  }, [tenants]);

  const stats = useMemo(() => {
    const total = plans.length;
    const active = plans.filter((p) => p.active !== false).length;
    const ownOrEditable = plans.filter((p) =>
      canUserManagePlan(p, isMaster, userRole, currentUserId),
    ).length;
    return { total, active, ownOrEditable };
  }, [plans, isMaster, userRole, currentUserId]);

  const filteredPlans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return plans.filter((p) => {
      const isActive = p.active !== false;
      if (statusFilter === "active" && !isActive) return false;
      if (statusFilter === "inactive" && isActive) return false;
      const cat = p.category || "general";
      if (categoryFilter !== "all" && cat !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.description || "").toLowerCase().includes(q) ||
        PLAN_CATEGORY_LABELS[cat]?.toLowerCase().includes(q) ||
        formatBillingCycleLabel(p.billing_cycle, p.allow_installments)
          .toLowerCase()
          .includes(q)
      );
    });
  }, [plans, searchQuery, statusFilter, categoryFilter]);

  const openCreateModal = (cat?: PlanCategory) => {
    setActionError("");
    setEditingPlan(null);
    setModalDefaultCategory(
      cat ?? (categoryFilter !== "all" ? categoryFilter : undefined),
    );
    setModalOpen(true);
  };

  const openEditModal = (plan: BillingPlan) => {
    setActionError("");
    setEditingPlan(plan);
    setModalDefaultCategory(undefined);
    setModalOpen(true);
  };

  const handleSeedPresets = async () => {
    setSeedingPresets(true);
    setActionError("");
    try {
      await billingCommands.seedPresets(false);
      await onRefresh();
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Erro ao sincronizar planos pré-definidos.",
      );
    } finally {
      setSeedingPresets(false);
    }
  };

  const handleToggleActive = async (plan: BillingPlan) => {
    setBusyId(plan.id);
    setActionError("");
    try {
      const res = await fetch(`/api/admin/financial/plans/${plan.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !(plan.active !== false) }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setActionError(
          body?.error?.message || body?.message || "Erro ao atualizar status.",
        );
        return;
      }
      await onRefresh();
    } catch {
      setActionError("Erro de conexão ao atualizar status do plano.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (planId: string) => {
    setBusyId(planId);
    setActionError("");
    try {
      const res = await fetch(`/api/admin/financial/plans/${planId}`, {
        method: "DELETE",
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setActionError(
          body?.error?.message || body?.message || "Erro ao excluir plano.",
        );
        return;
      }
      setConfirmDeleteId(null);
      await onRefresh();
    } catch {
      setActionError("Erro de conexão ao excluir plano.");
    } finally {
      setBusyId(null);
    }
  };

  const getCustomScopeLabel = (plan: BillingPlan): string | null => {
    if (!plan.tenant_id) return null;
    if (!plan.manager_id) {
      return tenantNameMap.get(plan.tenant_id) || "Organização";
    }
    return currentUserId && plan.manager_id === currentUserId
      ? "Personalizado"
      : "Gerente";
  };

  return (
    <div className="space-y-5">
      {/* Clean Borderless KPIs */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl bg-white/[0.025] px-4 py-3.5">
          <span className="text-[11px] font-medium text-muted-foreground">
            Catálogo Total
          </span>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-foreground">
            {stats.total}
          </p>
        </div>
        <div className="rounded-2xl bg-white/[0.025] px-4 py-3.5">
          <span className="text-[11px] font-medium text-muted-foreground">
            Ativos
          </span>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-emerald-400">
            {stats.active}
          </p>
        </div>
        <div className="rounded-2xl bg-white/[0.025] px-4 py-3.5">
          <span className="text-[11px] font-medium text-muted-foreground">
            Editáveis
          </span>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-sky-400">
            {stats.ownOrEditable}
          </p>
        </div>
      </div>

      {actionError && (
        <div className="rounded-2xl bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          {actionError}
        </div>
      )}

      {/* Soft Category Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1 rounded-xl bg-white/[0.025] p-1">
          {(
            [
              { id: "all", label: "Todos" },
              {
                id: "tracker_equipment",
                label: PLAN_CATEGORY_SHORT_LABELS.tracker_equipment,
              },
              {
                id: "installation_labor",
                label: PLAN_CATEGORY_SHORT_LABELS.installation_labor,
              },
              {
                id: "m2m_data_plan",
                label: PLAN_CATEGORY_SHORT_LABELS.m2m_data_plan,
              },
              { id: "general", label: PLAN_CATEGORY_SHORT_LABELS.general },
            ] as const
          ).map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setCategoryFilter(chip.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                categoryFilter === chip.id
                  ? "bg-white/[0.1] text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleSeedPresets}
          disabled={seedingPresets}
          className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-white/[0.09] hover:text-foreground disabled:opacity-50 cursor-pointer"
        >
          <Sparkles className="size-3.5 text-primary" />
          {seedingPresets ? "Sincronizando..." : "Restaurar padrões"}
        </button>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar plano ou item..."
              className="w-full rounded-xl bg-white/[0.035] py-2.5 pl-10 pr-3 text-xs text-foreground placeholder:text-muted-foreground/70 focus:bg-white/[0.06] focus:outline-none focus:ring-1 focus:ring-primary/40"
            />
          </div>

          <div className="flex flex-wrap gap-1 rounded-xl bg-white/[0.025] p-1">
            {(
              [
                { id: "all", label: "Todos" },
                { id: "active", label: "Ativos" },
                { id: "inactive", label: "Inativos" },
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

        <button
          type="button"
          onClick={() => openCreateModal()}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground shadow-sm transition hover:opacity-90 cursor-pointer"
        >
          <Plus className="size-4" />
          Novo Plano
        </button>
      </div>

      {/* Focused Borderless Plans List */}
      <div className="overflow-x-auto rounded-2xl bg-white/[0.02] p-2">
        <table className="w-full text-left text-xs">
          <thead className="text-[11px] font-medium text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5">Item</th>
              <th className="px-4 py-2.5">Categoria</th>
              <th className="px-4 py-2.5">Valor</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5 text-right">Ações</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-10 text-center text-muted-foreground"
                >
                  Carregando catálogo de planos...
                </td>
              </tr>
            ) : filteredPlans.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-10 text-center text-muted-foreground"
                >
                  Nenhum plano encontrado.
                </td>
              </tr>
            ) : (
              filteredPlans.map((plan) => {
                const isActive = plan.active !== false;
                const editable = canUserManagePlan(
                  plan,
                  isMaster,
                  userRole,
                  currentUserId,
                );
                const isBusy = busyId === plan.id;
                const isConfirmingDelete = confirmDeleteId === plan.id;
                const customScope = getCustomScopeLabel(plan);

                return (
                  <tr
                    key={plan.id}
                    className={`transition hover:bg-white/[0.035] ${
                      !isActive ? "opacity-60" : ""
                    }`}
                  >
                    <td className="rounded-l-xl px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-foreground">
                          {plan.name}
                        </span>
                        {customScope && (
                          <span className="rounded-full bg-sky-500/12 px-2 py-0.5 text-[10px] font-medium text-sky-400">
                            {customScope}
                          </span>
                        )}
                      </div>
                      {plan.description && (
                        <div className="mt-0.5 max-w-sm truncate text-[11px] text-muted-foreground/75">
                          {plan.description}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <CategoryBadge category={plan.category} />
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-mono font-semibold text-foreground">
                        {formatCurrencyCents(plan.amount_cents)}
                      </span>
                      <span className="ml-1.5 text-[11px] text-muted-foreground">
                        •{" "}
                        {formatBillingCycleLabel(
                          plan.billing_cycle,
                          plan.allow_installments,
                        )}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {editable ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleToggleActive(plan)}
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition cursor-pointer disabled:opacity-50 ${
                            isActive
                              ? "bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25"
                              : "bg-white/[0.06] text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {isActive ? "Ativo" : "Inativo"}
                        </button>
                      ) : (
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            isActive
                              ? "bg-emerald-500/15 text-emerald-400"
                              : "bg-white/[0.06] text-muted-foreground"
                          }`}
                        >
                          {isActive ? "Ativo" : "Inativo"}
                        </span>
                      )}
                    </td>
                    <td className="rounded-r-xl px-4 py-3 text-right">
                      {!editable ? (
                        <span
                          title="Plano padrão global"
                          className="inline-flex items-center gap-1 text-[11px] text-muted-foreground/60"
                        >
                          <Lock className="size-3" />
                        </span>
                      ) : isConfirmingDelete ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDelete(plan.id)}
                            className="rounded-lg bg-rose-500/20 px-2.5 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/30 cursor-pointer disabled:opacity-50"
                          >
                            {isBusy ? "..." : "Excluir"}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg bg-white/[0.06] px-2 py-1 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
                          >
                            Não
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            title="Editar plano"
                            onClick={() => openEditModal(plan)}
                            className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-white/[0.08] hover:text-foreground cursor-pointer"
                          >
                            <Pencil className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Excluir plano"
                            onClick={() => setConfirmDeleteId(plan.id)}
                            className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-rose-500/15 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <PlanModal
        open={modalOpen}
        editingPlan={editingPlan}
        defaultCategory={modalDefaultCategory}
        isMaster={isMaster}
        tenants={tenants}
        onClose={() => {
          setModalOpen(false);
          setEditingPlan(null);
          setModalDefaultCategory(undefined);
        }}
        onSaved={onRefresh}
      />
    </div>
  );
}
