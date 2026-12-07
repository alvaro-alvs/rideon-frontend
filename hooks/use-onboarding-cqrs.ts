import type {
  AdhesionStageKey,
  BillingCycle,
  BillingPlan,
  CatalogPlansResponse,
  ChargeGenerationMode,
  CustomerOnboardingDetailResponse,
  OnboardingPortfolioResponse,
  OnboardingReadModel,
  OnboardingStatus,
  PaymentMethod,
  PlanCategory,
} from "@/lib/types/financial";

async function parseResponse<T>(res: Response, fallbackMsg: string): Promise<T> {
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const msg =
      body?.error?.message ||
      body?.error?.error?.message ||
      body?.message ||
      fallbackMsg;
    throw new Error(msg);
  }
  return body as T;
}

// ── CQRS Read Side (Queries) ─────────────────────────────────────────────────

export const billingQueries = {
  async listPortfolio(params?: {
    status?: OnboardingStatus | "all";
    search?: string;
    tenantId?: string;
  }): Promise<OnboardingPortfolioResponse> {
    const qs = new URLSearchParams();
    if (params?.status && params.status !== "all") {
      qs.set("status", params.status);
    }
    if (params?.search?.trim()) {
      qs.set("search", params.search.trim());
    }
    if (params?.tenantId) {
      qs.set("tenant_id", params.tenantId);
    }
    const query = qs.toString();
    const res = await fetch(
      query ? `/api/admin/billing/onboardings?${query}` : "/api/admin/billing/onboardings",
      { cache: "no-store" },
    );
    return parseResponse<OnboardingPortfolioResponse>(
      res,
      "Falha ao consultar carteira de adesões.",
    );
  },

  async getCustomerDetail(riderId: string): Promise<CustomerOnboardingDetailResponse> {
    const res = await fetch(
      `/api/admin/billing/onboardings/${encodeURIComponent(riderId)}`,
      { cache: "no-store" },
    );
    return parseResponse<CustomerOnboardingDetailResponse>(
      res,
      "Falha ao carregar timeline de adesão do cliente.",
    );
  },

  async listCatalog(params?: {
    category?: PlanCategory;
    onlyActive?: boolean;
  }): Promise<CatalogPlansResponse> {
    const qs = new URLSearchParams();
    if (params?.category) qs.set("category", params.category);
    if (params?.onlyActive) qs.set("active", "true");
    const query = qs.toString();
    const res = await fetch(
      query ? `/api/admin/billing/catalog?${query}` : "/api/admin/billing/catalog",
      { cache: "no-store" },
    );
    return parseResponse<CatalogPlansResponse>(
      res,
      "Falha ao carregar catálogo de planos.",
    );
  },
};

// ── CQRS Write Side (Commands) ───────────────────────────────────────────────

export type SaveEquipmentCommandInput = {
  riderId: string;
  equipmentId?: string;
  label: string;
  tracker_model: string;
  serial_number?: string;
  device_id?: string;
  motorcycle_id?: string;
  vehicle_plate?: string;
  equipment_plan_id?: string;
  equipment_plan_name?: string;
  equipment_amount_cents: number;
  peripherals?: { name: string; amount_cents: number }[];
  peripherals_description?: string;
  peripherals_amount_cents?: number;
  installation_plan_id?: string;
  installation_plan_name?: string;
  installation_amount_cents: number;
  data_plan_id?: string;
  data_plan_name: string;
  data_plan_cycle: BillingCycle;
  data_plan_amount_cents: number;
  allow_installments?: boolean;
  allowed_payment_methods: PaymentMethod[];
  notes?: string;
};

export type CreateStageChargeCommandInput = {
  riderId: string;
  stageKey: AdhesionStageKey;
  equipment_id?: string;
  plan_id?: string;
  plan_name: string;
  billing_cycle: BillingCycle;
  amount_cents: number;
  allow_installments?: boolean;
  installments?: number;
  payment_method: PaymentMethod;
  allowed_payment_methods: PaymentMethod[];
  due_date?: string;
  approve_immediately?: boolean;
  paid_at?: string;
  notes?: string;
};

