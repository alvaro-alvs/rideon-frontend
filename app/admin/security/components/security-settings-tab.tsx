"use client";

import { useState } from "react";
import { Bell, Mail, Save, ShieldCheck, Smartphone } from "lucide-react";
import type { SecuritySettings } from "@/lib/types/security";

interface SecuritySettingsTabProps {
  settings: SecuritySettings | null;
  onSave: (next: SecuritySettings) => Promise<void>;
}

function ToggleRow({
  icon: Icon,
  title,
  description,
  checked,
  onChange,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-xl border border-border/60 bg-background/40 p-4">
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 size-4 shrink-0 text-primary" />
        <div>
          <div className="text-xs font-bold text-foreground">{title}</div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">{description}</div>
        </div>
      </div>
      <button
        type="button"
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
          checked ? "bg-primary" : "bg-secondary"
        }`}
      >
        <span
          className={`pointer-events-none inline-block size-5 transform rounded-full bg-white shadow transition ${
            checked ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </button>
    </div>
  );
}

const DEFAULT_SETTINGS: SecuritySettings = {
  notify_user_new_device_push: true,
  notify_user_new_device_email: true,
  notify_user_new_device_in_app: true,
  notify_admin_privileged_new_device: true,
  notify_admin_high_risk_login: true,
  alert_on_proxy_or_vpn: true,
  max_concurrent_sessions: 0,
  audit_retention_days: 365,
  impossible_travel_kmh: 900,
};

export function SecuritySettingsTab({ settings, onSave }: SecuritySettingsTabProps) {
  const [draft, setDraft] = useState<SecuritySettings | null>(null);
  const form = draft ?? settings ?? DEFAULT_SETTINGS;
  const setForm = (next: SecuritySettings) => setDraft(next);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      await onSave(form);
      setDraft(null);
      setSavedMsg("Políticas de segurança salvas com sucesso.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 rounded-2xl border border-border/70 bg-card/60 p-5 sm:p-6">
      <div>
        <h3 className="text-sm font-black uppercase tracking-wide text-foreground">
          Canais de Notificação de Novo Dispositivo (Titular da Conta)
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Quando uma conta é acessada por um novo dispositivo, o titular recebe o alerta pelos canais ativos abaixo com IP, cidade precisa e provedor.
        </p>
        <div className="mt-4 space-y-2.5">
          <ToggleRow
            icon={Smartphone}
            title="Push Notification (FCM Mobile)"
            description="Envia push de alta prioridade para os demais aparelhos móveis conectados da conta."
            checked={form.notify_user_new_device_push}
            onChange={(v) => setForm({ ...form, notify_user_new_device_push: v })}
          />
          <ToggleRow
            icon={Mail}
            title="E-mail de Alerta (SMTP)"
            description="Envia resumo HTML com dispositivo, IP, bairro/cidade, ISP e botão para revisar sessões."
            checked={form.notify_user_new_device_email}
            onChange={(v) => setForm({ ...form, notify_user_new_device_email: v })}
          />
          <ToggleRow
            icon={Bell}
            title="Notificação In-App / WebSocket"
            description="Registra o alerta no sininho do painel web/mobile com atalho direto para encerrar a sessão."
            checked={form.notify_user_new_device_in_app}
            onChange={(v) => setForm({ ...form, notify_user_new_device_in_app: v })}
          />
        </div>
      </div>

      <div>
        <h3 className="text-sm font-black uppercase tracking-wide text-foreground">
          Alertas Operacionais para Administradores
        </h3>
        <div className="mt-4 space-y-2.5">
          <ToggleRow
            icon={ShieldCheck}
            title="Novo dispositivo em conta privilegiada"
            description="Notifica administradores em tempo real quando um admin ou gerente entra de um novo aparelho."
            checked={form.notify_admin_privileged_new_device}
            onChange={(v) => setForm({ ...form, notify_admin_privileged_new_device: v })}
          />
          <ToggleRow
            icon={ShieldCheck}
            title="Alertar acessos de alto risco"
            description="Notifica em viagem impossível, múltiplas falhas seguidas de sucesso ou combinação de anomalias."
            checked={form.notify_admin_high_risk_login}
            onChange={(v) => setForm({ ...form, notify_admin_high_risk_login: v })}
          />
          <ToggleRow
            icon={ShieldCheck}
            title="Sinalizar conexões via VPN / Proxy"
            description="Eleva o score de risco automaticamente quando o provedor de GeoIP detecta proxy ou VPN."
            checked={form.alert_on_proxy_or_vpn}
            onChange={(v) => setForm({ ...form, alert_on_proxy_or_vpn: v })}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <label className="space-y-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Máx. sessões simultâneas (0 = ilimitado)
          </span>
          <input
            type="number"
            min={0}
            max={50}
            value={form.max_concurrent_sessions}
            onChange={(e) => setForm({ ...form, max_concurrent_sessions: Number(e.target.value) })}
            className="w-full rounded-xl border border-border/70 bg-background/60 px-3 py-2 text-xs font-mono text-foreground focus:border-primary focus:outline-none"
          />
        </label>

        <label className="space-y-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Limite de viagem impossível (km/h)
          </span>
          <input
            type="number"
            min={200}
            max={2000}
            value={form.impossible_travel_kmh}
            onChange={(e) => setForm({ ...form, impossible_travel_kmh: Number(e.target.value) })}
            className="w-full rounded-xl border border-border/70 bg-background/60 px-3 py-2 text-xs font-mono text-foreground focus:border-primary focus:outline-none"
          />
        </label>

        <label className="space-y-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Retenção de auditoria (dias)
          </span>
          <input
            type="number"
            min={30}
            max={1825}
            value={form.audit_retention_days}
            onChange={(e) => setForm({ ...form, audit_retention_days: Number(e.target.value) })}
            className="w-full rounded-xl border border-border/70 bg-background/60 px-3 py-2 text-xs font-mono text-foreground focus:border-primary focus:outline-none"
          />
        </label>
      </div>

      <div className="flex items-center justify-between gap-4 border-t border-border/50 pt-4">
        <div className="text-xs font-semibold text-emerald-400">{savedMsg}</div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-black uppercase tracking-wider text-white hover:bg-primary/90 disabled:opacity-50 cursor-pointer"
        >
          <Save className="size-4" />
          {saving ? "Salvando..." : "Salvar Políticas"}
        </button>
      </div>
    </form>
  );
}
