export interface CommunicationFailureCause {
  code: string;
  title: string;
  description: string;
}

/**
 * Diagnóstico interno de falha de comunicação (ignição reportada como ligada
 * sem comunicação recente). Retornado pela API apenas para Admins e Gerentes —
 * nunca exposto a clientes finais.
 */
export interface CommunicationFailure {
  detected: boolean;
  code: string;
  severity: "warning" | "critical" | string;
  message: string;
  last_communication_at: string;
  silent_duration_seconds: number;
  threshold_seconds: number;
  possible_causes: CommunicationFailureCause[];
}
