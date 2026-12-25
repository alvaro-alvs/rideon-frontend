"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Laptop2, MapPin, RefreshCw, ShieldCheck, Smartphone, Trash2 } from "lucide-react";
import { formatGeoLocation, type AuthSession, type UserDevice } from "@/lib/types/security";

export function ConnectedDevicesCard() {
  const [currentSessionId, setCurrentSessionId] = useState<string>("");
  const [sessions, setSessions] = useState<AuthSession[]>([]);
  const [devices, setDevices] = useState<UserDevice[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/auth/sessions", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setCurrentSessionId(json.current_session_id || "");
        setSessions(Array.isArray(json.sessions) ? json.sessions : []);
        setDevices(Array.isArray(json.devices) ? json.devices : []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(id);
  }, [load]);

  const revoke = async (sid: string) => {
    if (!confirm("Encerrar este acesso imediatamente?")) return;
    setBusyId(sid);
    try {
      await fetch(`/api/auth/sessions/${sid}`, { method: "DELETE" });
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const trust = async (did: string) => {
    setBusyId(did);
    try {
      await fetch(`/api/auth/devices/${did}/trust`, { method: "PATCH" });
      await load();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="rounded-xl bg-background/40 p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-4 border-b border-border/50 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-5 text-primary" />
            <h3 className="text-lg font-black uppercase tracking-tight text-foreground">
              Dispositivos Conectados
            </h3>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Revise onde sua conta está conectada. Se não reconhecer algum acesso, encerre imediatamente.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="rounded-lg border border-border/70 p-2 text-muted-foreground hover:text-foreground cursor-pointer"
          title="Atualizar lista"
        >
          <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {loading && sessions.length === 0 ? (
        <div className="py-6 text-center text-xs text-muted-foreground">Carregando sessões ativas...</div>
      ) : sessions.length === 0 ? (
        <div className="py-6 text-center text-xs text-muted-foreground">Nenhuma sessão ativa registrada ainda.</div>
      ) : (
        <div className="space-y-2.5">
          {sessions.map((s) => {
            const isCurrent = currentSessionId && s.id === currentSessionId;
            const isMobile = s.channel === "mobile_android" || s.channel === "mobile_ios";
            const device = devices.find((d) => d.id === s.device_id);
            const isPending = device?.trust_status === "pending_review";
            const geo = s.geo_last || s.geo_initial;

            return (
              <div
                key={s.id}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${
                  isCurrent ? "border-emerald-500/40 bg-emerald-500/5" : "border-border/70 bg-card/50"
                }`}
              >
                <div className="flex items-start gap-3">
                  {isMobile ? (
                    <Smartphone className="mt-0.5 size-5 text-sky-400" />
                  ) : (
                    <Laptop2 className="mt-0.5 size-5 text-zinc-400" />
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-foreground">
                      <span>{s.device_label}</span>
                      {isCurrent && (
                        <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                          Este dispositivo
                        </span>
                      )}
                      {isPending && (
                        <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-400">
                          Novo acesso
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="size-3 text-primary" />
                        {formatGeoLocation(geo)}
                      </span>
                      <span>•</span>
                      <span className="font-mono">{s.ip_last}</span>
                      {geo?.isp && (
                        <>
                          <span>•</span>
                          <span>{geo.isp}</span>
                        </>
                      )}
                    </div>
                    <div className="mt-0.5 text-[10px] text-muted-foreground">
                      Último uso: {new Date(s.last_seen_at).toLocaleString("pt-BR")}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {isPending && device && (
                    <button
                      type="button"
                      disabled={busyId === device.id}
                      onClick={() => void trust(device.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-400 hover:bg-emerald-500/20 cursor-pointer"
                    >
                      <CheckCircle2 className="size-3.5" />
                      Fui eu
                    </button>
                  )}
                  {!isCurrent && (
                    <button
                      type="button"
                      disabled={busyId === s.id}
                      onClick={() => void revoke(s.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-xs font-bold text-red-400 hover:bg-red-500/20 cursor-pointer"
                    >
                      <Trash2 className="size-3.5" />
                      Não fui eu
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
