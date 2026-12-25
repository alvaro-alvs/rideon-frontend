"use client";

import { Fragment, useState } from "react";
import { ChevronDown, ChevronRight, Download, MapPin, Search } from "lucide-react";
import {
  EVENT_TYPE_LABELS,
  formatGeoLocation,
  RISK_FLAG_LABELS,
  ROLE_LABELS,
  type LoginAudit,
} from "@/lib/types/security";

interface AuditsTabProps {
  audits: LoginAudit[];
  total: number;
  loading: boolean;
  search: string;
  onSearchChange: (v: string) => void;
  eventType: string;
  onEventTypeChange: (v: string) => void;
  riskLevel: string;
  onRiskLevelChange: (v: string) => void;
  ipFilter: string;
  onIpFilterChange: (v: string) => void;
  onExportCSV: () => void;
  onInspectUser: (userId: string) => void;
}

export function AuditsTab({
  audits,
  total,
  loading,
  search,
  onSearchChange,
  eventType,
  onEventTypeChange,
  riskLevel,
  onRiskLevelChange,
  ipFilter,
  onIpFilterChange,
  onExportCSV,
  onInspectUser,
}: AuditsTabProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-border/70 bg-card/60 p-3">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar e-mail, IP, cidade, ISP ou admin..."
            className="w-full rounded-xl border border-border/70 bg-background/60 py-2 pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
          />
        </div>

        <select
          value={eventType}
          onChange={(e) => onEventTypeChange(e.target.value)}
          className="rounded-xl border border-border/70 bg-background/60 px-3 py-2 text-xs text-foreground focus:border-primary focus:outline-none"
        >
          <option value="">Todos os eventos</option>
          <option value="login_success">Login realizado</option>
          <option value="login_new_device">Novo dispositivo</option>
          <option value="login_failed">Falha de login</option>
          <option value="login_blocked_device">Dispositivo bloqueado</option>
          <option value="session_revoked">Sessão encerrada</option>
          <option value="all_sessions_revoked">Todas encerradas</option>
          <option value="ip_revoked">IP revogado</option>
          <option value="device_blocked">Disp. bloqueado (admin)</option>
          <option value="device_trusted">Disp. confiável</option>
          <option value="password_changed">Senha alterada</option>
          <option value="logout">Logout</option>
        </select>

        <select
          value={riskLevel}
          onChange={(e) => onRiskLevelChange(e.target.value)}
          className="rounded-xl border border-border/70 bg-background/60 px-3 py-2 text-xs text-foreground focus:border-primary focus:outline-none"
        >
          <option value="">Todos os riscos</option>
          <option value="high">Alto</option>
          <option value="medium">Médio</option>
          <option value="low">Baixo</option>
        </select>

        {ipFilter && (
          <button
            type="button"
            onClick={() => onIpFilterChange("")}
            className="rounded-xl border border-primary/40 bg-primary/10 px-2.5 py-2 text-xs font-mono font-bold text-primary cursor-pointer"
          >
            IP: {ipFilter} ×
          </button>
        )}

        <button
          type="button"
          onClick={onExportCSV}
          className="inline-flex items-center gap-1.5 rounded-xl border border-border/70 bg-secondary/40 px-3 py-2 text-xs font-bold text-foreground hover:bg-secondary cursor-pointer"
        >
          <Download className="size-3.5" />
          Exportar CSV
        </button>

        <span className="text-[11px] font-mono text-muted-foreground">{total} evento(s)</span>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border/70 bg-card/50">
        <table className="w-full min-w-[900px] text-left text-xs">
          <thead className="border-b border-border/60 bg-secondary/30 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="w-8 px-3 py-3" />
              <th className="px-3 py-3">Data / Hora</th>
              <th className="px-3 py-3">Evento</th>
              <th className="px-3 py-3">Conta</th>
              <th className="px-3 py-3">IP & Cidade</th>
              <th className="px-3 py-3">Dispositivo</th>
              <th className="px-3 py-3">Risco</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/50">
            {loading && audits.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-muted-foreground">
                  Carregando trilha de auditoria...
                </td>
              </tr>
            ) : audits.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-muted-foreground">
                  Nenhum evento de auditoria encontrado.
                </td>
              </tr>
            ) : (
              audits.map((a) => {
                const open = expandedId === a.id;
                const badgeColor =
                  a.event_type === "login_failed" ||
                  a.event_type === "login_blocked_device" ||
                  a.event_type === "device_blocked"
                    ? "bg-red-500/15 text-red-400"
                    : a.event_type === "login_new_device"
                      ? "bg-amber-500/15 text-amber-400"
                      : a.event_type === "login_success"
                        ? "bg-emerald-500/15 text-emerald-400"
                        : "bg-secondary text-foreground/80";

                return (
                  <Fragment key={a.id}>
                    <tr
                      onClick={() => setExpandedId(open ? null : a.id)}
                      className="cursor-pointer transition-colors hover:bg-secondary/25"
                    >
                      <td className="px-3 py-3 text-muted-foreground">
                        {open ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
                      </td>
                      <td className="px-3 py-3 font-mono text-[11px] text-foreground/90 whitespace-nowrap">
                        {new Date(a.created_at).toLocaleString("pt-BR")}
                      </td>
                      <td className="px-3 py-3">
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${badgeColor}`}>
                          {EVENT_TYPE_LABELS[a.event_type] || a.event_type}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        {a.user_id ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onInspectUser(a.user_id!);
                            }}
                            className="text-left font-semibold text-foreground hover:text-primary cursor-pointer"
                          >
                            {a.user_email || a.identifier_masked}
                          </button>
                        ) : (
                          <span className="font-mono text-muted-foreground">
                            {a.identifier_masked || "Desconhecido"}
                          </span>
                        )}
                        {a.user_role && (
                          <div className="text-[10px] text-muted-foreground">
                            {ROLE_LABELS[a.user_role] || a.user_role}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-mono text-foreground">{a.ip}</div>
                        <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                          <MapPin className="size-2.5 text-primary" />
                          <span>{formatGeoLocation(a.geo)}</span>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-[11px] text-foreground/90">
                        {a.device_label || "—"}
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            a.risk_level === "high"
                              ? "bg-red-500/15 text-red-400"
                              : a.risk_level === "medium"
                                ? "bg-amber-500/15 text-amber-400"
                                : "bg-emerald-500/10 text-emerald-400"
                          }`}
                        >
                          {a.risk_level === "high" ? "Alto" : a.risk_level === "medium" ? "Médio" : "Baixo"}
                        </span>
                      </td>
                    </tr>
                    {open && (
                      <tr key={`${a.id}-exp`} className="bg-secondary/15">
                        <td colSpan={7} className="px-6 py-4">
                          <div className="grid grid-cols-1 gap-3 text-[11px] md:grid-cols-3">
                            <div>
                              <div className="font-bold uppercase text-[10px] text-muted-foreground">Geolocalização & Rede</div>
                              <div className="mt-1 space-y-0.5 text-foreground/90">
                                <div>Local: {formatGeoLocation(a.geo)}</div>
                                <div>ISP/Org: {a.geo?.isp || "—"} {a.geo?.asn ? `(${a.geo.asn})` : ""}</div>
                                <div>CEP: {a.geo?.postal_code || "—"} • Fuso: {a.geo?.timezone || "—"}</div>
                                {a.geo?.latitude ? (
                                  <div className="font-mono text-muted-foreground">
                                    Coords: {a.geo.latitude.toFixed(4)}, {a.geo.longitude?.toFixed(4)} ({a.geo.source || "geo"})
                                  </div>
                                ) : null}
                              </div>
                            </div>
                            <div>
                              <div className="font-bold uppercase text-[10px] text-muted-foreground">Sinais & Dispositivo</div>
                              <div className="mt-1 space-y-0.5 text-foreground/90">
                                <div>Identificador: <span className="font-mono">{a.identifier_masked || "—"}</span> ({a.identifier_kind || "—"})</div>
                                <div>Flags: {a.risk_flags?.length ? a.risk_flags.map((f) => RISK_FLAG_LABELS[f] || f).join(", ") : "Nenhuma"}</div>
                                <div>Motivo/Detalhe: {a.details || a.failure_reason || "—"}</div>
                                {a.actor_email && <div>Executado por: <span className="font-mono">{a.actor_email}</span></div>}
                              </div>
                            </div>
                            <div>
                              <div className="font-bold uppercase text-[10px] text-muted-foreground">User-Agent / Proxy</div>
                              <div className="mt-1 break-all font-mono text-[10px] text-muted-foreground">
                                {a.user_agent || "—"}
                              </div>
                              {a.forwarded_for && (
                                <div className="mt-1 font-mono text-[10px] text-muted-foreground">
                                  XFF: {a.forwarded_for}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
