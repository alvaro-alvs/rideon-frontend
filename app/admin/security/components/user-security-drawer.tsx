"use client";

import { useEffect, useState } from "react";
import { Ban, CheckCircle2, Laptop2, MapPin, ShieldOff, Smartphone, Trash2, X } from "lucide-react";
import {
  EVENT_TYPE_LABELS,
  formatGeoLocation,
  ROLE_LABELS,
  type UserSecurityOverview,
} from "@/lib/types/security";

interface UserSecurityDrawerProps {
  userId: string | null;
  onClose: () => void;
  onChanged: () => void;
}

export function UserSecurityDrawer({ userId, onClose, onChanged }: UserSecurityDrawerProps) {
  const [data, setData] = useState<UserSecurityOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const load = async (uid: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/security/users/${uid}/overview`, { cache: "no-store" });
      if (res.ok) setData((await res.json()) as UserSecurityOverview);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    fetch(`/api/admin/security/users/${userId}/overview`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled) setData(json as UserSecurityOverview | null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (!userId) return null;

  const revokeAll = async () => {
    if (!confirm("Encerrar TODAS as sessões ativas desta conta imediatamente?")) return;
    setBusy("all");
    try {
      await fetch(`/api/admin/security/users/${userId}/revoke-all`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Kill-switch acionado pelo administrador" }),
      });
      await load(userId);
      onChanged();
    } finally {
      setBusy(null);
    }
  };

  const revokeOne = async (sid: string) => {
    setBusy(sid);
    try {
      await fetch(`/api/admin/security/sessions/${sid}/revoke`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Encerrada no drawer de segurança" }),
      });
      await load(userId);
      onChanged();
    } finally {
      setBusy(null);
    }
  };

  const setTrust = async (did: string, trust_status: "trusted" | "blocked") => {
    setBusy(did);
    try {
      await fetch(`/api/admin/security/devices/${did}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trust_status,
          reason: trust_status === "blocked" ? "Bloqueado pelo administrador" : "Marcado como confiável",
        }),
      });
      await load(userId);
      onChanged();
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-2xl flex-col border-l border-border/80 bg-background shadow-2xl">
        <div className="flex items-start justify-between border-b border-border/70 p-5">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-primary">
              Investigação de Conta
            </div>
            <h2 className="mt-0.5 text-lg font-black text-foreground">
              {data?.name || data?.email || "Carregando..."}
            </h2>
            {data && (
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="font-mono">{data.email}</span>
                <span>•</span>
                <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-bold uppercase text-foreground">
                  {ROLE_LABELS[data.role] || data.role}
                </span>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          {loading && !data ? (
            <div className="py-12 text-center text-xs text-muted-foreground">Carregando histórico da conta...</div>
          ) : data ? (
            <>
              {/* Kill-switch */}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/5 p-4">
                <div className="text-xs">
                  <div className="font-bold text-red-400">Kill-Switch de Sessões</div>
                  <div className="text-[11px] text-muted-foreground">
                    Invalida todos os tokens JWT e derruba WebSockets ativos desta conta.
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy === "all"}
                  onClick={revokeAll}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-500 disabled:opacity-50 cursor-pointer"
                >
                  <ShieldOff className="size-3.5" />
                  Encerrar Todas
                </button>
              </div>

              {/* Dispositivos Conhecidos */}
              <section className="space-y-2.5">
                <h3 className="text-xs font-black uppercase tracking-wider text-muted-foreground">
                  Dispositivos Conhecidos ({data.devices.length})
                </h3>
                <div className="space-y-2">
                  {data.devices.map((d) => {
                    const isMob = d.channel === "mobile_android" || d.channel === "mobile_ios";
                    return (
                      <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-card/60 p-3 text-xs">
                        <div className="flex items-start gap-2.5">
                          {isMob ? <Smartphone className="mt-0.5 size-4 text-sky-400" /> : <Laptop2 className="mt-0.5 size-4 text-zinc-400" />}
                          <div>
                            <div className="font-bold text-foreground">{d.device_label}</div>
                            <div className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                              <MapPin className="size-3 text-primary" />
                              <span>{formatGeoLocation(d.last_geo)}</span>
                              <span className="font-mono">({d.last_ip})</span>
                            </div>
                            <div className="text-[10px] text-muted-foreground">
                              {d.login_count} acesso(s) • Último: {new Date(d.last_seen_at).toLocaleString("pt-BR")}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {d.trust_status !== "trusted" && (
                            <button
                              type="button"
                              disabled={busy === d.id}
                              onClick={() => setTrust(d.id, "trusted")}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-bold text-emerald-400 hover:bg-emerald-500/20 cursor-pointer"
                            >
                              <CheckCircle2 className="size-3" /> Confiar
                            </button>
                          )}
                          {d.trust_status !== "blocked" && (
                            <button
                              type="button"
                              disabled={busy === d.id}
                              onClick={() => setTrust(d.id, "blocked")}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-[10px] font-bold text-red-400 hover:bg-red-500/20 cursor-pointer"
                            >
                              <Ban className="size-3" /> Bloquear
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Sessões */}
              <section className="space-y-2.5">
                <h3 className="text-xs font-black uppercase tracking-wider text-muted-foreground">
                  Sessões ({data.sessions.length})
                </h3>
                <div className="space-y-2">
                  {data.sessions.slice(0, 10).map((s) => (
                    <div key={s.id} className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-card/40 p-3 text-xs">
                      <div>
                        <div className="flex items-center gap-2 font-semibold text-foreground">
                          <span className={`size-2 rounded-full ${s.status === "active" ? "bg-emerald-400" : "bg-zinc-500"}`} />
                          <span>{s.device_label}</span>
                          {s.is_new_device && (
                            <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold text-amber-400">
                              NOVO
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-[11px] text-muted-foreground">
                          <span className="font-mono">{s.ip_last}</span> • {formatGeoLocation(s.geo_last)} • {new Date(s.last_seen_at).toLocaleString("pt-BR")}
                        </div>
                      </div>
                      {s.status === "active" && (
                        <button
                          type="button"
                          disabled={busy === s.id}
                          onClick={() => revokeOne(s.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-[10px] font-bold text-red-400 hover:bg-red-500/20 cursor-pointer"
                        >
                          <Trash2 className="size-3" /> Encerrar
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </section>

              {/* Timeline */}
              <section className="space-y-2.5">
                <h3 className="text-xs font-black uppercase tracking-wider text-muted-foreground">
                  Eventos Recentes ({data.recent_audits.length})
                </h3>
                <div className="space-y-1.5">
                  {data.recent_audits.slice(0, 15).map((a) => (
                    <div key={a.id} className="flex items-center justify-between gap-2 rounded-lg border border-border/40 px-3 py-2 text-[11px]">
                      <div>
                        <span className="font-semibold text-foreground">{EVENT_TYPE_LABELS[a.event_type] || a.event_type}</span>
                        <span className="ml-2 text-muted-foreground">
                          {a.ip} • {formatGeoLocation(a.geo)}
                        </span>
                      </div>
                      <span className="font-mono text-[10px] text-muted-foreground whitespace-nowrap">
                        {new Date(a.created_at).toLocaleString("pt-BR")}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
