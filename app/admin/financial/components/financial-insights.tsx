"use client";

import { useMemo, useState } from "react";

import { formatCurrencyCents } from "@/lib/financial-format";
import type {
  AdhesionStageKey,
  ComplianceStatus,
  ManagerCustomersBillingResponse,
  OnboardingPortfolioResponse,
  OnboardingStatus,
} from "@/lib/types/financial";

function buildSmoothLinePath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const dx = (p1.x - p0.x) * 0.45;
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

const STAGE_META: { key: AdhesionStageKey; shortLabel: string }[] = [
  { key: "tracker_equipment", shortLabel: "Rastreador" },
  { key: "installation_labor", shortLabel: "Instalação" },
  { key: "m2m_data_plan", shortLabel: "Plano M2M" },
  { key: "all_ready", shortLabel: "Pronto" },
];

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
  const [chartMode, setChartMode] = useState<"funnel" | "revenue">("funnel");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const totalCustomers = portfolio?.total_customers ?? 0;
  const allReady = portfolio?.all_ready ?? 0;
  const awaitingPayment = portfolio?.awaiting_payment ?? 0;
  const inProgress = portfolio?.in_progress ?? 0;
  const notStarted = portfolio?.not_started ?? 0;
  const approvedCents = portfolio?.approved_revenue_cents ?? 0;
  const pendingCents = portfolio?.pending_revenue_cents ?? 0;
  const mrrCents = portfolio?.recurring_monthly_cents ?? 0;

  const readyPct =
    totalCustomers > 0 ? Math.round((allReady / totalCustomers) * 100) : 0;

  const stageSeries = useMemo(() => {
    const customers = portfolio?.customers ?? [];
    return STAGE_META.map((meta) => {
      let completed = 0;
      let waiting = 0;
      let paidCents = 0;
      let openCents = 0;

      for (const c of customers) {
        if (meta.key === "all_ready") {
          if (c.is_all_ready) completed++;
          continue;
        }
        const st = c.timeline?.find((t) => t.key === meta.key);
        if (!st) continue;
        if (st.is_green) completed++;
        if (st.status === "awaiting_payment" || st.status === "overdue") {
          waiting++;
        }
        paidCents += st.paid_amount_cents ?? 0;
        openCents += Math.max(
          0,
          (st.billed_amount_cents ?? 0) - (st.paid_amount_cents ?? 0),
        );
      }

      return {
        ...meta,
        completed,
        waiting,
        paidCents,
        openCents,
      };
    });
  }, [portfolio]);

  const activeSeries = useMemo(() => {
    if (chartMode === "revenue") {
      return stageSeries.slice(0, 3).map((s) => ({
        label: s.shortLabel,
        primary: s.paidCents,
        secondary: s.openCents,
        formattedPrimary: formatCurrencyCents(s.paidCents),
        formattedSecondary:
          s.openCents > 0
            ? `${formatCurrencyCents(s.openCents)} em aberto`
            : "Sem pendências",
      }));
    }
    return stageSeries.map((s) => ({
      label: s.shortLabel,
      primary: s.completed,
      secondary: s.waiting,
      formattedPrimary: `${s.completed} ${s.completed === 1 ? "cliente" : "clientes"}`,
      formattedSecondary:
        s.waiting > 0 ? `${s.waiting} aguardando pgto` : "Fluxo em dia",
    }));
  }, [chartMode, stageSeries]);

  const svgWidth = 520;
  const svgHeight = 156;
  const padX = 28;
  const padTop = 20;
  const baselineY = svgHeight - 28;
  const plotHeight = baselineY - padTop;

  const { primaryPoints, secondaryPoints } = useMemo(() => {
    const maxVal = Math.max(
      1,
      ...activeSeries.map((d) => Math.max(d.primary, d.secondary)),
      chartMode === "funnel" ? totalCustomers : 1,
    );
    const stepX =
      activeSeries.length > 1
        ? (svgWidth - padX * 2) / (activeSeries.length - 1)
        : 0;

    const pPts = activeSeries.map((d, idx) => ({
      x: padX + idx * stepX,
      y: baselineY - (d.primary / maxVal) * plotHeight,
    }));
    const sPts = activeSeries.map((d, idx) => ({
      x: padX + idx * stepX,
      y: baselineY - (d.secondary / maxVal) * plotHeight,
    }));

    return { primaryPoints: pPts, secondaryPoints: sPts };
  }, [activeSeries, baselineY, chartMode, plotHeight, totalCustomers]);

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

    const r = 42;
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

  const totalRevFlow = approvedCents + pendingCents;
  const approvedFlowPct =
    totalRevFlow > 0 ? Math.round((approvedCents / totalRevFlow) * 100) : 0;

  const activePoint =
    hoveredIdx !== null && activeSeries[hoveredIdx]
      ? activeSeries[hoveredIdx]
      : null;

  const toggleFilter = (target: OnboardingStatus) => {
    onStatusFilterChange(statusFilter === target ? "all" : target);
  };

  return (
    <div className="space-y-5">
      {/* Clean Borderless KPI Strip — Focused on Relevant Financial Metrics */}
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
            Receita Aprovada
          </span>
          <p className="mt-1 font-display text-xl font-bold tabular-nums text-emerald-400 sm:text-2xl">
            {formatCurrencyCents(approvedCents)}
          </p>
          <span className="mt-0.5 block text-[11px] text-muted-foreground/80">
            {allReady} de {totalCustomers} prontos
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
            {formatCurrencyCents(pendingCents)}
          </p>
          <span className="mt-0.5 block text-[11px] text-muted-foreground/80">
            {awaitingPayment} aguardando pgto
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

      {/* Smooth & Intuitive Visual Charts (Borderless Soft Surfaces) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Smooth Area Curve Chart */}
        <div className="flex flex-col justify-between rounded-2xl bg-white/[0.02] p-5 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-xs font-semibold text-foreground">
                {chartMode === "funnel"
                  ? "Evolução por Etapa da Adesão"
                  : "Receita Aprovada por Etapa"}
              </h3>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {activePoint ? (
                  <span>
                    <strong className="text-foreground">
                      {activePoint.label}:
                    </strong>{" "}
                    <span className="text-emerald-400">
                      {activePoint.formattedPrimary}
                    </span>{" "}
                    • {activePoint.formattedSecondary}
                  </span>
                ) : chartMode === "funnel" ? (
                  "Passe o cursor nas etapas para comparar liberações e pendências"
                ) : (
                  "Valores quitados vs. cobranças em aberto em cada fase"
                )}
              </p>
            </div>

            <div className="inline-flex rounded-xl bg-background/60 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  setHoveredIdx(null);
                  setChartMode("funnel");
                }}
                className={`rounded-lg px-2.5 py-1 font-medium transition cursor-pointer ${
                  chartMode === "funnel"
                    ? "bg-white/[0.09] text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Clientes
              </button>
              <button
                type="button"
                onClick={() => {
                  setHoveredIdx(null);
                  setChartMode("revenue");
                }}
                className={`rounded-lg px-2.5 py-1 font-medium transition cursor-pointer ${
                  chartMode === "revenue"
                    ? "bg-white/[0.09] text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Receita
              </button>
            </div>
          </div>

          <div className="mt-3 w-full">
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="h-40 w-full overflow-visible select-none"
              role="img"
              aria-label="Gráfico de evolução da adesão"
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <defs>
                <linearGradient
                  id="adhesionPrimaryFill"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor="#34d399" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#34d399" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Soft subtle baseline */}
              <line
                x1={padX}
                y1={baselineY}
                x2={svgWidth - padX}
                y2={baselineY}
                stroke="rgba(255,255,255,0.06)"
                strokeWidth="1"
              />

              {/* Secondary pending smooth curve */}
              {secondaryLine && (
                <path
                  d={secondaryLine}
                  fill="none"
                  stroke="#fbbf24"
                  strokeOpacity="0.45"
                  strokeWidth="1.75"
                  strokeDasharray="4 4"
                  strokeLinecap="round"
                />
              )}

              {/* Primary smooth area & curve */}
              {primaryArea && (
                <path d={primaryArea} fill="url(#adhesionPrimaryFill)" />
              )}
              {primaryLine && (
                <path
                  d={primaryLine}
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              )}

              {/* Interactive Hover Columns & Nodes */}
              {primaryPoints.map((pt, idx) => {
                const isHovered = hoveredIdx === idx;
                const item = activeSeries[idx];
                const colWidth = svgWidth / activeSeries.length;
                return (
                  <g
                    key={item.label}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIdx(idx)}
                  >
                    <rect
                      x={pt.x - colWidth / 2}
                      y={0}
                      width={colWidth}
                      height={svgHeight}
                      fill="transparent"
                    />
                    {isHovered && (
                      <line
                        x1={pt.x}
                        y1={padTop - 4}
                        x2={pt.x}
                        y2={baselineY}
                        stroke="rgba(255,255,255,0.12)"
                        strokeWidth="1"
                      />
                    )}
                    {isHovered && (
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r="9"
                        fill="#34d399"
                        fillOpacity="0.18"
                      />
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isHovered ? "4.5" : "3.2"}
                      fill="#131316"
                      stroke="#34d399"
                      strokeWidth="2.2"
                    />
                    <text
                      x={pt.x}
                      y={svgHeight - 8}
                      textAnchor="middle"
                      className={`text-[10px] transition-colors ${
                        isHovered
                          ? "fill-foreground font-semibold"
                          : "fill-muted-foreground"
                      }`}
                    >
                      {item.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Portfolio Distribution Donut & Revenue Ratio */}
        <div className="flex flex-col justify-between rounded-2xl bg-white/[0.02] p-5 lg:col-span-5">
          <div>
            <h3 className="text-xs font-semibold text-foreground">
              Distribuição da Carteira
            </h3>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Clique em um status para filtrar a lista
            </p>
          </div>

          <div className="my-3 flex items-center gap-5">
            <div className="relative flex size-28 shrink-0 items-center justify-center">
              <svg
                viewBox="0 0 104 104"
                className="size-full -rotate-90 overflow-visible"
                role="img"
                aria-label="Distribuição por status de adesão"
              >
                <circle
                  cx="52"
                  cy="52"
                  r={donutSegments.r}
                  fill="none"
                  stroke="rgba(255,255,255,0.05)"
                  strokeWidth="9"
                />
                {donutSegments.arcs.map((arc) =>
                  arc.count > 0 ? (
                    <circle
                      key={arc.id}
                      cx="52"
                      cy="52"
                      r={donutSegments.r}
                      fill="none"
                      stroke={arc.color}
                      strokeWidth={statusFilter === arc.id ? "11" : "9"}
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
                <span className="font-display text-lg font-bold tabular-nums text-foreground">
                  {readyPct}%
                </span>
                <span className="text-[9px] uppercase tracking-wider text-muted-foreground">
                  prontos
                </span>
              </div>
            </div>

            <div className="flex-1 space-y-1.5">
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

          {/* Subtle Approved vs Pending Revenue Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-muted-foreground">
                Realizado{" "}
                <strong className="font-mono text-emerald-400">
                  {approvedFlowPct}%
                </strong>
              </span>
              <span className="font-mono text-muted-foreground">
                {formatCurrencyCents(approvedCents)} /{" "}
                {formatCurrencyCents(totalRevFlow)}
              </span>
            </div>
            <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="h-full rounded-full bg-emerald-400 transition-all duration-500"
                style={{ width: `${approvedFlowPct}%` }}
              />
              {pendingCents > 0 && (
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
