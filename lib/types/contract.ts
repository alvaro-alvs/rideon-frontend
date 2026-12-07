export type FiscalModality =
  | "comodato_and_service"
  | "equipment_sale_and_service"
  | "service_m2m_only";

export type ContractStatus =
  | "awaiting_acceptance"
  | "viewed"
  | "accepted"
  | "declined"
  | "expired"
  | "revoked";

export type FiscalAddressSnapshot = {
  postal_code?: string;
  street?: string;
  number?: string;
  complement?: string;
  neighborhood?: string;
  city?: string;
  city_ibge_code?: string;
  state?: string;
};

export type IssuerSnapshot = {
  legal_name: string;
  trade_name: string;
  cnpj: string;
  state_registration?: string;
  municipal_registration?: string;
  support_email?: string;
  address?: FiscalAddressSnapshot;
};

export type SignerSnapshot = {
  full_name: string;
  document_type: "cpf" | "cnpj" | string;
  document_number: string;
  email: string;
  phone: string;
  address?: FiscalAddressSnapshot;
};

export type EquipmentItemSnapshot = {
  label: string;
  vehicle_plate?: string;
  tracker_model: string;
  serial_number?: string;
  peripherals_description?: string;
  equipment_ownership: "comodato" | "sale" | "customer_owned" | string;
  equipment_reference_cents: number;
  installation_amount_cents: number;
  data_plan_name: string;
  data_plan_cycle: string;
  data_plan_amount_cents: number;
};

export type DocumentIntegrity = {
  unsigned_pdf_sha256: string;
  signed_pdf_sha256?: string;
  verification_code: string;
  signature_standard?: string;
  icp_brasil_sealed: boolean;
  certificate_subject_cn?: string;
  certificate_issuer_cn?: string;
  certificate_serial?: string;
  certificate_tax_id?: string;
  signed_at?: string;
  tsa_authority?: string;
  tsa_stamped_at?: string;
};

export type AcceptanceEvidence = {
  accepted_at_utc: string;
  signer_ip: string;
  signer_user_agent: string;
  accept_language?: string;
  geo_hint?: string;
  client_timezone?: string;
  otp_channel: string;
  otp_destination_masked: string;
  otp_verified_at_utc: string;
  auth_method: string;
  consent_declaration: string;
  consent_version?: string;
  document_version?: number;
  accepted_body_sha256?: string;
  signer_name_snapshot?: string;
  signer_tax_id_masked?: string;
  evidence_digest_sha256: string;
};

export type ContractEnvelope = {
  id: string;
  contract_number: string;
  tenant_id?: string;
  manager_id?: string;
  rider_id: string;
  user_id: string;
  onboarding_id?: string;
  template_id: string;
  template_code: string;
  template_name: string;
  template_version: number;
  fiscal_modality: FiscalModality;
  status: ContractStatus;
  title: string;
  rendered_body: string;
  custom_clauses?: string;
  issuer_snapshot: IssuerSnapshot;
  signer_snapshot: SignerSnapshot;
  items_snapshot: EquipmentItemSnapshot[];
  access_token?: string;
  acceptance?: AcceptanceEvidence;
  integrity: DocumentIntegrity;
  audit_head_hash: string;
  audit_event_count: number;
  issued_by: string;
  issued_at: string;
  sent_at?: string;
  viewed_at?: string;
  accepted_at?: string;
  declined_at?: string;
  decline_reason?: string;
  revoked_at?: string;
  revoke_reason?: string;
  expires_at: string;
  retention_until: string;
  updated_at: string;
};

export type ContractTemplate = {
  id: string;
  tenant_id?: string | null;
  code: string;
  name: string;
  description: string;
  fiscal_modality: FiscalModality;
  version: number;
  body_template: string;
  is_preset: boolean;
  active: boolean;
  created_at: string;
  updated_at: string;
};

export type ContractAuditEvent = {
  id: string;
  contract_id: string;
  tenant_id?: string;
  sequence: number;
  event_type: string;
  occurred_at_utc: string;
  actor_type: string;
  actor_id?: string;
  ip_address?: string;
  user_agent?: string;
  accept_language?: string;
  geo_hint?: string;
  metadata?: Record<string, string>;
  prev_hash_sha256: string;
  event_hash_sha256: string;
};

export type AuditChainVerificationResult = {
  valid: boolean;
  events_checked: number;
  head_hash_sha256: string;
  broken_at_sequence?: number;
  reason?: string;
};

export type TenantSigningCertificate = {
  id: string;
  tenant_id: string;
  label: string;
  subject_cn: string;
  issuer_cn: string;
  serial_number: string;
  cert_tax_id?: string;
  is_icp_brasil: boolean;
  valid_from: string;
  valid_until: string;
  fingerprint_sha256: string;
  active: boolean;
  created_at: string;
  updated_at: string;
};

export type OTPChannelOption = {
  channel: "email" | string;
  label: string;
  destination_masked: string;
};

export type CustomerContractPreview = {
  contract: ContractEnvelope;
  effective_status: ContractStatus;
  requires_tax_id: boolean;
  has_prefilled_tax_id?: boolean;
  requires_address?: boolean;
  available_otp_channels?: OTPChannelOption[];
  otp_cooldown_seconds?: number;
  access_restricted?: boolean;
  can_download_pdf?: boolean;
  verification_url: string;
};

export type RequestOTPResult = {
  channel: string;
  destination_masked: string;
  expires_at: string;
  cooldown_seconds?: number;
  delivery_mode?: string;
  dev_otp_preview?: string;
};

export type PAdESVerificationSummary = {
  valid: boolean;
  subject_cn?: string;
  issuer_cn?: string;
  serial_hex?: string;
  icp_brasil: boolean;
  byte_range_digest_match: boolean;
  signature_valid: boolean;
  reason?: string;
};

export type PublicAcceptanceEvidenceSummary = {
  accepted_at_utc: string;
  otp_channel: string;
  otp_destination_masked: string;
  auth_method: string;
  document_version?: number;
  accepted_body_sha256?: string;
  evidence_digest_sha256: string;
  client_timezone?: string;
};

export type PublicVerificationResponse = {
  authentic: boolean;
  contract_number: string;
  verification_code: string;
  status: ContractStatus;
  fiscal_modality: FiscalModality;
  fiscal_modality_label: string;
  issuer_legal_name: string;
  issuer_cnpj: string;
  signer_name: string;
  signer_document_masked: string;
  equipment_items_count: number;
  equipment_serials?: string[];
  issued_at: string;
  accepted_at?: string;
  retention_until: string;
  integrity: DocumentIntegrity;
  audit_chain: AuditChainVerificationResult;
  pades_signature?: PAdESVerificationSummary;
  acceptance_summary?: PublicAcceptanceEvidenceSummary;
  legal_basis: string;
};
