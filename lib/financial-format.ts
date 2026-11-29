import type {
  BillingCycle,
  PaymentMethod,
  PlanCategory,
} from "@/lib/types/financial";

export function formatCurrencyCents(cents?: number): string {
  if (!cents) return "R$ 0,00";
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export function formatPriceInputFromDigits(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "R$ 0,00";
  const cents = Number.parseInt(digits, 10);
  return formatCurrencyCents(cents);
}

export function parsePriceInputToCents(formatted: string): number {
  const digits = formatted.replace(/\D/g, "");
  if (!digits) return 0;
  return Number.parseInt(digits, 10);
}

export function formatBillingCycleLabel(
  cycle: BillingCycle,
  allowInstallments?: boolean,
): string {
  if (cycle === "yearly") {
    return allowInstallments ? "Anual (12x)" : "Anual";
  }
  if (cycle === "one_time") {
    return "Única";
  }
  return "Mensal";
}

export const PAYMENT_METHOD_ORDER: PaymentMethod[] = ["pix", "card", "manual"];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  pix: "PIX",
  card: "Cartão",
  manual: "Manual",
};

export const PLAN_CATEGORY_ORDER: PlanCategory[] = [
  "contract_issuance",
  "tracker_equipment",
  "installation_labor",
  "m2m_data_plan",
  "general",
];

export const PLAN_CATEGORY_LABELS: Record<PlanCategory, string> = {
  contract_issuance: "Emissão de Contrato",
  tracker_equipment: "Custo do Rastreador",
  installation_labor: "Mão de Obra de Instalação",
  m2m_data_plan: "Plano de Dados M2M",
  general: "Geral",
};

export const PLAN_CATEGORY_SHORT_LABELS: Record<PlanCategory, string> = {
  contract_issuance: "Contrato",
  tracker_equipment: "Rastreador",
  installation_labor: "Instalação",
  m2m_data_plan: "Dados M2M",
  general: "Geral",
};

export function normalizeSelectedMethods(methods: PaymentMethod[]): PaymentMethod[] {
  const set = new Set(methods);
  return PAYMENT_METHOD_ORDER.filter((m) => set.has(m));
}
