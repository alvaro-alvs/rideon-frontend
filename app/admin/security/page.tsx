"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FileText,
  Globe2,
  Laptop2,
  RefreshCw,
  Settings2,
  ShieldCheck,
} from "lucide-react";
import { DashboardShell } from "@/app/components/dashboard-shell";
import { useCurrentUser } from "@/hooks/use-current-user";
import { isSecurityAdmin } from "@/lib/auth";
import type {
  AuthSession,
  IPSummary,
  LoginAudit,
  SecuritySettings,
  SecurityStats,
} from "@/lib/types/security";
import { AuditsTab } from "./components/audits-tab";
import { IPsRadarTab } from "./components/ips-radar-tab";
import { SecurityKPIStrip } from "./components/security-kpi-strip";
import { SecuritySettingsTab } from "./components/security-settings-tab";
import { SessionsTab } from "./components/sessions-tab";
import { UserSecurityDrawer } from "./components/user-security-drawer";

type TabId = "sessions" | "audits" | "ips" | "settings";

export default function AdminSecurityPage() {
  const currentUser = useCurrentUser();
  const role = currentUser.status === "authenticated" ? currentUser.user?.role : undefined;
  const allowed = isSecurityAdmin(role);

  const [activeTab, setActiveTab] = useState<TabId>("sessions");
  const [stats, setStats] = useState<SecurityStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Sessions state
  const [sessions, setSessions] = useState<AuthSession[]>([]);
  const [sessionsTotal, setSessionsTotal] = useState(0);
  const [sessSearch, setSessSearch] = useState("");
  const [sessChannel, setSessChannel] = useState("");
  const [sessStatus, setSessStatus] = useState("active");
  const [sessRole, setSessRole] = useState("");
  const [sessNewOnly, setSessNewOnly] = useState(false);

  // Audits state
  const [audits, setAudits] = useState<LoginAudit[]>([]);
  const [auditsTotal, setAuditsTotal] = useState(0);
  const [auditSearch, setAuditSearch] = useState("");
  const [auditEventType, setAuditEventType] = useState("");
  const [auditRisk, setAuditRisk] = useState("");
  const [auditIP, setAuditIP] = useState("");

  // IPs state
  const [ips, setIps] = useState<IPSummary[]>([]);
  const [ipsTotal, setIpsTotal] = useState(0);
  const [ipSearch, setIpSearch] = useState("");
  const [ipSuspiciousOnly, setIpSuspiciousOnly] = useState(false);

  // Settings & Drawer
  const [settings, setSettings] = useState<SecuritySettings | null>(null);
  const [drawerUserId, setDrawerUserId] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const sessionsQuery = useMemo(() => {
    const p = new URLSearchParams();
    if (sessSearch.trim()) p.set("search", sessSearch.trim());
    if (sessChannel) p.set("channel", sessChannel);
    if (sessStatus) p.set("status", sessStatus);
    if (sessRole) p.set("role", sessRole);
    if (sessNewOnly) p.set("new_device_only", "true");
    p.set("limit", "100");
    return p.toString();
  }, [sessSearch, sessChannel, sessStatus, sessRole, sessNewOnly]);

  const auditsQuery = useMemo(() => {
    const p = new URLSearchParams();
    if (auditSearch.trim()) p.set("search", auditSearch.trim());
    if (auditEventType) p.set("event_type", auditEventType);
    if (auditRisk) p.set("risk_level", auditRisk);
    if (auditIP.trim()) p.set("ip", auditIP.trim());
    p.set("limit", "100");
    return p.toString();
  }, [auditSearch, auditEventType, auditRisk, auditIP]);

  const ipsQuery = useMemo(() => {
    const p = new URLSearchParams();
    if (ipSearch.trim()) p.set("search", ipSearch.trim());
    if (ipSuspiciousOnly) p.set("suspicious_only", "true");
    p.set("limit", "100");
    return p.toString();
  }, [ipSearch, ipSuspiciousOnly]);

  const fetchAll = useCallback(
    async (silent = false) => {
      if (!allowed) return;
      if (!silent) setLoading(true);
      setError(null);
      try {
        const [statsRes, sessRes, audRes, ipRes, setRes] = await Promise.all([
          fetch("/api/admin/security/stats", { cache: "no-store" }),
          fetch(`/api/admin/security/sessions?${sessionsQuery}`, { cache: "no-store" }),
          fetch(`/api/admin/security/audits?${auditsQuery}`, { cache: "no-store" }),
          fetch(`/api/admin/security/ips?${ipsQuery}`, { cache: "no-store" }),
          fetch("/api/admin/security/settings", { cache: "no-store" }),
        ]);
        const failedMessages: string[] = [];
        const captureErr = async (label: string, res: Response) => {
          try {
            const j = (await res.json()) as { message?: string };
            failedMessages.push(`${label} (${res.status}): ${j?.message || "erro ao consultar API"}`);
          } catch {
            failedMessages.push(`${label} (${res.status})`);
          }
        };

        if (statsRes.ok) {
          setStats((await statsRes.json()) as SecurityStats);
        } else {
          await captureErr("KPIs", statsRes);
        }
        if (sessRes.ok) {
          const j = await sessRes.json();
          setSessions(Array.isArray(j.data) ? j.data : []);
          setSessionsTotal(typeof j.total === "number" ? j.total : 0);
        } else {
          await captureErr("Sessões", sessRes);
        }
        if (audRes.ok) {
          const j = await audRes.json();
          setAudits(Array.isArray(j.data) ? j.data : []);
          setAuditsTotal(typeof j.total === "number" ? j.total : 0);
        } else {
          await captureErr("Auditoria", audRes);
        }
        if (ipRes.ok) {
          const j = await ipRes.json();
          setIps(Array.isArray(j.data) ? j.data : []);
          setIpsTotal(typeof j.total === "number" ? j.total : 0);
        } else {
          await captureErr("Radar de IPs", ipRes);
        }
        if (setRes.ok) {
          setSettings((await setRes.json()) as SecuritySettings);
        } else {
          await captureErr("Políticas", setRes);
        }

        if (failedMessages.length > 0) {
          setError(`Falha ao carregar dados de segurança — ${failedMessages.join(" • ")}`);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Erro ao carregar dados de segurança.");
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [allowed, sessionsQuery, auditsQuery, ipsQuery],
  );

  useEffect(() => {
    if (!allowed) return;
    const id = setTimeout(() => {
      void fetchAll();
    }, 0);
    return () => clearTimeout(id);
  }, [allowed, fetchAll]);

  // Periodic live refresh every 20s
  useEffect(() => {
    if (!allowed) return;
    const id = setInterval(() => void fetchAll(true), 20_000);
    return () => clearInterval(id);
  }, [allowed, fetchAll]);

  const handleRevokeSession = async (s: AuthSession) => {
    if (!confirm(`Encerrar a sessão de ${s.user_email} em ${s.device_label}?`)) return;
    const res = await fetch(`/api/admin/security/sessions/${s.id}/revoke`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "Revogada pelo administrador na central de segurança" }),
    });
    if (res.ok) {
      showToast("Sessão encerrada imediatamente.");
      await fetchAll(true);
    }
  };

  const handleBlockDevice = async (s: AuthSession) => {
    if (!confirm(`Bloquear o dispositivo "${s.device_label}" de ${s.user_email}?`)) return;
    const res = await fetch(`/api/admin/security/devices/${s.device_id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trust_status: "blocked", reason: "Dispositivo bloqueado na central de segurança" }),
    });
    if (res.ok) {
      showToast("Dispositivo bloqueado e sessões encerradas.");
      await fetchAll(true);
    }
  };

  const handleRevokeIP = async (ip: string) => {
    if (!confirm(`Revogar TODAS as sessões ativas do IP ${ip}?`)) return;
    const res = await fetch("/api/admin/security/ips/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ip, reason: `Revogação em massa do IP ${ip}` }),
    });
    if (res.ok) {
      const j = await res.json();
      showToast(`${j.revoked_count ?? 0} sessão(ões) do IP ${ip} encerrada(s).`);
      await fetchAll(true);
    }
  };

  const handleSaveSettings = async (next: SecuritySettings) => {
    const res = await fetch("/api/admin/security/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    });
    if (res.ok) {
      setSettings((await res.json()) as SecuritySettings);
      showToast("Políticas de notificação e segurança atualizadas.");
    }
  };

  const handleExportCSV = () => {
    window.open(`/api/admin/security/audits/export?${auditsQuery}`, "_blank");
  };

  if (currentUser.status === "authenticated" && !allowed) {
    return (
      <DashboardShell>
        <div className="rounded-2xl border border-red-500/30 bg-red-500/5 p-8 text-center">
          <h2 className="text-lg font-black text-red-400">Acesso Restrito</h2>
          <p className="mt-2 text-xs text-muted-foreground">
            Esta página é exclusiva para administradores da plataforma ou da organização.
          </p>
        </div>
      </DashboardShell>
    );
  }

  return (
    <DashboardShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
              <ShieldCheck className="size-4" />
              <span>Gestão & Auditoria de Logins</span>
            </div>
            <h1 className="mt-1 text-2xl font-black tracking-tight text-foreground">
              Segurança, IPs & Dispositivos Conectados
            </h1>
            <p className="mt-1 text-xs text-muted-foreground">
              Rastreamento em tempo real de sessões, geolocalização precisa por cidade/ISP e alertas automáticos de novos dispositivos.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void fetchAll()}
            className="inline-flex items-center gap-2 rounded-xl border border-border/70 bg-card px-4 py-2 text-xs font-bold text-foreground hover:bg-secondary cursor-pointer"
          >
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
            Atualizar
          </button>
        </div>

        {toast && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs font-bold text-emerald-300">
            {toast}
          </div>
        )}
        {error && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs font-semibold text-red-300">
            {error}
          </div>
        )}

        {/* KPIs */}
        <SecurityKPIStrip
          stats={stats}
          loading={loading}
          onQuickFilter={(kind) => {
            if (kind === "active") {
              setSessStatus("active");
              setSessNewOnly(false);
              setActiveTab("sessions");
            } else if (kind === "new_devices") {
              setSessStatus("");
              setSessNewOnly(true);
              setActiveTab("sessions");
            } else if (kind === "failed") {
              setAuditEventType("login_failed");
              setActiveTab("audits");
            } else if (kind === "suspicious_ips") {
              setIpSuspiciousOnly(true);
              setActiveTab("ips");
            } else {
              setSessStatus("active");
              setActiveTab("sessions");
            }
          }}
        />

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-border/60 pb-2">
          {[
            { id: "sessions" as TabId, label: "Sessões & Dispositivos", icon: Laptop2 },
            { id: "audits" as TabId, label: "Auditoria de Logins", icon: FileText },
            { id: "ips" as TabId, label: "Radar de IPs & Anomalias", icon: Globe2 },
            { id: "settings" as TabId, label: "Políticas & Notificações", icon: Settings2 },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? "bg-primary text-white shadow-sm"
                    : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground"
                }`}
              >
                <Icon className="size-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Tab content */}
        {activeTab === "sessions" && (
          <SessionsTab
            sessions={sessions}
            total={sessionsTotal}
            loading={loading}
            search={sessSearch}
            onSearchChange={setSessSearch}
            channel={sessChannel}
            onChannelChange={setSessChannel}
            status={sessStatus}
            onStatusChange={setSessStatus}
            roleFilter={sessRole}
            onRoleFilterChange={setSessRole}
            newDeviceOnly={sessNewOnly}
            onNewDeviceOnlyChange={setSessNewOnly}
            onInspectUser={(uid) => setDrawerUserId(uid)}
            onFilterIP={(ip) => {
              setAuditIP(ip);
              setActiveTab("audits");
            }}
            onRevokeSession={handleRevokeSession}
            onBlockDevice={handleBlockDevice}
          />
        )}

        {activeTab === "audits" && (
          <AuditsTab
            audits={audits}
            total={auditsTotal}
            loading={loading}
            search={auditSearch}
            onSearchChange={setAuditSearch}
            eventType={auditEventType}
            onEventTypeChange={setAuditEventType}
            riskLevel={auditRisk}
            onRiskLevelChange={setAuditRisk}
            ipFilter={auditIP}
            onIpFilterChange={setAuditIP}
            onExportCSV={handleExportCSV}
            onInspectUser={(uid) => setDrawerUserId(uid)}
          />
        )}

        {activeTab === "ips" && (
          <IPsRadarTab
            items={ips}
            total={ipsTotal}
            loading={loading}
            search={ipSearch}
            onSearchChange={setIpSearch}
            suspiciousOnly={ipSuspiciousOnly}
            onSuspiciousOnlyChange={setIpSuspiciousOnly}
            onFilterAuditByIP={(ip) => {
              setAuditIP(ip);
              setActiveTab("audits");
            }}
            onRevokeIP={handleRevokeIP}
          />
        )}

        {activeTab === "settings" && (
          <SecuritySettingsTab settings={settings} onSave={handleSaveSettings} />
        )}
      </div>

      <UserSecurityDrawer
        userId={drawerUserId}
        onClose={() => setDrawerUserId(null)}
        onChanged={() => void fetchAll(true)}
      />
    </DashboardShell>
  );
}
