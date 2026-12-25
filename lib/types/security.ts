export type SecurityGeoLocation = {
  ip: string;
  city?: string;
  district?: string;
  region?: string;
  region_code?: string;
  country?: string;
  country_code?: string;
  postal_code?: string;
  latitude?: number;
  longitude?: number;
  timezone?: string;
  isp?: string;
  org?: string;
  asn?: string;
  is_mobile?: boolean;
  is_proxy?: boolean;
  is_hosting?: boolean;
  source?: string;
  precision?: "district" | "city" | "region" | "country" | "local" | "unknown" | string;
  resolved_at?: string;
};

export type SessionChannel = "web" | "mobile_android" | "mobile_ios" | "api" | string;
export type SessionStatus = "active" | "revoked" | "expired" | "logged_out" | string;
export type DeviceTrustStatus = "trusted" | "pending_review" | "blocked" | string;
export type RiskLevel = "low" | "medium" | "high" | string;

export type AuthSession = {
  id: string;
  user_id: string;
  tenant_id?: string;
  user_email: string;
  user_name?: string;
  user_role: string;
  device_id: string;
  device_key: string;
  device_label: string;
  device_trust?: DeviceTrustStatus;
  channel: SessionChannel;
  os: string;
  browser: string;
  device_model?: string;
  app_version?: string;
  user_agent?: string;
  ip_initial: string;
  ip_last: string;
  geo_initial?: SecurityGeoLocation;
  geo_last?: SecurityGeoLocation;
  status: SessionStatus;
  is_new_device: boolean;
  risk_level: RiskLevel;
  risk_score: number;
  risk_flags?: string[];
  created_at: string;
  last_seen_at: string;
  expires_at: string;
  revoked_at?: string;
  revoked_by?: string;
  revoke_reason?: string;
};

export type UserDevice = {
  id: string;
  user_id: string;
  tenant_id?: string;
  device_key: string;
  device_label: string;
  channel: SessionChannel;
  os: string;
  browser: string;
  device_model?: string;
  trust_status: DeviceTrustStatus;
  first_ip: string;
  last_ip: string;
  first_geo?: SecurityGeoLocation;
  last_geo?: SecurityGeoLocation;
  first_seen_at: string;
  last_seen_at: string;
  login_count: number;
  last_notified_at?: string;
};

export type LoginAudit = {
  id: string;
  tenant_id?: string;
  user_id?: string;
  user_email?: string;
  user_name?: string;
  user_role?: string;
  identifier_masked?: string;
  identifier_kind?: string;
  event_type: string;
  failure_reason?: string;
  session_id?: string;
  device_id?: string;
  device_label?: string;
  channel?: SessionChannel;
  ip: string;
  forwarded_for?: string;
  geo?: SecurityGeoLocation;
  user_agent?: string;
  is_new_device: boolean;
  is_new_ip: boolean;
  risk_level: RiskLevel;
  risk_flags?: string[];
  actor_id?: string;
  actor_email?: string;
  actor_role?: string;
  details?: string;
  created_at: string;
};

export type IPSummary = {
  ip: string;
  distinct_users: number;
  active_sessions: number;
  total_logins: number;
  failed_logins: number;
  new_device_count: number;
  last_seen_at: string;
  geo?: SecurityGeoLocation;
  user_emails?: string[];
  risk_flags?: string[];
  is_suspicious: boolean;
};

export type SecurityStats = {
  active_sessions_total: number;
  active_sessions_web: number;
  active_sessions_mobile: number;
  new_devices_24h: number;
  new_devices_pending: number;
  failed_logins_24h: number;
  high_risk_events_24h: number;
  unique_ips_24h: number;
  suspicious_ips_24h: number;
  multi_device_users_count: number;
  blocked_devices_total: number;
};

export type UserSecurityOverview = {
  user_id: string;
  email: string;
  name?: string;
  role: string;
  status: string;
  tenant_id?: string;
  last_login_at?: string;
  sessions: AuthSession[];
  devices: UserDevice[];
  recent_audits: LoginAudit[];
};

export type SecuritySettings = {
  notify_user_new_device_push: boolean;
  notify_user_new_device_email: boolean;
  notify_user_new_device_in_app: boolean;
  notify_admin_privileged_new_device: boolean;
  notify_admin_high_risk_login: boolean;
  alert_on_proxy_or_vpn: boolean;
  max_concurrent_sessions: number;
  audit_retention_days: number;
  impossible_travel_kmh: number;
};

export function formatGeoLocation(geo?: SecurityGeoLocation | null): string {
  if (!geo) return "Localização não identificada";
  if (geo.precision === "local") return "Rede Local / Privada";
  const parts: string[] = [];
  let cityPart = (geo.city || "").trim();
  const district = (geo.district || "").trim();
  const region = (geo.region_code || geo.region || "").trim();
  if (district && cityPart && district.toLowerCase() !== cityPart.toLowerCase()) {
    cityPart = `${district}, ${cityPart}`;
  }
  if (cityPart && region) {
    parts.push(`${cityPart} - ${region}`);
  } else if (cityPart) {
    parts.push(cityPart);
  } else if (region) {
    parts.push(region);
  }
  const country = (geo.country || geo.country_code || "").trim();
  if (country) parts.push(country);
  return parts.length > 0 ? parts.join(", ") : "Localização não identificada";
}

export const EVENT_TYPE_LABELS: Record<string, string> = {
  login_success: "Login realizado",
  login_failed: "Falha de login",
  login_new_device: "Novo dispositivo",
  login_blocked_device: "Dispositivo bloqueado",
  login_blocked_status: "Conta bloqueada/pendente",
  session_refreshed: "Sessão renovada",
  session_revoked: "Sessão encerrada",
  all_sessions_revoked: "Todas encerradas",
  ip_revoked: "IP revogado",
  logout: "Logout",
  device_trusted: "Dispositivo confiável",
  device_blocked: "Dispositivo bloqueado (admin)",
  password_changed: "Senha alterada",
};

export const RISK_FLAG_LABELS: Record<string, string> = {
  new_device: "Novo dispositivo",
  privileged_new_device: "Novo disp. em conta admin",
  new_ip: "Novo IP",
  vpn_or_proxy: "VPN / Proxy",
  datacenter_ip: "Datacenter / Hosting",
  recent_failed_attempts: "Falhas recentes",
  impossible_travel: "Viagem impossível",
  blocked_device: "Dispositivo bloqueado",
  brute_force: "Brute-force",
  multiple_failures: "Múltiplas falhas",
  shared_ip: "IP compartilhado",
};

export const ROLE_LABELS: Record<string, string> = {
  platform_admin: "Master Admin",
  admin: "Admin",
  tenant_owner: "Owner",
  tenant_admin: "Admin Tenant",
  tenant_operator: "Operador",
  manager: "Gerente",
  rider: "Cliente",
};
