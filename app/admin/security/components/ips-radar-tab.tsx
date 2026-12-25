"use client";

import { useState } from "react";
import { Globe2, MapPin, Search, ShieldAlert, Trash2 } from "lucide-react";
import {
  formatGeoLocation,
  RISK_FLAG_LABELS,
  type IPSummary,
} from "@/lib/types/security";

interface IPsRadarTabProps {
  items: IPSummary[];
  total: number;
  loading: boolean;
  search: string;
  onSearchChange: (v: string) => void;
  suspiciousOnly: boolean;
  onSuspiciousOnlyChange: (v: boolean) => void;
  onFilterAuditByIP: (ip: string) => void;
  onRevokeIP: (ip: string) => Promise<void>;
}

export function IPsRadarTab({
  items,
  total,
  loading,
  search,
  onSearchChange,
  suspiciousOnly,
  onSuspiciousOnlyChange,
  onFilterAuditByIP,
  onRevokeIP,
}: IPsRadarTabProps) {
  const [busyIp, setBusyIp] = useState<string | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-border/70 bg-card/60 p-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar IP, cidade, ISP ou e-mail..."
            className="w-full rounded-xl border border-border/70 bg-background/60 py-2 pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
          />
        </div>

        <button
          type="button"
          onClick={() => onSuspiciousOnlyChange(!suspiciousOnly)}
          className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
            suspiciousOnly
              ? "border-orange-500/60 bg-orange-500/15 text-orange-400"
              : "border-border/70 bg-background/60 text-muted-foreground hover:text-foreground"
          }`}
        >
          Apenas IPs suspeitos
        </button>

        <span className="ml-auto text-[11px] font-mono text-muted-foreground">
          {total} IP(s)
        </span>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border/70 bg-card/50">
        <table className="w-full min-w-[860px] text-left text-xs">
          <thead className="border-b border-border/60 bg-secondary/30 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-4 py-3">IP & Localização</th>
              <th className="px-4 py-3">Contas</th>
              <th className="px-4 py-3">Sessões Ativas</th>
              <th className="px-4 py-3">Sucessos / Falhas</th>
              <th className="px-4 py-3">Anomalias</th>
              <th className="px-4 py-3 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/50">
            {loading && items.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">
                  Analisando endereços IP...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">
                  Nenhum IP encontrado para os filtros aplicados.
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.ip} className="hover:bg-secondary/25 transition-colors">
                  <td className="px-4 py-3.5 align-top">
                    <div className="flex items-center gap-1.5 font-mono font-bold text-foreground">
                      <Globe2 className={`size-3.5 ${item.is_suspicious ? "text-orange-400" : "text-muted-foreground"}`} />
                      <span>{item.ip}</span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1 text-[11px] text-foreground/90">
                      <MapPin className="size-3 text-primary" />
                      <span>{formatGeoLocation(item.geo)}</span>
                    </div>
                    {item.geo?.isp && (
                      <div className="text-[10px] text-muted-foreground">
                        {item.geo.isp} {item.geo.asn ? `• ${item.geo.asn}` : ""}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <div className="font-mono font-bold text-foreground">{item.distinct_users}</div>
                    {item.user_emails && item.user_emails.length > 0 && (
                      <div className="mt-0.5 max-w-[180px] truncate text-[10px] text-muted-foreground">
                        {item.user_emails.join(", ")}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3.5 align-top font-mono font-bold text-emerald-400">
                    {item.active_sessions}
                  </td>
                  <td className="px-4 py-3.5 align-top font-mono">
                    <span className="text-emerald-400">{item.total_logins}</span>
                    <span className="mx-1 text-muted-foreground">/</span>
                    <span className={item.failed_logins >= 3 ? "font-bold text-red-400" : "text-muted-foreground"}>
                      {item.failed_logins}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    {item.risk_flags && item.risk_flags.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {item.risk_flags.map((f) => (
                          <span
                            key={f}
                            className="inline-flex items-center gap-1 rounded-full bg-orange-500/15 px-2 py-0.5 text-[10px] font-bold text-orange-300"
                          >
                            <ShieldAlert className="size-2.5" />
                            {RISK_FLAG_LABELS[f] || f}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[11px] text-muted-foreground">Normal</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 align-top text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onFilterAuditByIP(item.ip)}
                        className="rounded-lg border border-border/70 bg-secondary/40 px-2.5 py-1.5 text-[11px] font-semibold text-foreground hover:bg-secondary cursor-pointer"
                      >
                        Ver eventos
                      </button>
                      {item.active_sessions > 0 && (
                        <button
                          type="button"
                          disabled={busyIp === item.ip}
                          onClick={async () => {
                            setBusyIp(item.ip);
                            try {
                              await onRevokeIP(item.ip);
                            } finally {
                              setBusyIp(null);
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-500/10 px-2.5 py-1.5 text-[11px] font-bold text-red-400 hover:bg-red-500/20 disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="size-3" />
                          Revogar IP
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