export const billingCommands = {
  async seedPresets(resetValues = false): Promise<{ plans: BillingPlan[] }> {
    const res = await fetch("/api/admin/billing/presets/seed", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reset_values: resetValues }),
    });
    return parseResponse<{ plans: BillingPlan[] }>(
      res,
      "Falha ao carregar planos pré-definidos.",
    );
  },

  async saveEquipment(input: SaveEquipmentCommandInput): Promise<OnboardingReadModel> {
    const { riderId, equipmentId, ...payload } = input;
    const url = equipmentId
      ? `/api/admin/billing/onboardings/${encodeURIComponent(riderId)}/equipments/${encodeURIComponent(equipmentId)}`
      : `/api/admin/billing/onboardings/${encodeURIComponent(riderId)}/equipments`;
    const res = await fetch(url, {
      method: equipmentId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return parseResponse<OnboardingReadModel>(
      res,
      "Falha ao salvar equipamento e plano na adesão.",
    );
  },

  async removeEquipment(
    riderId: string,
    equipmentId: string,
  ): Promise<OnboardingReadModel> {
    const res = await fetch(
      `/api/admin/billing/onboardings/${encodeURIComponent(riderId)}/equipments/${encodeURIComponent(equipmentId)}`,
      { method: "DELETE" },
    );
    return parseResponse<OnboardingReadModel>(
      res,
      "Falha ao remover equipamento da adesão.",
    );
  },

  async createStageCharge(
    input: CreateStageChargeCommandInput,
  ): Promise<{ onboarding: OnboardingReadModel }> {
    const { riderId, stageKey, ...payload } = input;
    const res = await fetch(
      `/api/admin/billing/onboardings/${encodeURIComponent(riderId)}/stages/${encodeURIComponent(stageKey)}/charges`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
    );
    return parseResponse<{ onboarding: OnboardingReadModel }>(
      res,
      "Falha ao criar cobrança da etapa.",
    );
  },

  async generatePackageCharges(params: {
    riderId: string;
    mode?: ChargeGenerationMode;
    selected_stages?: AdhesionStageKey[];
    allowed_payment_methods?: PaymentMethod[];
    due_in_days?: number;
    due_date?: string;
    plan_name?: string;
    notes?: string;
    approve_immediately?: boolean;
    paid_at?: string;
  }): Promise<{ created_count: number; onboarding: OnboardingReadModel }> {
    const res = await fetch(
      `/api/admin/billing/onboardings/${encodeURIComponent(params.riderId)}/generate-charges`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: params.mode ?? "unified",
          selected_stages: params.selected_stages,
          allowed_payment_methods: params.allowed_payment_methods ?? [
            "pix",
            "card",
            "manual",
          ],
          due_in_days: params.due_in_days ?? 5,
          due_date: params.due_date,
          plan_name: params.plan_name,
          notes: params.notes,
          approve_immediately: params.approve_immediately,
          paid_at: params.paid_at,
        }),
      },
    );
    return parseResponse<{ created_count: number; onboarding: OnboardingReadModel }>(
      res,
      "Falha ao gerar cobranças da adesão.",
    );
  },

  async approveStagePayment(params: {
    riderId: string;
    stageKey: AdhesionStageKey;
    invoice_id?: string;
    amount_cents?: number;
    payment_method: PaymentMethod;
    paid_at?: string;
    notes?: string;
  }): Promise<OnboardingReadModel> {
    const { riderId, stageKey, ...payload } = params;
    const res = await fetch(
      `/api/admin/billing/onboardings/${encodeURIComponent(riderId)}/stages/${encodeURIComponent(stageKey)}/approve`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
    );
    return parseResponse<OnboardingReadModel>(
      res,
      "Falha ao aprovar pagamento da etapa.",
    );
  },

  async toggleStageWaiver(params: {
    riderId: string;
    stageKey: AdhesionStageKey;
    waived: boolean;
    reason?: string;
  }): Promise<OnboardingReadModel> {
    const { riderId, stageKey, ...payload } = params;
    const res = await fetch(
      `/api/admin/billing/onboardings/${encodeURIComponent(riderId)}/stages/${encodeURIComponent(stageKey)}/waive`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
    );
    return parseResponse<OnboardingReadModel>(
      res,
      "Falha ao atualizar isenção da etapa.",
    );
  },

  async deleteInvoice(invoiceId: string): Promise<void> {
    const res = await fetch(
      `/api/admin/financial/invoices/${encodeURIComponent(invoiceId)}`,
      { method: "DELETE" },
    );
    await parseResponse(res, "Falha ao excluir cobrança.");
  },
};
