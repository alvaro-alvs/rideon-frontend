"use client";

import { useMemo, useState } from "react";

import { formatCurrencyCents } from "@/lib/financial-format";
import type {
  ComplianceStatus,
  ManagerCustomersBillingResponse,
  OnboardingPortfolioResponse,
  OnboardingStatus,
  StageChargeView,
} from "@/lib/types/financial";

export type RevenuePeriodFilter =
  | "current_month"
  | "last_month"
  | "last_30d"
  | "all";

const PERIOD_OPTIONS: { id: RevenuePeriodFilter; label: string }[] = [
  { id: "current_month", label: "Este mês" },
  { id: "last_month", label: "Mês anterior" },
  { id: "last_30d", label: "30 dias" },
  { id: "all", label: "Tudo" },
];

const MONTH_SHORT_PT = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
];

function parseValidDate(iso?: string): Date | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

function toDayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function toMonthKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function buildSmoothLinePath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const dx = (p1.x - p0.x) * 0.4;
    d += ` C ${(p0.x + dx).toFixed(1)} ${p0.y.toFixed(1)}, ${(p1.x - dx).toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

function buildSmoothAreaPath(
  points: { x: number; y: number }[],
  baselineY: number,
): string {
  if (points.length === 0) return "";
  const line = buildSmoothLinePath(points);
  const first = points[0];
  const last = points[points.length - 1];
  return `${line} L ${last.x.toFixed(1)} ${baselineY.toFixed(1)} L ${first.x.toFixed(1)} ${baselineY.toFixed(1)} Z`;
}

interface RevenueBucket {
  key: string;
  tickLabel: string;
  fullLabel: string;
  paidCents: number;
  openCents: number;
}

interface AdhesionInsightsProps {
  portfolio: OnboardingPortfolioResponse | null;
  statusFilter: "all" | OnboardingStatus;
  onStatusFilterChange: (status: "all" | OnboardingStatus) => void;
}

export function AdhesionInsights({
  portfolio,
  statusFilter,
  onStatusFilterChange,
}: AdhesionInsightsProps) {
  const [period, setPeriod] = useState<RevenuePeriodFilter>("all");
  const [chartMode, setChartMode] = useState<"cumulative" | "daily">(
    "cumulative",
  );
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const totalCustomers = portfolio?.total_customers ?? 0;
  const allReady = portfolio?.all_ready ?? 0;
  const awaitingPayment = portfolio?.awaiting_payment ?? 0;
  const inProgress = portfolio?.in_progress ?? 0;
  const notStarted = portfolio?.not_started ?? 0;
  const portfolioApprovedCents = portfolio?.approved_revenue_cents ?? 0;
  const portfolioPendingCents = portfolio?.pending_revenue_cents ?? 0;
  const mrrCents = portfolio?.recurring_monthly_cents ?? 0;

  const readyPct =
    totalCustomers > 0 ? Math.round((allReady / totalCustomers) * 100) : 0;

  // Deduplicate all charges across customers' onboarding timelines
  const allCharges = useMemo(() => {
    const seen = new Set<string>();
    const list: StageChargeView[] = [];
    for (const c of portfolio?.customers ?? []) {
      for (const step of c.timeline ?? []) {
        for (const ch of step.charges ?? []) {
          if (!ch.invoice_id || seen.has(ch.invoice_id)) continue;
          seen.add(ch.invoice_id);
          list.push(ch);
        }
      }
    }
    return list;
  }, [portfolio]);

  // Build period buckets and filtered KPI totals
  const {
    buckets,
    periodLabel,
    periodPaidCents,
    periodOpenCents,
    paidCount,
    openCount,
  } = useMemo(() => {
    const now = new Date();
    const todayEnd = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      23,
      59,
      59,
      999,
    );

    let start: Date | null = null;
    let end: Date | null = null;
    let label = "";

    if (period === "current_month") {
      start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
      label = `${MONTH_SHORT_PT[now.getMonth()]}/${now.getFullYear()}`;
    } else if (period === "last_month") {
      start = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
      end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      label = `${MONTH_SHORT_PT[start.getMonth()]}/${start.getFullYear()}`;
    } else if (period === "last_30d") {
      start = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - 29,
        0,
        0,
        0,
        0,
      );
      end = todayEnd;
      label = "Últimos 30 dias";
    } else {
      label = "Todo o período";
    }

    const bucketMap = new Map<string, RevenueBucket>();
    const orderedBuckets: RevenueBucket[] = [];

    if (period === "all") {
      // Group by month across all charges (minimum last 6 months for a clean curve)
      const chargeDates: Date[] = [];
      for (const ch of allCharges) {
        if (ch.status === "cancelled") continue;
        const d =
          ch.status === "paid"
            ? parseValidDate(ch.paid_at || ch.due_date || ch.created_at)
            : parseValidDate(ch.due_date || ch.created_at);
        if (d) chargeDates.push(d);
      }

      const minMonth = new Date(now.getFullYear(), now.getMonth() - 5, 1);
      let earliest = minMonth;
      for (const d of chargeDates) {
        const mStart = new Date(d.getFullYear(), d.getMonth(), 1);
        if (mStart < earliest) earliest = mStart;
      }

      const cursor = new Date(earliest.getFullYear(), earliest.getMonth(), 1);
      const limit = new Date(now.getFullYear(), now.getMonth(), 1);
      while (cursor <= limit) {
        const k = toMonthKey(cursor);
        const mShort = MONTH_SHORT_PT[cursor.getMonth()];
        const yy = String(cursor.getFullYear()).slice(-2);
        const bucket: RevenueBucket = {
          key: k,
          tickLabel: `${mShort}/${yy}`,
          fullLabel: `${mShort} de ${cursor.getFullYear()}`,
          paidCents: 0,
          openCents: 0,
        };
        bucketMap.set(k, bucket);
        orderedBuckets.push(bucket);
        cursor.setMonth(cursor.getMonth() + 1);
      }
    } else if (start && end) {
      const cursor = new Date(
        start.getFullYear(),
        start.getMonth(),
        start.getDate(),
      );
      const endDay = new Date(end.getFullYear(), end.getMonth(), end.getDate());
      while (cursor <= endDay) {
        const k = toDayKey(cursor);
        const dd = String(cursor.getDate()).padStart(2, "0");
        const mm = String(cursor.getMonth() + 1).padStart(2, "0");
        const bucket: RevenueBucket = {
          key: k,
          tickLabel: period === "last_30d" ? `${dd}/${mm}` : dd,
          fullLabel: `${dd}/${mm}/${cursor.getFullYear()}`,
          paidCents: 0,
          openCents: 0,
        };
        bucketMap.set(k, bucket);
        orderedBuckets.push(bucket);
        cursor.setDate(cursor.getDate() + 1);
      }
    }

    let paidSum = 0;
    let openSum = 0;
    let pCount = 0;
    let oCount = 0;

    for (const ch of allCharges) {
      if (ch.status === "cancelled") continue;

      if (ch.status === "paid") {
        const d = parseValidDate(ch.paid_at || ch.due_date || ch.created_at);
        if (!d) continue;
        if (start && end && (d < start || d > end)) continue;
        paidSum += ch.amount_cents || 0;
        pCount++;
        const k = period === "all" ? toMonthKey(d) : toDayKey(d);
        const b = bucketMap.get(k);
        if (b) b.paidCents += ch.amount_cents || 0;
      } else if (ch.status === "pending" || ch.status === "overdue") {
        const d = parseValidDate(ch.due_date || ch.created_at);
        if (!d) continue;
        if (start && end && (d < start || d > end)) continue;
        openSum += ch.amount_cents || 0;
        oCount++;
        const k = period === "all" ? toMonthKey(d) : toDayKey(d);
        const b = bucketMap.get(k);
        if (b) b.openCents += ch.amount_cents || 0;
      }
    }

    return {
      buckets: orderedBuckets,
      periodLabel: label,
      periodPaidCents: period === "all" ? portfolioApprovedCents : paidSum,
      periodOpenCents: period === "all" ? portfolioPendingCents : openSum,
      paidCount: pCount,
      openCount: oCount,
    };
  }, [
    allCharges,
    period,
    portfolioApprovedCents,
    portfolioPendingCents,
  ]);

  const activeSeries = useMemo(() => {
    const result: {
      label: string;
      fullLabel: string;
      primary: number;
      secondary: number;
      formattedPrimary: string;
      formattedSecondary: string;
    }[] = [];
    let accPaid = 0;
    let accOpen = 0;
    for (const b of buckets) {
      accPaid += b.paidCents;
      accOpen += b.openCents;
      const primary = chartMode === "cumulative" ? accPaid : b.paidCents;
      const secondary = chartMode === "cumulative" ? accOpen : b.openCents;
      result.push({
        label: b.tickLabel,
        fullLabel: b.fullLabel,
        primary,
        secondary,
        formattedPrimary: formatCurrencyCents(primary),
        formattedSecondary:
          secondary > 0
            ? `${formatCurrencyCents(secondary)} em aberto`
            : "Sem pendências",
      });
    }
    return result;
  }, [buckets, chartMode]);

  const svgWidth = 560;
  const svgHeight = 168;
  const padX = 20;
  const padTop = 18;
  const baselineY = svgHeight - 26;
  const plotHeight = baselineY - padTop;

  const { primaryPoints, secondaryPoints, maxVal } = useMemo(() => {
    const peak = Math.max(
      100,
      ...activeSeries.map((d) => Math.max(d.primary, d.secondary)),
    );
    const stepX =
      activeSeries.length > 1
        ? (svgWidth - padX * 2) / (activeSeries.length - 1)
        : 0;

    const pPts = activeSeries.map((d, idx) => ({
      x: padX + idx * stepX,
      y: baselineY - (d.primary / peak) * plotHeight,
    }));
    const sPts = activeSeries.map((d, idx) => ({
      x: padX + idx * stepX,
      y: baselineY - (d.secondary / peak) * plotHeight,
    }));

    return { primaryPoints: pPts, secondaryPoints: sPts, maxVal: peak };
  }, [activeSeries, baselineY, plotHeight]);

  const primaryLine = useMemo(
    () => buildSmoothLinePath(primaryPoints),
    [primaryPoints],
  );
  const primaryArea = useMemo(
    () => buildSmoothAreaPath(primaryPoints, baselineY),
    [primaryPoints, baselineY],
  );
  const secondaryLine = useMemo(
    () => buildSmoothLinePath(secondaryPoints),
    [secondaryPoints],
  );

  // Pick evenly spaced tick indices so X-axis stays clean
  const tickIndices = useMemo(() => {
    const n = activeSeries.length;
    if (n <= 8) return new Set(activeSeries.map((_, i) => i));
    const set = new Set<number>([0, n - 1]);
    const step = Math.max(1, Math.floor((n - 1) / 5));
    for (let i = step; i < n - 1; i += step) {
      if (n - 1 - i >= Math.ceil(step / 2)) set.add(i);
    }
    return set;
  }, [activeSeries]);

  const donutSegments = useMemo(() => {
    const items: {
      id: OnboardingStatus;
      label: string;
      count: number;
      color: string;
      dotClass: string;
    }[] = [
      {
        id: "all_ready",
        label: "Tudo pronto",
        count: allReady,
        color: "#34d399",
        dotClass: "bg-emerald-400",
      },
      {
        id: "awaiting_payment",
        label: "Aguardando pgto",
        count: awaitingPayment,
        color: "#fbbf24",
        dotClass: "bg-amber-400",
      },
      {
        id: "in_progress",
        label: "Em adesão",
        count: inProgress,
        color: "#38bdf8",
        dotClass: "bg-sky-400",
      },
      {
        id: "not_started",
        label: "Não iniciados",
        count: notStarted,
        color: "rgba(255,255,255,0.16)",
        dotClass: "bg-white/25",
      },
    ];

    const r = 40;
    const circumference = 2 * Math.PI * r;
    const nonZero = items.filter((i) => i.count > 0).length;
    const gap = nonZero > 1 ? 5 : 0;
    let offset = 0;

    return {
      r,
      circumference,
      arcs: items.map((item) => {
        const fraction = totalCustomers > 0 ? item.count / totalCustomers : 0;
        const rawLen = fraction * circumference;
        const dashLen = item.count > 0 ? Math.max(2, rawLen - gap) : 0;
        const dashOffset = -offset;
        offset += rawLen;
        return {
          ...item,
          dashArray: `${dashLen} ${circumference}`,
          dashOffset,
        };
      }),
    };
  }, [allReady, awaitingPayment, inProgress, notStarted, totalCustomers]);

  const totalRevFlow = periodPaidCents + periodOpenCents;
  const approvedFlowPct =
    totalRevFlow > 0 ? Math.round((periodPaidCents / totalRevFlow) * 100) : 0;

  const activePoint =
    hoveredIdx !== null && activeSeries[hoveredIdx]
      ? activeSeries[hoveredIdx]
      : null;

  const toggleFilter = (target: OnboardingStatus) => {
    onStatusFilterChange(statusFilter === target ? "all" : target);
  };

  return (
    <div className="space-y-4">
      {/* Unified Dashboard Toolbar with Period Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-foreground">
            Visão Geral
          </span>
          <span className="rounded-full bg-white/[0.04] px-2.5 py-0.5 text-[11px] text-muted-foreground">
            {periodLabel}
          </span>
        </div>

        <div
          role="group"
          aria-label="Filtro de período"
          className="inline-flex flex-wrap items-center gap-0.5 rounded-xl bg-background/60 p-0.5 text-[11px]"
        >
          {PERIOD_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setHoveredIdx(null);
                setPeriod(opt.id);
              }}
              className={`rounded-lg px-2.5 py-1 font-medium transition cursor-pointer ${
                period === opt.id
                  ? "bg-white/[0.1] text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Clean Minimal KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => toggleFilter("all_ready")}
          className={`group rounded-2xl px-4 py-3.5 text-left transition-all cursor-pointer ${
            statusFilter === "all_ready"
              ? "bg-emerald-500/12"
              : "bg-white/[0.025] hover:bg-white/[0.045]"
          }`}
        >
          <span className="text-[11px] font-medium text-muted-foreground">
            Faturamento Bruto
          </span>
          <p className="mt-1 font-display text-xl font-bold tabular-nums text-emerald-400 sm:text-2xl">
            {formatCurrencyCents(periodPaidCents)}
          </p>
          <span className="mt-0.5 block text-[11px] text-muted-foreground/80">
            {period === "all"
              ? `${allReady} de ${totalCustomers} prontos`
              : `${paidCount} ${paidCount === 1 ? "pagamento" : "pagamentos"}`}
          </span>
        </button>

        <button
          type="button"
          onClick={() => toggleFilter("awaiting_payment")}
          className={`group rounded-2xl px-4 py-3.5 text-left transition-all cursor-pointer ${
            statusFilter === "awaiting_payment"
              ? "bg-amber-500/12"
              : "bg-white/[0.025] hover:bg-white/[0.045]"
          }`}
        >
          <span className="text-[11px] font-medium text-muted-foreground">
            Em Aberto
          </span>
          <p className="mt-1 font-display text-xl font-bold tabular-nums text-amber-400 sm:text-2xl">
            {formatCurrencyCents(periodOpenCents)}
          </p>
          <span className="mt-0.5 block text-[11px] text-muted-foreground/80">
            {period === "all"
              ? `${awaitingPayment} aguardando pgto`
              : `${openCount} ${openCount === 1 ? "cobrança" : "cobranças"}`}
          </span>
        </button>

        <div className="rounded-2xl bg-white/[0.025] px-4 py-3.5">
          <span className="text-[11px] font-medium text-muted-foreground">
            Recorrência M2M
          </span>
          <p className="mt-1 font-display text-xl font-bold tabular-nums text-sky-400 sm:text-2xl">
            {formatCurrencyCents(mrrCents)}
            <span className="ml-1 font-sans text-xs font-normal text-muted-foreground">
              /mês
            </span>
          </p>
          <span className="mt-0.5 block text-[11px] text-muted-foreground/80">
            Planos ativos na frota
          </span>
        </div>

        <button
          type="button"
          onClick={() => onStatusFilterChange("all")}
          className={`rounded-2xl px-4 py-3.5 text-left transition-all cursor-pointer ${
            statusFilter === "all"
              ? "bg-white/[0.045]"
              : "bg-white/[0.025] hover:bg-white/[0.045]"
          }`}
        >
          <span className="text-[11px] font-medium text-muted-foreground">
            Taxa de Conclusão
          </span>
          <div className="mt-1 flex items-baseline gap-2">
            <p className="font-display text-xl font-bold tabular-nums text-foreground sm:text-2xl">
              {readyPct}%
            </p>
            <span className="text-[11px] text-muted-foreground">
              ({totalCustomers} clientes)
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
              style={{ width: `${readyPct}%` }}
            />
          </div>
        </button>
      </div>

      {/* Unified Charts Surface */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Monthly Billing Evolution Chart */}
        <div className="flex flex-col justify-between rounded-2xl bg-white/[0.02] p-5 lg:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-xs font-semibold text-foreground">
                {period === "all"
                  ? "Faturamento Bruto ao Longo do Tempo"
                  : "Faturamento Bruto no Período"}
              </h3>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {activePoint ? (
                  <span>
                    <strong className="text-foreground">
                      {activePoint.fullLabel}:
                    </strong>{" "}
                    <span className="text-emerald-400">
                      {activePoint.formattedPrimary}
                    </span>{" "}
                    • {activePoint.formattedSecondary}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-3">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-1.5 rounded-full bg-emerald-400" />
                      Faturamento bruto
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-1.5 rounded-full bg-amber-400/70" />
                      Em aberto
                    </span>
                  </span>
                )}
              </p>
            </div>

            <div className="inline-flex rounded-xl bg-background/60 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  setHoveredIdx(null);
                  setChartMode("cumulative");
                }}
                className={`rounded-lg px-2.5 py-1 font-medium transition cursor-pointer ${
                  chartMode === "cumulative"
                    ? "bg-white/[0.09] text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Acumulado
              </button>
              <button
                type="button"
                onClick={() => {
                  setHoveredIdx(null);
                  setChartMode("daily");
                }}
                className={`rounded-lg px-2.5 py-1 font-medium transition cursor-pointer ${
                  chartMode === "daily"
                    ? "bg-white/[0.09] text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {period === "all" ? "Mensal" : "Diário"}
              </button>
            </div>
          </div>

          <div className="mt-3 w-full">
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="h-44 w-full overflow-visible select-none"
              role="img"
              aria-label="Gráfico de faturamento bruto no período"
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <defs>
                <linearGradient
                  id="billingPrimaryFill"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor="#34d399" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#34d399" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Subtle horizontal reference lines */}
              {[0.5, 1].map((ratio) => {
                const y = baselineY - ratio * plotHeight;
                return (
                  <g key={ratio}>
                    <line
                      x1={padX}
                      y1={y}
                      x2={svgWidth - padX}
                      y2={y}
                      stroke="rgba(255,255,255,0.04)"
                      strokeWidth="1"
                    />
                    <text
                      x={padX}
                      y={y - 4}
                      className="fill-muted-foreground/50 text-[9px] tabular-nums"
                    >
                      {formatCurrencyCents(Math.round(maxVal * ratio))}
                    </text>
                  </g>
                );
              })}

              {/* Baseline */}
              <line
                x1={padX}
                y1={baselineY}
                x2={svgWidth - padX}
                y2={baselineY}
                stroke="rgba(255,255,255,0.07)"
                strokeWidth="1"
              />

              {/* Secondary pending curve */}
              {secondaryLine && (
                <path
                  d={secondaryLine}
                  fill="none"
                  stroke="#fbbf24"
                  strokeOpacity="0.4"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                  strokeLinecap="round"
                />
              )}

              {/* Primary revenue area & curve */}
              {primaryArea && (
                <path d={primaryArea} fill="url(#billingPrimaryFill)" />
              )}
              {primaryLine && (
                <path
                  d={primaryLine}
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="2.25"
                  strokeLinecap="round"
                />
              )}

              {/* Interactive hover columns & ticks */}
              {primaryPoints.map((pt, idx) => {
                const isHovered = hoveredIdx === idx;
                const item = activeSeries[idx];
                const colWidth =
                  activeSeries.length > 0
                    ? (svgWidth - padX * 2) / activeSeries.length
                    : svgWidth;
                const showTick = tickIndices.has(idx);
                const hasActivity =
                  chartMode === "daily" &&
                  (item.primary > 0 || item.secondary > 0);

                return (
                  <g
                    key={item.fullLabel}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIdx(idx)}
                  >
                    <rect
                      x={pt.x - colWidth / 2}
                      y={0}
                      width={Math.max(colWidth, 10)}
                      height={svgHeight}
                      fill="transparent"
                    />
                    {isHovered && (
                      <>
                        <line
                          x1={pt.x}
                          y1={padTop - 4}
                          x2={pt.x}
                          y2={baselineY}
                          stroke="rgba(255,255,255,0.12)"
                          strokeWidth="1"
                        />
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r="8"
                          fill="#34d399"
                          fillOpacity="0.18"
                        />
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r="4"
                          fill="#131316"
                          stroke="#34d399"
                          strokeWidth="2"
                        />
                      </>
                    )}
                    {!isHovered && hasActivity && (
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r="2.5"
                        fill="#131316"
                        stroke="#34d399"
                        strokeWidth="1.8"
                      />
                    )}
                    {showTick && (
                      <text
                        x={pt.x}
                        y={svgHeight - 7}
                        textAnchor="middle"
                        className={`text-[10px] tabular-nums transition-colors ${
                          isHovered
                            ? "fill-foreground font-semibold"
                            : "fill-muted-foreground/80"
                        }`}
                      >
                        {item.label}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Clean Portfolio Distribution Panel */}
        <div className="flex flex-col justify-between rounded-2xl bg-white/[0.02] p-5 lg:col-span-4">
          <div>
            <h3 className="text-xs font-semibold text-foreground">
              Carteira de Clientes
            </h3>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Filtre a gestão abaixo por status
            </p>
          </div>

          <div className="my-3 flex items-center gap-4">
            <div className="relative flex size-24 shrink-0 items-center justify-center">
              <svg
                viewBox="0 0 100 100"
                className="size-full -rotate-90 overflow-visible"
                role="img"
                aria-label="Distribuição por status de adesão"
              >
                <circle
                  cx="50"
                  cy="50"
                  r={donutSegments.r}
                  fill="none"
                  stroke="rgba(255,255,255,0.05)"
                  strokeWidth="8"
                />
                {donutSegments.arcs.map((arc) =>
                  arc.count > 0 ? (
                    <circle
                      key={arc.id}
                      cx="50"
                      cy="50"
                      r={donutSegments.r}
                      fill="none"
                      stroke={arc.color}
                      strokeWidth={statusFilter === arc.id ? "10" : "8"}
                      strokeDasharray={arc.dashArray}
                      strokeDashoffset={arc.dashOffset}
                      strokeLinecap="round"
                      className="cursor-pointer transition-all duration-500"
                      onClick={() => toggleFilter(arc.id)}
                    />
                  ) : null,
                )}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-display text-base font-bold tabular-nums text-foreground">
                  {readyPct}%
                </span>
                <span className="text-[9px] uppercase tracking-wider text-muted-foreground">
                  prontos
                </span>
              </div>
            </div>

            <div className="flex-1 space-y-1">
              {donutSegments.arcs.map((seg) => {
                const active = statusFilter === seg.id;
                return (
                  <button
                    key={seg.id}
                    type="button"
                    onClick={() => toggleFilter(seg.id)}
                    className={`flex w-full items-center justify-between rounded-lg px-2 py-1 text-left text-xs transition cursor-pointer ${
                      active
                        ? "bg-white/[0.08] text-foreground"
                        : "text-muted-foreground hover:bg-white/[0.04] hover:text-foreground"
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span
                        className={`size-2 shrink-0 rounded-full ${seg.dotClass}`}
                      />
                      <span className="truncate text-[11px]">{seg.label}</span>
                    </span>
                    <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
                      {seg.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-muted-foreground">
                Realizado{" "}
                <strong className="font-mono text-emerald-400">
                  {approvedFlowPct}%
                </strong>
              </span>
              <span className="font-mono text-muted-foreground">
                {formatCurrencyCents(periodPaidCents)} /{" "}
                {formatCurrencyCents(totalRevFlow)}
              </span>
            </div>
            <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="h-full rounded-full bg-emerald-400 transition-all duration-500"
                style={{ width: `${approvedFlowPct}%` }}
              />
              {periodOpenCents > 0 && (
                <div
                  className="h-full bg-amber-400/80 transition-all duration-500"
                  style={{ width: `${100 - approvedFlowPct}%` }}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface ComplianceInsightsProps {
  data: ManagerCustomersBillingResponse | null;
  statusFilter: "all" | ComplianceStatus;
  onStatusFilterChange: (status: "all" | ComplianceStatus) => void;
}

export function ComplianceInsights({
  data,
  statusFilter,
  onStatusFilterChange,
}: ComplianceInsightsProps) {
  const total = data?.total ?? 0;
  const compliant = data?.compliant ?? 0;
  const overdue = data?.overdue ?? 0;
  const pending =
    data?.pending ?? Math.max(0, total - compliant - overdue);

  const recurringEstimateCents = useMemo(() => {
    return (data?.customers ?? []).reduce((acc, c) => {
      if (c.registration_status !== "active") return acc;
      if (c.billing_cycle === "monthly") return acc + (c.amount_cents || 0);
      if (c.billing_cycle === "yearly")
        return acc + Math.round((c.amount_cents || 0) / 12);
      return acc;
    }, 0);
  }, [data]);

  const compliantPct = total > 0 ? Math.round((compliant / total) * 100) : 0;
  const pendingPct = total > 0 ? Math.round((pending / total) * 100) : 0;
  const overduePct =
    total > 0 ? Math.max(0, 100 - compliantPct - pendingPct) : 0;

  const toggle = (st: ComplianceStatus) => {
    onStatusFilterChange(statusFilter === st ? "all" : st);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => onStatusFilterChange("all")}
          className={`rounded-2xl px-4 py-3.5 text-left transition cursor-pointer ${
            statusFilter === "all"
              ? "bg-white/[0.05]"
              : "bg-white/[0.025] hover:bg-white/[0.045]"
          }`}
        >
          <span className="text-[11px] font-medium text-muted-foreground">
            Clientes Atendidos
          </span>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-foreground">
            {total}
          </p>
          <span className="mt-0.5 block text-[11px] text-muted-foreground/80">
            {recurringEstimateCents > 0
              ? `${formatCurrencyCents(recurringEstimateCents)}/mês estimado`
              : "Base cadastrada"}
          </span>
        </button>

        <button
          type="button"
          onClick={() => toggle("compliant")}
          className={`rounded-2xl px-4 py-3.5 text-left transition cursor-pointer ${
            statusFilter === "compliant"
              ? "bg-emerald-500/12"
              : "bg-white/[0.025] hover:bg-white/[0.045]"
          }`}
        >
          <span className="text-[11px] font-medium text-muted-foreground">
            Adimplentes
          </span>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-emerald-400">
            {compliant}
          </p>
          <span className="mt-0.5 block text-[11px] text-muted-foreground/80">
            {compliantPct}% em dia
          </span>
        </button>

        <button
          type="button"
          onClick={() => toggle("pending")}
          className={`rounded-2xl px-4 py-3.5 text-left transition cursor-pointer ${
            statusFilter === "pending"
              ? "bg-amber-500/12"
              : "bg-white/[0.025] hover:bg-white/[0.045]"
          }`}
        >
          <span className="text-[11px] font-medium text-muted-foreground">
            Pendentes
          </span>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-amber-400">
            {pending}
          </p>
          <span className="mt-0.5 block text-[11px] text-muted-foreground/80">
            Aguardando ciclo
          </span>
        </button>

        <button
          type="button"
          onClick={() => toggle("overdue")}
          className={`rounded-2xl px-4 py-3.5 text-left transition cursor-pointer ${
            statusFilter === "overdue"
              ? "bg-rose-500/12"
              : "bg-white/[0.025] hover:bg-white/[0.045]"
          }`}
        >
          <span className="text-[11px] font-medium text-muted-foreground">
            Inadimplentes
          </span>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-rose-400">
            {overdue}
          </p>
          <span className="mt-0.5 block text-[11px] text-muted-foreground/80">
            Atenção prioritária
          </span>
        </button>
      </div>

      {/* Smooth Health Bar */}
      {total > 0 && (
        <div className="rounded-2xl bg-white/[0.02] px-5 py-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-foreground">
              Índice de Saúde das Mensalidades
            </span>
            <span className="font-mono text-muted-foreground">
              {compliantPct}% adimplência
            </span>
          </div>
          <div className="flex h-2 w-full gap-1 overflow-hidden rounded-full bg-white/[0.05]">
            {compliant > 0 && (
              <div
                className="h-full rounded-full bg-emerald-400 transition-all duration-500"
                style={{ width: `${compliantPct}%` }}
              />
            )}
            {pending > 0 && (
              <div
                className="h-full rounded-full bg-amber-400 transition-all duration-500"
                style={{ width: `${pendingPct}%` }}
              />
            )}
            {overdue > 0 && (
              <div
                className="h-full rounded-full bg-rose-400 transition-all duration-500"
                style={{ width: `${overduePct}%` }}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
