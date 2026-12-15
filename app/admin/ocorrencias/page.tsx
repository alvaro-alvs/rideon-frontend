"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Clock,
  RefreshCw,
  Search,
  Settings2,
  ShieldAlert,
  Truck,
  Volume2,
  VolumeX,
  WifiOff,
  Zap,
} from "lucide-react";
import { DashboardShell } from "@/app/components/dashboard-shell";
import { useCurrentUser } from "@/hooks/use-current-user";
import { isMasterAdmin, isManager } from "@/lib/auth";
import {
  CATEGORY_META,
  STATUS_META,
  type Occurrence,
  type OccurrenceCategory,
  type OccurrenceSeverity,
  type OccurrenceStats,
} from "@/lib/types/occurrences";
import { OccurrenceDetailDrawer } from "./components/occurrence-detail-drawer";
import { OccurrenceSettingsModal } from "./components/occurrence-settings-modal";

type StatusTab = "active" | "open" | "investigating" | "closed";

function formatElapsed(iso: string) {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s`;
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h ${min % 60}m`;
  const d = Math.floor(h / 24);
  return `${d}d ${h % 24}h`;
}

export default function OcorrenciasPage() {
  const currentUser = useCurrentUser();
  const role = currentUser.status === "authenticated" ? currentUser.user?.role : undefined;
  const isAdmin = isMasterAdmin(role) || role === "tenant_owner" || role === "tenant_admin";
  const allowed = isAdmin || isManager(role);

  const [statusTab, setStatusTab] = useState<StatusTab>("active");
  const [categoryFilter, setCategoryFilter] = useState<OccurrenceCategory | "">("");
  const [severityFilter, setSeverityFilter] = useState<OccurrenceSeverity | "">("");
  const [assignedFilter, setAssignedFilter] = useState<"" | "me" | "unassigned">("");
  const [search, setSearch] = useState("");

  const [items, setItems] = useState<Occurrence[]>([]);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState<OccurrenceStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const prevCriticalRef = useRef<number>(0);

  const queryString = useMemo(() => {
    const p = new URLSearchParams();
    p.set("status", statusTab);
    if (categoryFilter) p.set("category", categoryFilter);
    if (severityFilter) p.set("severity", severityFilter);
    if (assignedFilter) p.set("assigned_to", assignedFilter);
    if (search.trim()) p.set("search", search.trim());
    p.set("limit", "100");
    return p.toString();
  }, [statusTab, categoryFilter, severityFilter, assignedFilter, search]);

  const fetchAll = useCallback(
    async (silent = false) => {
      if (!allowed) return;
      if (!silent) setLoading(true);
      setError(null);
      try {
        const [listRes, statsRes] = await Promise.all([
          fetch(`/api/occurrences?${queryString}`, { cache: "no-store" }),
          fetch("/api/occurrences/stats", { cache: "no-store" }),
        ]);
        const listJson = await listRes.json();
        if (!listRes.ok) throw new Error(listJson?.message || "Erro ao carregar ocorrências");
        setItems(Array.isArray(listJson.data) ? listJson.data : []);
        setTotal(typeof listJson.total === "number" ? listJson.total : 0);

        if (statsRes.ok) {
          const statsJson = await statsRes.json();
          const nextStats = statsJson.data as OccurrenceStats;
          setStats(nextStats);
          if (
            soundEnabled &&
            prevCriticalRef.current > 0 &&
            (nextStats?.critical_unassigned ?? 0) > prevCriticalRef.current
          ) {
            try {
              const audio = new Audio("/sounds/alert.mp3");
              void audio.play().catch(() => {});
            } catch {
              // ignore browser autoplay restrictions
            }
          }
          prevCriticalRef.current = nextStats?.critical_unassigned ?? 0;
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Erro ao carregar ocorrências");
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [allowed, queryString, soundEnabled],
  );

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  // Auto-refresh every 10s for near-realtime operational queue
  useEffect(() => {
    if (!allowed) return;
    const id = window.setInterval(() => {
      void fetchAll(true);
    }, 10_000);
    return () => window.clearInterval(id);
  }, [allowed, fetchAll]);

  return (
    <DashboardShell>
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {/* Page Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 items-center justify-center rounded-xl bg-red-500/15 text-red-400 ring-1 ring-red-500/30">
                <ShieldAlert className="size-5" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight text-foreground">
                  Central de Ocorrências
                </h1>
                <p className="text-xs text-muted-foreground">
                  Monitoramento interno de violações, reboque, silêncio prolongado e anomalias de comunicação.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              title="Alternar alerta sonoro em críticas"
              className="flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground"
            >
              {soundEnabled ? (
                <Volume2 className="size-3.5 text-primary" />
              ) : (
                <VolumeX className="size-3.5" />
              )}
              Som
            </button>
            <button
              type="button"
              onClick={() => void fetchAll()}
              className="flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground hover:bg-secondary"
            >
              <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
              Atualizar
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90"
            >
              <Settings2 className="size-3.5" />
              Configurações & GT06 HEX
            </button>
          </div>
        </div>

        {!allowed && currentUser.status === "authenticated" ? (
          <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-center text-sm text-red-300">
            Acesso restrito a administradores e gerentes.
          </div>
        ) : (
          <>
            {/* KPI Strip */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <button
                type="button"
                onClick={() => {
                  setStatusTab("active");
                  setSeverityFilter("critical");
                  setCategoryFilter("");
                }}
                className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-left transition hover:bg-red-500/15"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-red-300">
                    Críticas Ativas
                  </span>
                  <AlertOctagon className="size-4 text-red-400" />
                </div>
                <p className="mt-2 text-2xl font-black text-foreground">
                  {stats?.critical_active ?? 0}
                </p>
                <p className="mt-0.5 text-[11px] text-red-300/80">
                  {stats?.critical_unassigned ?? 0} sem responsável
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setStatusTab("active");
                  setSeverityFilter("");
                  setCategoryFilter("violation");
                }}
                className="rounded-2xl border border-border bg-card p-4 text-left transition hover:border-red-500/40"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Violações
                  </span>
                  <Zap className="size-4 text-red-400" />
                </div>
                <p className="mt-2 text-2xl font-black text-foreground">
                  {stats?.by_category?.violation ?? 0}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Corte energia / tamper / ACC
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setStatusTab("active");
                  setSeverityFilter("");
                  setCategoryFilter("towing");
                }}
                className="rounded-2xl border border-border bg-card p-4 text-left transition hover:border-orange-500/40"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Reboque
                  </span>
                  <Truck className="size-4 text-orange-400" />
                </div>
                <p className="mt-2 text-2xl font-black text-foreground">
                  {stats?.by_category?.towing ?? 0}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Guincho ou movimento s/ ACC
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setStatusTab("active");
                  setSeverityFilter("");
                  setCategoryFilter("communication_silence");
                }}
                className="rounded-2xl border border-border bg-card p-4 text-left transition hover:border-amber-500/40"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Silêncio
                  </span>
                  <WifiOff className="size-4 text-amber-400" />
                </div>
                <p className="mt-2 text-2xl font-black text-foreground">
                  {stats?.by_category?.communication_silence ?? 0}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Ignição ligada 15m+ / Offline 48h+
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setStatusTab("closed");
                  setSeverityFilter("");
                  setCategoryFilter("");
                }}
                className="rounded-2xl border border-border bg-card p-4 text-left transition hover:border-emerald-500/40"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Resolvidas (7d)
                  </span>
                  <CheckCircle2 className="size-4 text-emerald-400" />
                </div>
                <p className="mt-2 text-2xl font-black text-foreground">
                  {stats?.resolved_last_7_days ?? 0}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {stats?.investigating_count ?? 0} em atendimento agora
                </p>
              </button>
            </div>

            {/* Filters Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: "active", label: "Ativas" },
                    { id: "open", label: "Abertas" },
                    { id: "investigating", label: "Em atendimento" },
                    { id: "closed", label: "Encerradas" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setStatusTab(t.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      statusTab === t.id
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Placa, IMEI, OC-... ou cliente"
                    className="w-56 rounded-lg border border-border bg-background py-1.5 pr-3 pl-8 text-xs text-foreground"
                  />
                </div>

                <select
                  value={categoryFilter}
                  onChange={(e) =>
                    setCategoryFilter(e.target.value as OccurrenceCategory | "")
                  }
                  className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground"
                >
                  <option value="">Todas categorias</option>
                  <option value="violation">Violação</option>
                  <option value="towing">Reboque</option>
                  <option value="communication_silence">Silêncio prolongado</option>
                  <option value="communication_anomaly">Anomalia de comunicação</option>
                  <option value="emergency">Emergência</option>
                </select>

                <select
                  value={severityFilter}
                  onChange={(e) =>
                    setSeverityFilter(e.target.value as OccurrenceSeverity | "")
                  }
                  className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground"
                >
                  <option value="">Todas severidades</option>
                  <option value="critical">Crítica</option>
                  <option value="warning">Aviso</option>
                  <option value="info">Informativa</option>
                </select>

                <select
                  value={assignedFilter}
                  onChange={(e) =>
                    setAssignedFilter(e.target.value as "" | "me" | "unassigned")
                  }
                  className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground"
                >
                  <option value="">Qualquer responsável</option>
                  <option value="unassigned">Sem responsável</option>
                  <option value="me">Minhas ocorrências</option>
                </select>
              </div>
            </div>

            {/* Error Banner */}
            {error && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-300">
                {error}
              </div>
            )}

            {/* Queue List */}
            <div className="overflow-hidden rounded-2xl border border-border bg-card">
              <div className="flex items-center justify-between border-b border-border px-4 py-3 text-xs text-muted-foreground">
                <span>
                  Exibindo <strong className="text-foreground">{items.length}</strong> de{" "}
                  <strong className="text-foreground">{total}</strong> ocorrências
                </span>
                <span className="font-mono text-[11px]">
                  Ordenação: Severidade → Sinal mais recente
                </span>
              </div>

              {loading && items.length === 0 ? (
                <div className="py-16 text-center text-xs text-muted-foreground">
                  Carregando fila de ocorrências...
                </div>
              ) : items.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <CheckCircle2 className="mb-2 size-8 text-emerald-500/60" />
                  <p className="text-sm font-semibold text-foreground">
                    Nenhuma ocorrência encontrada para os filtros selecionados
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    A fila é atualizada automaticamente a cada 10 segundos.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {items.map((occ) => {
                    const cat = CATEGORY_META[occ.category];
                    const st = STATUS_META[occ.status];
                    const isCrit = occ.severity === "critical";
                    return (
                      <button
                        key={occ.id}
                        type="button"
                        onClick={() => setSelectedId(occ.id)}
                        className={`flex w-full flex-col gap-2 px-4 py-3.5 text-left transition hover:bg-secondary/50 sm:flex-row sm:items-center sm:justify-between ${
                          isCrit && occ.status === "open" ? "bg-red-500/[0.04]" : ""
                        }`}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {isCrit ? (
                              <AlertOctagon className="size-4 shrink-0 text-red-400" />
                            ) : (
                              <AlertTriangle className="size-4 shrink-0 text-amber-400" />
                            )}
                            <span className="font-mono text-[11px] font-bold text-muted-foreground">
                              {occ.code}
                            </span>
                            <span
                              className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${cat.badgeClass}`}
                            >
                              {cat.label}
                            </span>
                            <span
                              className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${st.badgeClass}`}
                            >
                              {st.label}
                            </span>
                            {occ.signal_count > 1 && (
                              <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground">
                                {occ.signal_count} sinais
                              </span>
                            )}
                          </div>

                          <p className="truncate text-sm font-bold text-foreground">
                            {occ.title}
                          </p>
                          <p className="line-clamp-1 text-xs text-muted-foreground">
                            {occ.summary}
                          </p>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-4 text-xs sm:flex-col sm:items-end sm:gap-1">
                          <div className="font-semibold text-foreground">
                            {occ.vehicle_plate || occ.imei}
                            {occ.vehicle_model ? ` · ${occ.vehicle_model}` : ""}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {occ.customer_name || "Cliente não vinculado"}
                            {occ.assigned_to_name ? ` · Resp: ${occ.assigned_to_name}` : ""}
                          </div>
                          <div className="flex items-center gap-1 font-mono text-[11px] text-muted-foreground">
                            <Clock className="size-3" />
                            há {formatElapsed(occ.last_signal_at)}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <OccurrenceDetailDrawer
        occurrenceId={selectedId}
        onClose={() => setSelectedId(null)}
        onUpdated={() => void fetchAll(true)}
      />

      <OccurrenceSettingsModal
        open={settingsOpen}
        canEdit={isAdmin}
        onClose={() => setSettingsOpen(false)}
      />
    </DashboardShell>
  );
}
