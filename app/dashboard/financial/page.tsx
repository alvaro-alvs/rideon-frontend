"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  Receipt,
  RefreshCw,
  ShieldCheck,
  X,
} from "lucide-react";

import { DashboardShell } from "@/app/components/dashboard-shell";
import {
  CreditCard3DForm,
  type CardCheckoutPayload,
} from "@/app/dashboard/financial/components/credit-card-3d-form";
import { CustomerContractsStrip } from "@/app/dashboard/financial/components/customer-contracts-strip";
import {
  InfinitePayBadge,
  InfinitePayCardNotice,
} from "@/app/dashboard/financial/components/infinitepay-badge";
import { PixIcon } from "@/app/dashboard/financial/components/pix-icon";
import type {
  AdhesionStageKey,
  CustomerCurrentBillingResponse,
  InvoiceItem,
  InvoiceStatus,
} from "@/lib/types/financial";

type CheckoutResponse = {
  Provider?: string;
  provider?: string;
  ExternalID?: string;
  external_id?: string;
  CheckoutURL?: string;
  checkout_url?: string;
  PixQRCode?: string;
  pix_qr_code?: string;
  PixCopyPaste?: string;
  pix_copy_paste?: string;
  Paid?: boolean;
  paid?: boolean;
};

const CUSTOMER_ITEM_LABELS: Partial<Record<AdhesionStageKey | "general", string>> = {
  tracker_equipment: "Rastreador",
  installation_labor: "Instalação",
  m2m_data_plan: "Plano de Dados M2M",
};

function formatCurrencyCents(cents?: number) {
  if (!cents) return "R$ 0,00";
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function splitCurrencyParts(cents?: number) {
  const value = (cents ?? 0) / 100;
  const parts = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).formatToParts(value);

  let sign = "";
  let symbol = "R$";
  let integer = "";
  let decimal = "";

  for (const part of parts) {
    if (part.type === "minusSign") sign += part.value;
    else if (part.type === "currency") symbol = part.value;
    else if (part.type === "integer" || part.type === "group") integer += part.value;
    else if (part.type === "decimal" || part.type === "fraction") decimal += part.value;
  }

  return {
    sign,
    symbol,
    integer: integer || "0",
    decimal: decimal || ",00",
  };
}

function parsePlanTitle(raw: string, stripParenthetical: boolean) {
  const segments = raw
    .split("•")
    .map((s) => s.trim())
    .filter(Boolean);
  let title = segments[0] ?? raw;
  const reference = segments.length > 1 ? segments.slice(1).join(" · ") : null;

  if (stripParenthetical) {
    const cleaned = title.replace(/\s*\([^)]*\)\s*$/, "").trim();
    if (cleaned) title = cleaned;
  }

  return { title, reference };
}

function formatDate(iso?: string) {
  if (!iso) return "—";
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (dateOnly) {
    return `${dateOnly[3]}/${dateOnly[2]}/${dateOnly[1]}`;
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("pt-BR");
}

function daysDiffFromToday(iso?: string): number | null {
  if (!iso) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  let targetMs: number;
  if (match) {
    targetMs = Date.UTC(
      Number(match[1]),
      Number(match[2]) - 1,
      Number(match[3]),
    );
  } else {
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return null;
    targetMs = Date.UTC(
      parsed.getUTCFullYear(),
      parsed.getUTCMonth(),
      parsed.getUTCDate(),
    );
  }
  const now = new Date();
  const todayMs = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((targetMs - todayMs) / 86_400_000);
}

/**
 * Resolves the effective display status of an invoice.
 * Paid invoices (status === "paid" or paid_at present) ALWAYS remain "paid",
 * even if their original due_date is in the past.
 */
function getEffectiveInvoiceStatus(
  inv: Pick<InvoiceItem, "status" | "due_date" | "paid_at">,
): InvoiceStatus {
  if (inv.status === "paid" || Boolean(inv.paid_at)) {
    return "paid";
  }
  if (inv.status === "cancelled") {
    return "cancelled";
  }
  if (inv.status === "overdue") {
    return "overdue";
  }
  const diff = daysDiffFromToday(inv.due_date);
  if (diff !== null && diff < 0) {
    return "overdue";
  }
  return "pending";
}

function normalizeQrDataUrl(raw?: string) {
  if (!raw) return "";
  return raw.startsWith("data:") ? raw : `data:image/png;base64,${raw}`;
}

function extractCustomerItemNames(inv?: InvoiceItem): string[] {
  if (!inv) return [];
  const keys: AdhesionStageKey[] = [];
  if (inv.covered_stages?.length) {
    keys.push(...inv.covered_stages);
  } else if (inv.stage_breakdown && Object.keys(inv.stage_breakdown).length > 0) {
    keys.push(...(Object.keys(inv.stage_breakdown) as AdhesionStageKey[]));
  } else if (
    inv.stage_key === "tracker_equipment" ||
    inv.stage_key === "installation_labor" ||
    inv.stage_key === "m2m_data_plan"
  ) {
    keys.push(inv.stage_key);
  }

  const seen = new Set<string>();
  const labels: string[] = [];
  for (const k of keys) {
    const label = CUSTOMER_ITEM_LABELS[k];
    if (label && !seen.has(label)) {
      seen.add(label);
      labels.push(label);
    }
  }
  return labels;
}

function isPostAdhesionThreeMonthsWindow(
  adhesionPaidAt?: string,
  nextInvoiceDate?: string,
): boolean {
  if (!adhesionPaidAt || !nextInvoiceDate) return false;
  const paid = new Date(adhesionPaidAt);
  const next = new Date(nextInvoiceDate);
  if (Number.isNaN(paid.getTime()) || Number.isNaN(next.getTime())) return false;
  const expected = new Date(paid.getTime());
  expected.setUTCMonth(expected.getUTCMonth() + 3);
  const diffDays = Math.abs(next.getTime() - expected.getTime()) / 86_400_000;
  return diffDays <= 3;
}

function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  if (status === "paid") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-400 ring-1 ring-inset ring-emerald-500/20">
        <CheckCircle2 className="size-3" />
        Paga
      </span>
    );
  }
  if (status === "overdue") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/10 px-2.5 py-1 text-[11px] font-medium text-rose-400 ring-1 ring-inset ring-rose-500/20">
        <AlertCircle className="size-3" />
        Vencida
      </span>
    );
  }
  if (status === "cancelled") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-muted-foreground ring-1 ring-inset ring-white/10">
        Cancelada
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-300 ring-1 ring-inset ring-amber-400/20">
      <Clock className="size-3 text-amber-400" />
      Em aberto
    </span>
  );
}

