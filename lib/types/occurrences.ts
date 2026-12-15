export type OccurrenceCategory =
  | "violation"
  | "towing"
  | "communication_silence"
  | "communication_anomaly"
  | "emergency";

export type OccurrenceSeverity = "info" | "warning" | "critical";

export type OccurrenceStatus =
  | "open"
  | "investigating"
  | "resolved"
  | "false_positive";

export interface CommunicationCause {
  code: string;
  title: string;
  description: string;
}

export interface OccurrenceLocation {
  latitude: number;
  longitude: number;
  altitude?: number;
  speed?: number;
  heading?: number;
}

export interface Occurrence {
  id: string;
  code: string;
  tenant_id?: string;
  motorcycle_id: string;
  rider_id?: string;
  manager_id?: string;
  device_id?: string;
  imei: string;
  vehicle_model?: string;
  vehicle_plate?: string;
  customer_name?: string;
  customer_phone?: string;
  category: OccurrenceCategory;
  rule_code: string;
  severity: OccurrenceSeverity;
  status: OccurrenceStatus;
  title: string;
  summary: string;
  possible_causes?: CommunicationCause[];
  last_location?: OccurrenceLocation;
  device_snapshot?: Record<string, unknown>;
  signal_count: number;
  related_alert_ids?: string[];
  assigned_to?: string;
  assigned_to_name?: string;
  acknowledged_at?: string;
  resolution_code?: string;
  resolution_notes?: string;
  resolved_by?: string;
  resolved_by_name?: string;
  resolved_at?: string;
  first_signal_at: string;
  last_signal_at: string;
  created_at: string;
  updated_at: string;
}

export interface OccurrenceEvent {
  id: string;
  occurrence_id: string;
  type:
    | "signal_detected"
    | "severity_escalated"
    | "status_changed"
    | "assigned"
    | "note_added"
    | "communication_restored"
    | "command_sent"
    | "resolved"
    | "reopened";
  actor_id?: string;
  actor_name?: string;
  actor_role: string;
  message: string;
  metadata?: Record<string, unknown>;
  created_at: string;
}

export interface OccurrenceDetail {
  occurrence: Occurrence;
  events: OccurrenceEvent[];
}

export interface OccurrenceStats {
  total_active: number;
  open_count: number;
  investigating_count: number;
  critical_active: number;
  critical_unassigned: number;
  warning_active: number;
  resolved_last_7_days: number;
  by_category: Record<string, number>;
}

export interface OccurrenceThresholds {
  stale_ignition_warning_minutes: number;
  stale_ignition_critical_minutes: number;
  offline_warning_hours: number;
  offline_critical_hours: number;
  flapping_threshold_count: number;
  flapping_window_minutes: number;
  towing_min_distance_meters: number;
  towing_min_speed_kmh: number;
}

export interface GT06CommandTemplate {
  mode?: "ascii_0x80" | "hex_payload" | "raw_hex_frame";
  command?: string;
  include_language?: boolean;
  language_hex?: string;
  protocol_hex?: string;
  hex_payload?: string;
  raw_hex?: string;
  auto_fix_crc?: boolean;
  update_serial?: boolean;
  raw_literal?: boolean;
}

export interface OccurrenceSettingsPayload {
  thresholds: OccurrenceThresholds;
  gt06_command_templates: Record<string, GT06CommandTemplate>;
}

export const CATEGORY_META: Record<
  OccurrenceCategory,
  { label: string; badgeClass: string }
> = {
  violation: {
    label: "Violação",
    badgeClass: "bg-red-500/15 text-red-400 border-red-500/30",
  },
  towing: {
    label: "Reboque",
    badgeClass: "bg-orange-500/15 text-orange-400 border-orange-500/30",
  },
  communication_silence: {
    label: "Silêncio",
    badgeClass: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  },
  communication_anomaly: {
    label: "Anomalia",
    badgeClass: "bg-purple-500/15 text-purple-400 border-purple-500/30",
  },
  emergency: {
    label: "Emergência",
    badgeClass: "bg-rose-600/20 text-rose-400 border-rose-500/40",
  },
};

export const STATUS_META: Record<
  OccurrenceStatus,
  { label: string; badgeClass: string }
> = {
  open: {
    label: "Aberta",
    badgeClass: "bg-red-500/15 text-red-300 border-red-500/30",
  },
  investigating: {
    label: "Em atendimento",
    badgeClass: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  },
  resolved: {
    label: "Resolvida",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  },
  false_positive: {
    label: "Falso positivo",
    badgeClass: "bg-zinc-500/15 text-zinc-300 border-zinc-500/30",
  },
};

export const RESOLUTION_OPTIONS = [
  { code: "confirmed_theft", label: "Sinistro / Furto confirmado" },
  { code: "maintenance", label: "Manutenção / Troca de bateria" },
  { code: "customer_confirmed", label: "Confirmado com o cliente" },
  { code: "false_alarm", label: "Falso alarme do equipamento" },
  { code: "signal_restored", label: "Comunicação restabelecida" },
  { code: "m2m_issue", label: "Problema no chip M2M / cobertura" },
  { code: "wiring_fault", label: "Falha de instalação / pós-chave (ACC)" },
  { code: "other", label: "Outro motivo" },
];
