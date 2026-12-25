"use client";

import { Activity, AlertTriangle, Globe2, Laptop2, ShieldAlert, Smartphone } from "lucide-react";
import type { SecurityStats } from "@/lib/types/security";

interface SecurityKPIStripProps {
  stats: SecurityStats | null;
  loading: boolean;
  onQuickFilter: (kind: "active" | "new_devices" | "failed" | "suspicious_ips" | "multi_device") => void;
}

export function SecurityKPIStrip({ stats, loading, onQuickFilter }: SecurityKPIStripProps) {
  const val = (n: number | undefined) => (loading && !stats ? "—" : String(n ?? 0));

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
      <button
        type="button"
        onClick={() => onQuickFilter("active")}
        className="group rounded-2xl border border-border/70 bg-card/70 p-4 text-left transition-all hover:border-emerald-500/40 hover:bg-card cursor-pointer"
      >
        <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
          <span>Sessões Ativas</span>
          <Activity className="size-4 text-emerald-400" />
        </div>
        <div className="mt-2 font-mono text-2xl font-black text-foreground">
          {val(stats?.active_sessions_total)}
        </div>
        <div className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <Laptop2 className="size-3" /> {stats?.active_sessions_web ?? 0} Web
          </span>
          <span>•</span>
          <span className="inline-flex items-center gap-1">
            <Smartphone className="size-3" /> {stats?.active_sessions_mobile ?? 0} Mobile
          </span>
        </div>
      </button>

      <button
        type="button"
        onClick={() => onQuickFilter("new_devices")}
        className="group rounded-2xl border border-border/70 bg-card/70 p-4 text-left transition-all hover:border-amber-500/40 hover:bg-card cursor-pointer"
      >
        <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
          <span>Novos Dispositivos (24h)</span>
          <Smartphone className="size-4 text-amber-400" />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="font-mono text-2xl font-black text-foreground">
            {val(stats?.new_devices_24h)}
          </span>
          {(stats?.new_devices_pending ?? 0) > 0 && (
            <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-400">
              {stats?.new_devices_pending} pend.
            </span>
          )}
        </div>
        <div className="mt-1 text-[11px] text-muted-foreground">
          {stats?.blocked_devices_total ?? 0} bloqueado(s) no total
        </div>
      </button>

      <button
        type="button"
        onClick={() => onQuickFilter("failed")}
        className={`group rounded-2xl border p-4 text-left transition-all hover:bg-card cursor-pointer ${
          (stats?.failed_logins_24h ?? 0) >= 10
            ? "border-red-500/50 bg-red-500/5 hover:border-red-500"
            : "border-border/70 bg-card/70 hover:border-red-500/40"
        }`}
      >
        <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
          <span>Falhas de Login (24h)</span>
          <AlertTriangle className="size-4 text-red-400" />
        </div>
        <div className="mt-2 font-mono text-2xl font-black text-foreground">
          {val(stats?.failed_logins_24h)}
        </div>
        <div className="mt-1 text-[11px] text-muted-foreground">
          {stats?.high_risk_events_24h ?? 0} evento(s) de alto risco
        </div>
      </button>

      <button
        type="button"
        onClick={() => onQuickFilter("suspicious_ips")}
        className="group rounded-2xl border border-border/70 bg-card/70 p-4 text-left transition-all hover:border-orange-500/40 hover:bg-card cursor-pointer"
      >
        <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
          <span>IPs Suspeitos (24h)</span>
          <Globe2 className="size-4 text-orange-400" />
        </div>
        <div className="mt-2 font-mono text-2xl font-black text-foreground">
          {val(stats?.suspicious_ips_24h)}
        </div>
        <div className="mt-1 text-[11px] text-muted-foreground">
          de {stats?.unique_ips_24h ?? 0} IP(s) únicos hoje
        </div>
      </button>

      <button
        type="button"
        onClick={() => onQuickFilter("multi_device")}
        className="col-span-2 lg:col-span-1 group rounded-2xl border border-border/70 bg-card/70 p-4 text-left transition-all hover:border-primary/40 hover:bg-card cursor-pointer"
      >
        <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
          <span>Contas Multi-Disp.</span>
          <ShieldAlert className="size-4 text-primary" />
        </div>
        <div className="mt-2 font-mono text-2xl font-black text-foreground">
          {val(stats?.multi_device_users_count)}
        </div>
        <div className="mt-1 text-[11px] text-muted-foreground">
          2+ dispositivos ativos simult.
        </div>
      </button>
    </div>
  );
}