export default function CustomerFinancialPage() {
  const [billing, setBilling] = useState<CustomerCurrentBillingResponse | null>(null);
  const [profileContact, setProfileContact] = useState<{ email: string; phone: string }>({
    email: "",
    phone: "",
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null);
  const [payingMethod, setPayingMethod] = useState<"card" | "pix" | null>(null);
  const [checkoutError, setCheckoutError] = useState("");
  const [cardLinkByInvoice, setCardLinkByInvoice] = useState<Record<string, string>>({});
  const [pixByInvoice, setPixByInvoice] = useState<
    Record<string, { qrCode: string; copyPaste: string; expiresAt?: number }>
  >({});
  const [pixNowTs, setPixNowTs] = useState<number>(() => Date.now());
  const [copied, setCopied] = useState(false);
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  const [showCardModal, setShowCardModal] = useState(false);
  const [useInstallments, setUseInstallments] = useState(true);

  const loadBilling = useCallback(async (isRefresh = false): Promise<CustomerCurrentBillingResponse | null> => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/financial/current", { cache: "no-store" });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(body?.error?.message || body?.message || "Erro ao carregar fatura.");
        return null;
      }
      setBilling(body);
      return body as CustomerCurrentBillingResponse;
    } catch {
      setError("Erro de conexão ao carregar dados financeiros.");
      return null;
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/financial/current", { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!active) return;
        if (!res.ok) {
          setError(body?.error?.message || body?.message || "Erro ao carregar fatura.");
          return;
        }
        setBilling(body);
      })
      .catch(() => {
        if (active) setError("Erro de conexão ao carregar dados financeiros.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    fetch("/api/profile", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) {
          setProfileContact({
            email: data?.user?.email || "",
            phone: data?.rider?.phone || "",
          });
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  // Actively verify hosted-checkout redirect return (e.g. InfinitePay redirect_url query params)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const orderNSU = params.get("order_nsu")?.trim() || "";
    const transactionNSU = params.get("transaction_nsu")?.trim() || "";
    const slug = (params.get("slug") || params.get("invoice_slug") || "").trim();
    if (!orderNSU || !transactionNSU || !slug) return;

    let active = true;
    fetch("/api/financial/checkout/verify-return", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        provider: "infinitepay",
        order_nsu: orderNSU,
        transaction_nsu: transactionNSU,
        slug,
      }),
    })
      .then(async (res) => {
        if (!active) return;
        const body = await res.json().catch(() => null);
        if (res.ok && body?.paid) {
          setPaymentConfirmed(true);
        }
        await loadBilling(true);
      })
      .catch(() => {})
      .finally(() => {
        if (typeof window !== "undefined") {
          const cleanUrl = window.location.pathname;
          window.history.replaceState({}, "", cleanUrl);
        }
      });

    return () => {
      active = false;
    };
  }, [loadBilling]);

  const openInvoices = useMemo(
    () =>
      (billing?.history ?? []).filter((inv) => {
        const status = getEffectiveInvoiceStatus(inv);
        return status === "pending" || status === "overdue";
      }),
    [billing],
  );

  const activeInvoice: InvoiceItem | undefined = useMemo(() => {
    if (selectedInvoiceId) {
      const matched = billing?.history?.find((inv) => inv.id === selectedInvoiceId);
      if (matched) return matched;
    }
    if (billing?.current_invoice) {
      const currentEff = getEffectiveInvoiceStatus(billing.current_invoice);
      if (currentEff === "pending" || currentEff === "overdue") {
        return billing.current_invoice;
      }
    }
    return openInvoices[0] ?? billing?.current_invoice;
  }, [selectedInvoiceId, billing, openInvoices]);

  const invoiceKey = activeInvoice?.id || "default";
  const activeStatus: InvoiceStatus = useMemo(() => {
    if (activeInvoice) {
      return getEffectiveInvoiceStatus(activeInvoice);
    }
    if (billing?.status === "paid") {
      return "paid";
    }
    return billing?.status ?? "pending";
  }, [activeInvoice, billing?.status]);

  const isPaid = activeStatus === "paid";
  const isOverdueUnpaid = !isPaid && activeStatus === "overdue";
  const activePlanName = activeInvoice?.plan_name ?? billing?.plan_name ?? "Plano Padrão";
  const activeBillingCycle = activeInvoice?.billing_cycle ?? billing?.billing_cycle ?? "monthly";
  const activeAmountCents = activeInvoice?.amount_cents ?? billing?.amount_cents ?? 0;
  const activeAllowInstallments =
    activeInvoice?.allow_installments ?? billing?.allow_installments ?? false;
  const activeInstallments = activeInvoice?.installments ?? billing?.installments ?? 1;
  const activePaymentMethod = activeInvoice?.payment_method ?? billing?.payment_method ?? "card";
  const activeGateway = activeInvoice?.gateway_provider ?? billing?.gateway ?? "abacatepay";
  const activeDueDate = activeInvoice?.due_date ?? billing?.due_date;
  const activePaidAt = activeInvoice?.paid_at ?? billing?.last_paid_at;
  const activeCardBrand = activeInvoice?.card_brand ?? billing?.card_brand;
  const activeCardLast4 = activeInvoice?.card_last4 ?? billing?.card_last4;

  const includedItemNames = useMemo(
    () => extractCustomerItemNames(activeInvoice),
    [activeInvoice],
  );

  const localPix = pixByInvoice[invoiceKey];
  const activePixQr = localPix?.qrCode || (!isPaid ? activeInvoice?.pix_qr_code : "") || "";
  const activePixCode =
    localPix?.copyPaste || (!isPaid ? activeInvoice?.pix_copy_paste : "") || "";
  const activeCardLink =
    cardLinkByInvoice[invoiceKey] || (!isPaid ? activeInvoice?.checkout_url : "") || "";

  // Poll every 5s and recheck on window focus while waiting for PIX or Card confirmation
  useEffect(() => {
    const waitingPayment = !isPaid && Boolean(activePixCode || activePixQr || activeCardLink);
    if (!waitingPayment) return;

    const checkAndSync = async () => {
      const prevInvoiceId = activeInvoice?.id;
      const fresh = await loadBilling(true);
      if (!fresh) return;
      const targetNowPaid = prevInvoiceId
        ? fresh.history?.some(
            (inv) =>
              inv.id === prevInvoiceId &&
              (inv.status === "paid" || Boolean(inv.paid_at)),
          )
        : fresh.status === "paid";
      if (targetNowPaid) {
        setPixByInvoice((prev) => {
          const next = { ...prev };
          delete next[invoiceKey];
          return next;
        });
        setCardLinkByInvoice((prev) => {
          const next = { ...prev };
          delete next[invoiceKey];
          return next;
        });
        setPaymentConfirmed(true);
      }
    };

    const timer = setInterval(() => {
      void checkAndSync();
    }, 5000);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        void checkAndSync();
      }
    };
    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);

    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
    };
  }, [isPaid, activePixCode, activePixQr, activeCardLink, activeInvoice?.id, invoiceKey, loadBilling]);

  // Countdown for PIX expiration (60 min)
  const expiresAt = localPix?.expiresAt;
  const shouldTickPix = Boolean(expiresAt && (activePixCode || activePixQr) && !isPaid);

  useEffect(() => {
    if (!shouldTickPix) return;
    const timer = setInterval(() => {
      setPixNowTs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [shouldTickPix]);

  const pixRemainingSec =
    shouldTickPix && expiresAt
      ? Math.max(0, Math.floor((expiresAt - pixNowTs) / 1000))
      : null;

  const handleCheckout = async (
    method: "card" | "pix",
    opts?: { card?: CardCheckoutPayload; installments?: number },
  ) => {
    setPayingMethod(method);
    setCheckoutError("");
    const targetKey = invoiceKey;
    try {
      const res = await fetch("/api/financial/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoice_id: activeInvoice?.id || undefined,
          payment_method: method,
          card_token: opts?.card?.cardToken || "",
          customer_document: opts?.card?.customerDocument || "",
          customer_phone: opts?.card?.customerPhone || "",
          card_brand: opts?.card?.cardBrand || "",
          card_last4: opts?.card?.cardLast4 || "",
          installments: opts?.installments || 1,
        }),
      });
      const body = (await res.json().catch(() => null)) as
        | (CheckoutResponse & { error?: { message?: string }; message?: string })
        | null;
      if (!res.ok) {
        setCheckoutError(
          body?.error?.message || body?.message || "Não foi possível iniciar o pagamento.",
        );
        return;
      }

      const paidNow = Boolean(body?.Paid || body?.paid);
      const checkoutUrl = body?.CheckoutURL || body?.checkout_url || "";
      const qrCode = body?.PixQRCode || body?.pix_qr_code || "";
      const copyPaste = body?.PixCopyPaste || body?.pix_copy_paste || "";

      if (paidNow) {
        setPaymentConfirmed(true);
      } else if (method === "card" && checkoutUrl) {
        setCardLinkByInvoice((prev) => ({ ...prev, [targetKey]: checkoutUrl }));
        window.open(checkoutUrl, "_blank", "noopener,noreferrer");
      } else if (method === "pix" && (qrCode || copyPaste)) {
        const nowTs = Date.now();
        setPixNowTs(nowTs);
        setPixByInvoice((prev) => ({
          ...prev,
          [targetKey]: {
            qrCode,
            copyPaste,
            expiresAt: nowTs + 3600 * 1000,
          },
        }));
      }
      await loadBilling(true);
    } catch {
      setCheckoutError("Erro de conexão ao iniciar pagamento.");
    } finally {
      setPayingMethod(null);
    }
  };

  const handleCopyPix = async () => {
    if (!activePixCode) return;
    await navigator.clipboard.writeText(activePixCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isCard = activePaymentMethod === "card";
  const isYearly = activeBillingCycle === "yearly";
  const isOneTime = activeBillingCycle === "one_time";
  const canInstallment12x = isYearly && Boolean(activeAllowInstallments);
  const showMonthlyInstallment =
    isYearly && ((canInstallment12x && useInstallments) || activeInstallments === 12);
  const monthlyCents = activeAmountCents ? Math.round(activeAmountCents / 12) : 0;
  const cycleLabel = isYearly ? "Anual" : isOneTime ? "Cobrança única" : "Mensal";

  const allowedMethods = useMemo(() => {
    if (activeInvoice?.allowed_payment_methods?.length) {
      return activeInvoice.allowed_payment_methods;
    }
    if (billing?.allowed_payment_methods?.length) {
      return billing.allowed_payment_methods;
    }
    if (activePaymentMethod === "manual") return ["manual"];
    return ["pix", "card"];
  }, [activeInvoice?.allowed_payment_methods, billing?.allowed_payment_methods, activePaymentMethod]);

  const onlineConfigured = Boolean(
    billing?.gateways_configured?.pix ||
      billing?.gateways_configured?.card ||
      billing?.gateways_configured?.abacatepay ||
      billing?.gateways_configured?.infinitepay,
  );
  const pixReady =
    allowedMethods.includes("pix") &&
    (billing?.gateways_configured?.pix ?? Boolean(billing?.gateways_configured?.abacatepay));
  const cardReady =
    allowedMethods.includes("card") &&
    (billing?.gateways_configured?.card ?? onlineConfigured);
  const isInfinitePayCard =
    billing?.card_gateway === "infinitepay" ||
    (!billing?.card_gateway && Boolean(billing?.gateways_configured?.infinitepay));
  const manualOnly = allowedMethods.length === 1 && allowedMethods[0] === "manual";
  const canPayAmount = activeAmountCents > 0;
  const transparentCardEnabled = Boolean(
    billing?.card_sdk?.enabled && billing?.card_sdk?.public_key,
  );

  const handleCardButtonClick = () => {
    if (transparentCardEnabled) {
      setShowCardModal(true);
      return;
    }
    void handleCheckout("card", {
      installments: showMonthlyInstallment ? 12 : 1,
    });
  };

  const dueHint = useMemo(() => {
    if (isPaid) {
      return { text: "Fatura quitada", tone: "emerald" as const };
    }
    const diff = daysDiffFromToday(activeDueDate);
    if (diff === null) return null;
    if (diff < 0) {
      const abs = Math.abs(diff);
      return {
        text: abs === 1 ? "Venceu ontem" : `Venceu há ${abs} dias`,
        tone: "rose" as const,
      };
    }
    if (diff === 0) return { text: "Vence hoje", tone: "amber" as const };
    if (diff === 1) return { text: "Vence amanhã", tone: "amber" as const };
    if (diff <= 7) return { text: `Vence em ${diff} dias`, tone: "amber" as const };
    return { text: `Em ${diff} dias`, tone: "muted" as const };
  }, [isPaid, activeDueDate]);

  const historyList = billing?.history ?? [];
  const noBillingConfigured =
    billing &&
    !billing.has_profile &&
    historyList.length === 0 &&
    activeAmountCents <= 0;

  // Next invoice is strictly hidden unless adhesion has been paid
  const showNextInvoice = Boolean(billing?.adhesion_paid && billing?.next_invoice_date);
  const nextInvoiceCaption = useMemo(() => {
    if (!showNextInvoice || !billing) return "";
    if (isPostAdhesionThreeMonthsWindow(billing.adhesion_paid_at, billing.next_invoice_date)) {
      return "Prevista 3 meses após a adesão";
    }
    return "Renovação recorrente";
  }, [showNextInvoice, billing]);

  return (
    <DashboardShell>
      <div className="w-full space-y-5">
        {/* Clean unboxed page header */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-1">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Financeiro
            </h1>
            <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
              Assinatura, cobranças e contrato.
            </p>
          </div>

          <button
            type="button"
            onClick={() => loadBilling(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-foreground transition hover:bg-white/[0.09] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Atualizar
          </button>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
            {error}
          </div>
        )}

        {paymentConfirmed && (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300">
            <span className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="size-4" />
              Pagamento confirmado! Sua fatura foi atualizada.
            </span>
            <button
              type="button"
              onClick={() => setPaymentConfirmed(false)}
              className="text-emerald-300/80 hover:text-emerald-200 cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
          </div>
        )}

        {loading ? (
          <section className="rounded-2xl border border-border/60 bg-card p-6 sm:p-8">
            <div className="py-12 text-center text-sm text-muted-foreground">
              Carregando dados financeiros...
            </div>
          </section>
        ) : noBillingConfigured ? (
          <section className="rounded-2xl border border-border/60 bg-card p-6 sm:p-8">
            <div className="space-y-8">
              <div className="flex flex-col items-center justify-center py-6 text-center">
                <div className="mb-3 flex size-11 items-center justify-center rounded-xl bg-white/[0.05] text-muted-foreground">
                  <Receipt className="size-5" />
                </div>
                <h2 className="font-display text-lg font-bold text-foreground">
                  Nenhuma cobrança ativa
                </h2>
                <p className="mt-1 max-w-md text-xs text-muted-foreground">
                  Quando um plano ou fatura for lançado para sua conta, o resumo e as opções de
                  pagamento aparecerão aqui.
                </p>
              </div>

              <div className="border-t border-white/[0.06] pt-6">
                <CustomerContractsStrip />
              </div>
            </div>
          </section>
        ) : billing ? (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
            {/* Left Column: Single Unified Financial Card */}
            <section
              className={`lg:col-span-7 rounded-2xl border bg-card p-6 sm:p-8 shadow-[0_1px_0_0_rgba(255,255,255,0.03)_inset] ${
                isOverdueUnpaid ? "border-rose-500/30" : "border-white/[0.08]"
              }`}
            >
              {/* Section A: Header, Total Value & Included Item Names (no unit prices) */}
              {(() => {
                const { title: planTitle, reference: planRef } = parsePlanTitle(
                  activePlanName,
                  includedItemNames.length > 0,
                );
                const amountParts = splitCurrencyParts(
                  showMonthlyInstallment ? monthlyCents : activeAmountCents,
                );

                return (
                  <div className="space-y-6 pb-6 border-b border-white/[0.06]">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-medium uppercase tracking-[0.1em] text-muted-foreground/80">
                          <span>
                            {openInvoices.length > 1 ? "Fatura selecionada" : "Fatura atual"}
                          </span>
                          <span aria-hidden="true" className="text-white/20">
                            /
                          </span>
                          <span>{cycleLabel}</span>
                          {planRef && (
                            <>
                              <span aria-hidden="true" className="text-white/20">
                                /
                              </span>
                              <span className="font-mono tracking-normal text-muted-foreground">
                                {planRef}
                              </span>
                            </>
                          )}
                        </div>
                        <h2 className="mt-1.5 font-display text-xl font-semibold tracking-[-0.015em] text-foreground sm:text-2xl">
                          {planTitle}
                        </h2>
                      </div>
                      <InvoiceStatusBadge status={activeStatus} />
                    </div>

                    <div className="flex flex-wrap items-end justify-between gap-4">
                      <div>
                        <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground/75">
                          {showMonthlyInstallment ? "Valor mensal (12x)" : "Valor total"}
                        </span>
                        <div className="mt-2 flex items-baseline">
                          <span className="mr-1.5 font-sans text-lg font-medium text-muted-foreground sm:text-xl">
                            {amountParts.sign}
                            {amountParts.symbol}
                          </span>
                          <span className="font-sans text-4xl font-bold leading-none tracking-[-0.03em] text-foreground sm:text-[2.75rem]">
                            {amountParts.integer}
                          </span>
                          <span className="font-sans text-2xl font-semibold leading-none tracking-[-0.02em] text-muted-foreground/75 sm:text-[1.75rem]">
                            {amountParts.decimal}
                          </span>
                          {showMonthlyInstallment && (
                            <span className="ml-1.5 font-sans text-sm font-medium text-muted-foreground">
                              /mês
                            </span>
                          )}
                        </div>
                        {showMonthlyInstallment && (
                          <span className="mt-1.5 block text-xs text-muted-foreground">
                            Total anual: {formatCurrencyCents(activeAmountCents)}
                          </span>
                        )}
                      </div>

                      {!isPaid && canInstallment12x && (
                        <div className="inline-flex rounded-lg bg-white/[0.04] p-1 text-xs ring-1 ring-inset ring-white/[0.06]">
                          <button
                            type="button"
                            onClick={() => setUseInstallments(true)}
                            className={`rounded-md px-3 py-1.5 font-semibold transition cursor-pointer ${
                              useInstallments
                                ? "bg-primary text-primary-foreground"
                                : "text-muted-foreground hover:text-foreground"
                            }`}
                          >
                            12x no cartão
                          </button>
                          <button
                            type="button"
                            onClick={() => setUseInstallments(false)}
                            className={`rounded-md px-3 py-1.5 font-semibold transition cursor-pointer ${
                              !useInstallments
                                ? "bg-primary text-primary-foreground"
                                : "text-muted-foreground hover:text-foreground"
                            }`}
                          >
                            À vista
                          </button>
                        </div>
                      )}
                    </div>

                    {includedItemNames.length > 0 && (
                      <p className="text-xs text-muted-foreground">
                        Itens incluídos:{" "}
                        <span className="font-medium text-foreground/90">
                          {includedItemNames.join(" · ")}
                        </span>
                      </p>
                    )}
                  </div>
                );
              })()}

              {/* Section B: Flat Metadata Row (no inner cards; Next Invoice only when adhesion is paid) */}
              <div
                className={`grid grid-cols-2 gap-x-6 gap-y-4 py-6 ${
                  showNextInvoice ? "sm:grid-cols-4" : "sm:grid-cols-3"
                }`}
              >
                <div>
                  <span className="text-[11px] font-medium text-muted-foreground">
                    {isPaid
                      ? "Vencimento"
                      : isCard && !isOneTime
                        ? "Próximo vencimento"
                        : "Vencimento"}
                  </span>
                  <p className="mt-1 flex items-center gap-1.5 font-display text-sm font-bold text-foreground sm:text-base">
                    <Calendar className="size-3.5 text-muted-foreground" />
                    {formatDate(activeDueDate)}
                  </p>
                  {dueHint && (
                    <span
                      className={`mt-0.5 block text-[11px] font-medium ${
                        dueHint.tone === "emerald"
                          ? "text-emerald-400"
                          : dueHint.tone === "rose"
                            ? "text-rose-400"
                            : dueHint.tone === "amber"
                              ? "text-amber-400"
                              : "text-muted-foreground"
                      }`}
                    >
                      {dueHint.text}
                    </span>
                  )}
                </div>

                <div>
                  <span className="text-[11px] font-medium text-muted-foreground">
                    Forma de pagamento
                  </span>
                  <p className="mt-1 text-sm font-semibold text-foreground">
                    {isCard
                      ? `Cartão${activeCardBrand ? ` (${activeCardBrand})` : ""}${
                          activeCardLast4 ? ` •••• ${activeCardLast4}` : ""
                        }`
                      : activePaymentMethod === "pix"
                        ? "PIX"
                        : "Acerto Manual"}
                  </p>
                  <span className="mt-0.5 block text-[11px] text-muted-foreground">
                    {activeGateway === "manual" || activePaymentMethod === "manual"
                      ? "Acerto direto com o gestor"
                      : "Pagamento digital seguro"}
                  </span>
                </div>

                <div>
                  <span className="text-[11px] font-medium text-muted-foreground">
                    {activePaidAt ? "Último pagamento" : "Situação"}
                  </span>
                  <p className="mt-1 text-sm font-semibold text-foreground">
                    {activePaidAt
                      ? formatDate(activePaidAt)
                      : isPaid
                        ? "Quitada"
                        : isOverdueUnpaid
                          ? "Pendente em atraso"
                          : "Aguardando pagamento"}
                  </p>
                  <span className="mt-0.5 block text-[11px] text-muted-foreground">
                    {isPaid
                      ? "Assinatura regularizada"
                      : isCard && isYearly
                        ? "Renovação anual"
                        : "Confirmação automática"}
                  </span>
                </div>

                {showNextInvoice && (
                  <div>
                    <span className="text-[11px] font-medium text-muted-foreground">
                      Próxima fatura
                    </span>
                    <p className="mt-1 flex items-center gap-1.5 font-display text-sm font-bold text-foreground sm:text-base">
                      <Calendar className="size-3.5 text-muted-foreground" />
                      {formatDate(billing.next_invoice_date)}
                    </p>
                    <span className="mt-0.5 block text-[11px] text-muted-foreground">
                      {nextInvoiceCaption}
                    </span>
                  </div>
                )}
              </div>

              {/* Section C: Payment Options (monochrome PIX with official logo, rounded-lg buttons) */}
              <div className="border-t border-white/[0.06] py-6">
                {isPaid ? (
                  <div className="flex items-center gap-2.5 text-xs text-emerald-400">
                    <CheckCircle2 className="size-4 shrink-0" />
                    <span>
                      Esta fatura está quitada. Obrigado por manter sua assinatura em dia.
                    </span>
                  </div>
                ) : (
                  <div className="space-y-5">
                    {manualOnly ? (
                      <p className="text-xs text-muted-foreground">
                        Esta cobrança está configurada para acerto manual. Caso já tenha pago,
                        solicite a baixa ao seu gerente.
                      </p>
                    ) : !canPayAmount ? (
                      <p className="text-xs text-muted-foreground">
                        Aguardando definição do valor da cobrança pelo gerente.
                      </p>
                    ) : !pixReady && !cardReady ? (
                      <p className="text-xs text-muted-foreground">
                        O pagamento online está temporariamente indisponível. Entre em contato com o
                        suporte ou seu gerente.
                      </p>
                    ) : (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-4">
                          <div>
                            <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                              Opções de pagamento
                            </h3>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              Pague instantaneamente via{" "}
                              <span className="font-medium text-foreground">PIX</span> ou com{" "}
                              <span className="font-medium text-foreground">Cartão de Crédito</span>.
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2.5">
                            {pixReady && (
                              <button
                                type="button"
                                disabled={payingMethod !== null}
                                onClick={() => void handleCheckout("pix")}
                                className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/[0.06] px-4 py-2.5 text-xs font-semibold text-foreground transition hover:border-white/25 hover:bg-white/[0.11] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                              >
                                <PixIcon className="size-4 shrink-0 text-foreground" />
                                {payingMethod === "pix"
                                  ? "Gerando PIX..."
                                  : activePixCode || activePixQr
                                    ? "Gerar novo PIX"
                                    : "Pagar com PIX"}
                              </button>
                            )}
                            {cardReady && (
                              <button
                                type="button"
                                disabled={payingMethod !== null}
                                onClick={handleCardButtonClick}
                                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                              >
                                <CreditCard className="size-4 shrink-0" />
                                {payingMethod === "card"
                                  ? "Iniciando..."
                                  : "Pagar com Cartão"}
                                {isInfinitePayCard && !transparentCardEnabled && (
                                  <ExternalLink className="size-3.5 shrink-0 opacity-80" />
                                )}
                              </button>
                            )}
                          </div>
                        </div>

                        {cardReady && isInfinitePayCard && !transparentCardEnabled && (
                          <InfinitePayCardNotice allowInstallments={canInstallment12x} />
                        )}

                        {/* Monochrome PIX QR Code Panel */}
                        {(activePixQr || activePixCode) && (
                          <div className="rounded-xl bg-white/[0.03] p-5">
                            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                                <PixIcon className="size-4 text-foreground" />
                                <span>PIX Instantâneo — QR Code</span>
                              </div>
                              {pixRemainingSec !== null && (
                                <span className="font-mono text-[11px] text-muted-foreground">
                                  {pixRemainingSec > 0
                                    ? `Expira em ${Math.floor(pixRemainingSec / 60)}m ${String(
                                        pixRemainingSec % 60,
                                      ).padStart(2, "0")}s`
                                    : "Código expirado — gere um novo acima"}
                                </span>
                              )}
                            </div>

                            <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
                              {activePixQr && (
                                <div className="shrink-0 rounded-lg bg-white p-3">
                                  <img
                                    src={normalizeQrDataUrl(activePixQr)}
                                    alt="QR Code PIX"
                                    className="size-40 object-contain"
                                  />
                                </div>
                              )}

                              <div className="flex w-full flex-1 flex-col gap-2.5">
                                {activePixCode && (
                                  <>
                                    <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                      PIX Copia e Cola
                                    </label>
                                    <textarea
                                      readOnly
                                      rows={3}
                                      value={activePixCode}
                                      className="w-full rounded-lg border border-white/10 bg-background/80 p-2.5 font-mono text-[11px] text-foreground focus:outline-none"
                                    />
                                    <div className="flex flex-wrap items-center gap-2">
                                      <button
                                        type="button"
                                        onClick={handleCopyPix}
                                        className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-foreground px-4 py-2 text-xs font-semibold text-background transition hover:bg-foreground/90 cursor-pointer"
                                      >
                                        {copied ? (
                                          <Check className="size-3.5" />
                                        ) : (
                                          <Copy className="size-3.5" />
                                        )}
                                        {copied ? "Código copiado!" : "Copiar código PIX"}
                                      </button>
                                    </div>
                                  </>
                                )}
                                <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                                  <RefreshCw className="size-3 animate-spin" />
                                  Aguardando confirmação automática após o pagamento no seu banco...
                                </p>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Card Hosted Checkout Link */}
                        {activeCardLink && (
                          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.05] px-4 py-3 text-xs text-foreground">
                            <span className="flex flex-wrap items-center gap-2 font-medium">
                              <ShieldCheck className="size-4 shrink-0 text-emerald-400" />
                              <span>
                                {isInfinitePayCard
                                  ? "Checkout seguro gerado."
                                  : "Página de pagamento segura gerada."}
                              </span>
                              {isInfinitePayCard && <InfinitePayBadge />}
                            </span>
                            <a
                              href={activeCardLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-emerald-300 underline decoration-emerald-400/50 underline-offset-4 hover:text-emerald-200"
                            >
                              Abrir página externa <ExternalLink className="size-3" />
                            </a>
                          </div>
                        )}
                      </>
                    )}

                    {checkoutError && (
                      <p className="rounded-lg bg-rose-500/10 px-3 py-2 text-xs text-rose-400">
                        {checkoutError}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Section D: Integrated Secure Contract Section */}
              <div className="border-t border-white/[0.06] pt-6">
                <CustomerContractsStrip />
              </div>
            </section>

            {/* Right Column: Invoice History */}
            <aside className="lg:col-span-5 rounded-2xl border border-border/60 bg-card p-6 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold text-foreground">
                    Histórico de faturas
                  </h3>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {openInvoices.length > 0
                      ? "Clique em uma fatura em aberto para pagar."
                      : "Acompanhe seus lançamentos e quitações."}
                  </p>
                </div>
                <span className="text-[11px] font-medium text-muted-foreground">
                  {historyList.length}{" "}
                  {historyList.length === 1 ? "fatura" : "faturas"}
                </span>
              </div>

              {historyList.length === 0 ? (
                <p className="py-4 text-xs text-muted-foreground">
                  Nenhum pagamento registrado até o momento.
                </p>
              ) : (
                <div className="divide-y divide-white/[0.05] text-xs">
                  {historyList.slice(0, 10).map((inv) => {
                    const effStatus = getEffectiveInvoiceStatus(inv);
                    const isInvPaid = effStatus === "paid";
                    const isInvInstallment =
                      inv.billing_cycle === "yearly" &&
                      (Boolean(inv.allow_installments) || inv.installments === 12);
                    const installmentCents = isInvInstallment
                      ? Math.round(inv.amount_cents / 12)
                      : inv.amount_cents;
                    const isSelectable =
                      !isInvPaid && (effStatus === "pending" || effStatus === "overdue");
                    const isSelected = activeInvoice?.id === inv.id;

                    return (
                      <button
                        key={inv.id}
                        type="button"
                        disabled={!isSelectable}
                        onClick={() => {
                          if (isSelectable) {
                            setSelectedInvoiceId(inv.id);
                            setCheckoutError("");
                          }
                        }}
                        className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-3 text-left transition ${
                          isSelected && isSelectable
                            ? "bg-white/[0.05]"
                            : isSelectable
                              ? "hover:bg-white/[0.03] cursor-pointer"
                              : "cursor-default"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate font-semibold text-foreground">
                              {inv.plan_name}
                            </span>
                            {isSelected && isSelectable && (
                              <span className="rounded bg-white/[0.09] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-foreground">
                                Selecionada
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-[11px] text-muted-foreground">
                            {isInvPaid && inv.paid_at
                              ? `Pago em ${formatDate(inv.paid_at)} • Venc. ${formatDate(inv.due_date)}`
                              : `Venc. ${formatDate(inv.due_date)}`}
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <span className="font-mono font-semibold tabular-nums text-foreground">
                            {isInvInstallment
                              ? `${formatCurrencyCents(installmentCents)}/mês`
                              : formatCurrencyCents(inv.amount_cents)}
                          </span>
                          <InvoiceStatusBadge status={effStatus} />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </aside>
          </div>
        ) : null}
      </div>

      {/* 3D Credit Card Modal */}
      {showCardModal && billing && (
        <CreditCard3DForm
          amountCents={activeAmountCents}
          amountLabel={
            showMonthlyInstallment
              ? `12x de ${formatCurrencyCents(monthlyCents)}`
              : formatCurrencyCents(activeAmountCents)
          }
          planLabel={`${activePlanName} (${cycleLabel})`}
          sdkConfig={billing.card_sdk}
          defaultEmail={profileContact.email}
          defaultPhone={profileContact.phone}
          submitting={payingMethod === "card"}
          onClose={() => setShowCardModal(false)}
          onProceedToCheckout={async (card) => {
            await handleCheckout("card", {
              card,
              installments: showMonthlyInstallment ? 12 : 1,
            });
            setShowCardModal(false);
          }}
          onFallbackHostedCheckout={async () => {
            setShowCardModal(false);
            await handleCheckout("card", {
              installments: showMonthlyInstallment ? 12 : 1,
            });
          }}
        />
      )}
    </DashboardShell>
  );
}
