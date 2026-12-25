"use client";

import { useState } from "react";
import {
  Ban,
  Check,
  Copy,
  ExternalLink,
  Laptop2,
  MapPin,
  Search,
  ShieldAlert,
  Smartphone,
  Trash2,
  XCircle,
} from "lucide-react";
import {
  formatGeoLocation,
  RISK_FLAG_LABELS,
  ROLE_LABELS,
  type AuthSession,
} from "@/lib/types/security";

interface SessionsTabProps {
  sessions: AuthSession[];
  total: number;
  loading: boolean;
  search: string;
  onSearchChange: (v: string) => void;
  channel: string;
  onChannelChange: (v: string) => void;
  status: string;
  onStatusChange: (v: string) => void;
  roleFilter: string;
  onRoleFilterChange: (v: string) => void;
  newDeviceOnly: boolean;
  onNewDeviceOnlyChange: (v: boolean) => void;
  onInspectUser: (userId: string) => void;
  onFilterIP: (ip: string) => void;
  onRevokeSession: (session: AuthSession) => Promise<void>;
  onBlockDevice: (session: AuthSession) => Promise<void>;
}

function relativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return "Agora";
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `Há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `Há ${h}h`;
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

export function SessionsTab({
  sessions,
  total,
  loading,
  search,
  onSearchChange,
  channel,
  onChannelChange,
  status,
  onStatusChange,
  roleFilter,
  onRoleFilterChange,
  newDeviceOnly,
  onNewDeviceOnlyChange,
  onInspectUser,
  onFilterIP,
  onRevokeSession,
  onBlockDevice,
}: SessionsTabProps) {
  const [copiedIp, setCopiedIp] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const copyIp = (ip: string) => {
    void navigator.clipboard.writeText(ip).catch(() => {});
    setCopiedIp(ip);
    setTimeout(() => setCopiedIp(null), 1500);
  };

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-border/70 bg-card/60 p-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar usuário, e-mail, IP, cidade, ISP ou dispositivo..."
            className="w-full rounded-xl border border-border/70 bg-background/60 py-2 pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
          />
        </div>

        <select
          value={status}
          onChange={(e) => onStatusChange(e.target.value)}
          className="rounded-xl border border-border/70 bg-background/60 px-3 py-2 text-xs text-foreground focus:border-primary focus:outline-none"
        >
          <option value="active">Status: Ativas</option>
          <option value="">Todos os status</option>
          <option value="revoked">Revogadas</option>
          <option value="logged_out">Logout</option>
        </select>

        <select
          value={channel}
          onChange={(e) => onChannelChange(e.target.value)}
          className="rounded-xl border border-border/70 bg-background/60 px-3 py-2 text-xs text-foreground focus:border-primary focus:outline-none"
        >
          <option value="">Todos os canais</option>
          <option value="web">Web</option>
          <option value="mobile_android">Android</option>
          <option value="mobile_ios">iOS</option>
        </select>

        <select
          value={roleFilter}
          onChange={(e) => onRoleFilterChange(e.target.value)}
          className="rounded-xl border border-border/70 bg-background/60 px-3 py-2 text-xs text-foreground focus:border-primary focus:outline-none"
        >
          <option value="">Todos os perfis</option>
          <option value="platform_admin">Master Admin</option>
          <option value="tenant_admin">Admin Tenant</option>
          <option value="manager">Gerente</option>
          <option value="rider">Cliente</option>
        </select>

        <button
          type="button"
          onClick={() => onNewDeviceOnlyChange(!newDeviceOnly)}
          className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
            newDeviceOnly
              ? "border-amber-500/60 bg-amber-500/15 text-amber-400"
              : "border-border/70 bg-background/60 text-muted-foreground hover:text-foreground"
          }`}
        >
          Apenas novos disp.
        </button>

        <span className="ml-auto text-[11px] font-mono text-muted-foreground">
          {total} registro(s)
        </span>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-border/70 bg-card/50">
        <table className="w-full min-w-[920px] text-left text-xs">
          <thead className="border-b border-border/60 bg-secondary/30 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Usuário</th>
              <th className="px-4 py-3">Dispositivo & Confiança</th>
              <th className="px-4 py-3">IP & Geolocalização Precisa</th>
              <th className="px-4 py-3">Risco</th>
              <th className="px-4 py-3">Atividade</th>
              <th className="px-4 py-3 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/50">
            {loading && sessions.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">
                  Carregando sessões conectadas...
                </td>
              </tr>
            ) : sessions.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">
                  Nenhuma sessão encontrada para os filtros selecionados.
                </td>
              </tr>
            ) : (
              sessions.map((s) => {
                const geo = s.geo_last || s.geo_initial;
                const isMobile = s.channel === "mobile_android" || s.channel === "mobile_ios";
                const mapHref =
                  geo?.latitude && geo?.longitude
                    ? `https://www.google.com/maps?q=${geo.latitude},${geo.longitude}`
                    : null;

                return (
                  <tr
                    key={s.id}
                    className="transition-colors hover:bg-secondary/25"
                  >
                    <td className="px-4 py-3.5 align-top">
                      <button
                        type="button"
                        onClick={() => onInspectUser(s.user_id)}
                        className="text-left group cursor-pointer"
                      >
                        <div className="font-bold text-foreground group-hover:text-primary transition-colors">
                          {s.user_name || s.user_email}
                        </div>
                        <div className="text-[11px] font-mono text-muted-foreground">
                          {s.user_email}
                        </div>
                        <span className="mt-1 inline-flex rounded bg-secondary px-1.5 py-0.5 text-[10px] font-bold uppercase text-foreground/80">
                          {ROLE_LABELS[s.user_role] || s.user_role}
                        </span>
                      </button>
                    </td>

                    <td className="px-4 py-3.5 align-top">
                      <div className="flex items-start gap-2">
                        {isMobile ? (
                          <Smartphone className="mt-0.5 size-4 shrink-0 text-sky-400" />
                        ) : (
                          <Laptop2 className="mt-0.5 size-4 shrink-0 text-zinc-400" />
                        )}
                        <div>
                          <div className="font-semibold text-foreground">{s.device_label}</div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1">
                            {s.is_new_device && (
                              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-400">
                                Novo
                              </span>
                            )}
                            {s.device_trust === "trusted" && (
                              <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-400">
                                Confiável
                              </span>
                            )}
                            {s.device_trust === "blocked" && (
                              <span className="rounded bg-red-500/15 px-1.5 py-0.5 text-[10px] font-bold text-red-400">
                                Bloqueado
                              </span>
                            )}
                            {s.device_trust === "pending_review" && !s.is_new_device && (
                              <span className="rounded bg-zinc-500/15 px-1.5 py-0.5 text-[10px] font-bold text-zinc-300">
                                Não revisado
                              </span>
                            )}
                            <span className="text-[10px] text-muted-foreground">
                              {s.os} • {s.browser}
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5 align-top">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onFilterIP(s.ip_last)}
                          className="font-mono font-bold text-foreground hover:text-primary cursor-pointer"
                          title="Filtrar auditoria por este IP"
                        >
                          {s.ip_last}
                        </button>
                        <button
                          type="button"
                          onClick={() => copyIp(s.ip_last)}
                          className="text-muted-foreground hover:text-foreground cursor-pointer"
                          title="Copiar IP"
                        >
                          {copiedIp === s.ip_last ? (
                            <Check className="size-3 text-emerald-400" />
                          ) : (
                            <Copy className="size-3" />
                          )}
                        </button>
                      </div>
                      <div className="mt-1 flex items-center gap-1 text-[11px] text-foreground/90">
                        <MapPin className="size-3 shrink-0 text-primary" />
                        <span>{formatGeoLocation(geo)}</span>
                        {mapHref && (
                          <a
                            href={mapHref}
                            target="_blank"
                            rel="noreferrer"
                            className="ml-1 text-sky-400 hover:text-sky-300"
                            title="Abrir coordenadas aproximadas no Google Maps"
                          >
                            <ExternalLink className="size-3" />
                          </a>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
                        {geo?.isp && <span>{geo.isp}</span>}
                        {geo?.postal_code && <span className="font-mono">CEP {geo.postal_code}</span>}
                        {geo?.is_proxy && (
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-bold text-amber-300">
                            VPN/Proxy
                          </span>
                        )}
                        {geo?.is_hosting && (
                          <span className="rounded bg-orange-500/20 px-1.5 py-0.5 font-bold text-orange-300">
                            Datacenter
                          </span>
                        )}
                        {geo?.is_mobile && (
                          <span className="rounded bg-sky-500/15 px-1.5 py-0.5 font-bold text-sky-300">
                            Rede Móvel
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3.5 align-top">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          s.risk_level === "high"
                            ? "bg-red-500/15 text-red-400"
                            : s.risk_level === "medium"
                              ? "bg-amber-500/15 text-amber-400"
                              : "bg-emerald-500/10 text-emerald-400"
                        }`}
                      >
                        {s.risk_level === "high" && <ShieldAlert className="size-3" />}
                        {s.risk_level === "high" ? "Alto" : s.risk_level === "medium" ? "Médio" : "Baixo"}
                      </span>
                      {s.risk_flags && s.risk_flags.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {s.risk_flags.slice(0, 2).map((f) => (
                            <span key={f} className="text-[10px] text-muted-foreground">
                              {RISK_FLAG_LABELS[f] || f}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3.5 align-top">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`size-2 rounded-full ${
                            s.status === "active"
                              ? "bg-emerald-400"
                              : s.status === "revoked"
                                ? "bg-red-400"
                                : "bg-zinc-500"
                          }`}
                        />
                        <span className="font-semibold text-foreground">
                          {s.status === "active" ? "Ativa" : s.status === "revoked" ? "Revogada" : "Logout"}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-muted-foreground">
                        {relativeTime(s.last_seen_at)}
                      </div>
                      <div className="text-[10px] font-mono text-muted-foreground/80">
                        Login: {new Date(s.created_at).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                      </div>
                    </td>

                    <td className="px-4 py-3.5 align-top text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {s.status === "active" && (
                          <button
                            type="button"
                            disabled={busyId === s.id}
                            onClick={async () => {
                              setBusyId(s.id);
                              try {
                                await onRevokeSession(s);
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-500/10 px-2.5 py-1.5 text-[11px] font-bold text-red-400 transition-colors hover:bg-red-500/20 disabled:opacity-50 cursor-pointer"
                            title="Encerrar esta sessão imediatamente"
                          >
                            <Trash2 className="size-3" />
                            Encerrar
                          </button>
                        )}
                        {s.device_trust !== "blocked" && (
                          <button
                            type="button"
                            disabled={busyId === s.id}
                            onClick={async () => {
                              setBusyId(s.id);
                              try {
                                await onBlockDevice(s);
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-border/70 bg-secondary/40 px-2 py-1.5 text-[11px] font-semibold text-muted-foreground transition-colors hover:border-red-500/40 hover:text-red-400 disabled:opacity-50 cursor-pointer"
                            title="Bloquear este dispositivo"
                          >
                            <Ban className="size-3" />
                          </button>
                        )}
                        {s.status === "revoked" && (
                          <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                            <XCircle className="size-3" /> Encerrada
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
