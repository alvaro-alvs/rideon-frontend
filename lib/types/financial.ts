export type PaymentMethod = "card" | "pix" | "manual";
export type GatewayProvider = "abacatepay" | "infinitepay" | "manual";
export type BillingCycle = "monthly" | "yearly" | "one_time";
export type ComplianceStatus = "compliant" | "overdue" | "pending";
export type InvoiceStatus = "pending" | "paid" | "overdue" | "cancelled";

export type PlanCategory =
  | "tracker_equipment"
  | "installation_labor"
  | "m2m_data_plan"
  | "general";

export type AdhesionStageKey =
  | "tracker_equipment"
  | "installation_labor"
  | "m2m_data_plan"
  | "all_ready"
  | "adhesion_unified";

export type ChargeGenerationMode = "unified" | "separate";

export type ContractTrackingStatus =
  | "not_issued"
  | "awaiting_acceptance"
  | "viewed"
  | "accepted"
  | "declined"
  | "expired"
  | "revoked";

export type ContractAcceptanceSummary = {
  status: ContractTrackingStatus;
  contract_id?: string;
  contract_number?: string;
  template_name?: string;
  fiscal_modality?: string;
  access_token?: string;
  verification_code?: string;
  icp_seal_applied?: boolean;
  issued_at?: string;
  viewed_at?: string;
  accepted_at?: string;
  expires_at?: string;
  signed_pdf_available?: boolean;
};

export type AdhesionStageStatus =
  | "locked"
  | "current"
  | "awaiting_payment"
  | "overdue"
  | "approved"
  | "waived";

export type OnboardingStatus =
  | "not_started"
  | "in_progress"
  | "awaiting_payment"
  | "all_ready";

export type TransparentSDKConfig = {
  provider: GatewayProvider;
  enabled: boolean;
  environment: string;
  public_key?: string;
};

export type CustomerBillingSummary = {
  rider_id: string;
  user_id: string;
  tenant_id?: string;
  name: string;
  email: string;
  phone: string;
  registration_status: "active" | "inactive" | string;
  compliance_status: ComplianceStatus;
  plan_name: string;
  billing_cycle: BillingCycle;
  amount_cents: number;
  stage_amount_cents?: number;
  is_unified?: boolean;
  covered_stages?: AdhesionStageKey[];
  stage_breakdown?: Partial<Record<AdhesionStageKey, number>>;
  allow_installments?: boolean;
  installments?: number;
  payment_method: PaymentMethod;
  allowed_payment_methods?: PaymentMethod[];
  gateway: GatewayProvider;
  last_paid_at?: string;
  last_paid_amount_cents?: number;
  next_due_date?: string;
};

export type ManagerCustomersBillingResponse = {
  total: number;
  compliant: number;
  overdue: number;
  pending: number;
  customers: CustomerBillingSummary[];
};

export type InvoiceItem = {
  id: string;
  tenant_id?: string;
  rider_id: string;
  user_id: string;
  onboarding_id?: string;
  stage_key?: AdhesionStageKey;
  covered_stages?: AdhesionStageKey[];
  stage_breakdown?: Partial<Record<AdhesionStageKey, number>>;
  equipment_id?: string;
  approved_by?: string;
  plan_name: string;
  billing_cycle: BillingCycle;
  amount_cents: number;
  allow_installments?: boolean;
  installments?: number;
  due_date: string;
  paid_at?: string;
  status: InvoiceStatus;
  payment_method: PaymentMethod;
  allowed_payment_methods?: PaymentMethod[];
  gateway_provider: GatewayProvider;
  gateway_external_id?: string;
  checkout_url?: string;
  pix_qr_code?: string;
  pix_copy_paste?: string;
  card_brand?: string;
  card_last4?: string;
  notes?: string;
  created_at: string;
};

export type CustomerCurrentBillingResponse = {
  has_profile: boolean;
  plan_name: string;
  billing_cycle: BillingCycle;
  amount_cents: number;
  allow_installments?: boolean;
  installments?: number;
  payment_method: PaymentMethod;
  allowed_payment_methods?: PaymentMethod[];
  gateway: GatewayProvider;
  card_gateway?: GatewayProvider;
  pix_gateway?: GatewayProvider;
  card_brand?: string;
  card_last4?: string;
  due_date: string;
  last_paid_at?: string;
  adhesion_paid?: boolean;
  adhesion_paid_at?: string;
  next_invoice_date?: string;
  status: InvoiceStatus;
  compliance_status: ComplianceStatus;
  current_invoice?: InvoiceItem;
  history: InvoiceItem[];
  gateways_configured: Record<string, boolean>;
  card_sdk?: TransparentSDKConfig;
};

export type BillingPlan = {
  id: string;
  tenant_id?: string | null;
  manager_id?: string | null;
  category?: PlanCategory;
  preset_code?: string;
  is_preset?: boolean;
  name: string;
  description?: string;
  billing_cycle: BillingCycle;
  amount_cents: number;
  stage_amount_cents?: number;
  is_unified?: boolean;
  covered_stages?: AdhesionStageKey[];
  stage_breakdown?: Partial<Record<AdhesionStageKey, number>>;
  allow_installments?: boolean;
  allowed_payment_methods: PaymentMethod[];
  active: boolean;
  created_at: string;
  updated_at: string;
};

// ── CQRS Adhesion & Billing Read Models ──────────────────────────────────────

export type PeripheralItem = {
  name: string;
  amount_cents: number;
};

export type AcquiredEquipment = {
  id: string;
  label: string;
  tracker_model: string;
  serial_number?: string;
  device_id?: string;
  motorcycle_id?: string;
  vehicle_plate?: string;
  equipment_plan_id?: string;
  equipment_plan_name: string;
  equipment_amount_cents: number;
  peripherals?: PeripheralItem[];
  peripherals_description?: string;
  peripherals_amount_cents?: number;
  installation_plan_id?: string;
  installation_plan_name?: string;
  installation_amount_cents: number;
  data_plan_id?: string;
  data_plan_name: string;
  data_plan_cycle: BillingCycle;
  data_plan_amount_cents: number;
  allow_installments?: boolean;
  allowed_payment_methods: PaymentMethod[];
  notes?: string;
  created_at: string;
  updated_at: string;
};

export type StageChargeView = {
  invoice_id: string;
  equipment_id?: string;
  plan_name: string;
  billing_cycle: BillingCycle;
  amount_cents: number;
  stage_amount_cents?: number;
  is_unified?: boolean;
  covered_stages?: AdhesionStageKey[];
  stage_breakdown?: Partial<Record<AdhesionStageKey, number>>;
  allow_installments?: boolean;
  installments?: number;
  status: InvoiceStatus;
  payment_method: PaymentMethod;
  allowed_payment_methods: PaymentMethod[];
  gateway_provider: GatewayProvider;
  checkout_url?: string;
  pix_copy_paste?: string;
  due_date: string;
  paid_at?: string;
  approved_by?: string;
  notes?: string;
  created_at: string;
};

export type TimelineStepView = {
  step_number: number;
  key: AdhesionStageKey;
  title: string;
  subtitle: string;
  description: string;
  plan_category: PlanCategory;
  default_cycle: BillingCycle;
  status: AdhesionStageStatus;
  is_green: boolean;
  unlocked: boolean;
  waived?: boolean;
  waived_reason?: string;
  suggested_amount_cents: number;
  suggested_label?: string;
  billed_amount_cents: number;
  paid_amount_cents: number;
  open_charges_count: number;
  allowed_payment_methods: PaymentMethod[];
  charges: StageChargeView[];
  approved_at?: string;
  approved_by?: string;
};

export type OnboardingReadModel = {
  id: string;
  rider_id: string;
  user_id: string;
  tenant_id?: string;
  manager_id?: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  customer_tax_id?: string;
  registration_status: string;
  overall_status: OnboardingStatus;
  progress_percent: number;
  completed_stages: number;
  total_billable_stages: number;
  active_stage_key: AdhesionStageKey;
  is_all_ready: boolean;
  billed_total_cents: number;
  paid_total_cents: number;
  pending_total_cents: number;
  recurring_monthly_cents: number;
  equipment_count: number;
  equipments: AcquiredEquipment[];
  timeline: TimelineStepView[];
  unified_charges?: StageChargeView[];
  contract_summary?: ContractAcceptanceSummary;
  completed_at?: string;
  version: number;
  updated_at: string;
};

export type OnboardingPortfolioResponse = {
  total_customers: number;
  not_started: number;
  in_progress: number;
  awaiting_payment: number;
  all_ready: number;
  approved_revenue_cents: number;
  pending_revenue_cents: number;
  recurring_monthly_cents: number;
  customers: OnboardingReadModel[];
};

export type VehicleOptionView = {
  id: string;
  display_name: string;
  license_plate: string;
  year: number;
  color: string;
};

export type DeviceOptionView = {
  id: string;
  serial_number: string;
  protocol: string;
  status: string;
  motorcycle_id?: string;
};

export type CustomerOnboardingDetailResponse = {
  onboarding: OnboardingReadModel;
  customer_vehicles: VehicleOptionView[];
  available_devices: DeviceOptionView[];
};

export type CatalogPlansResponse = {
  plans: BillingPlan[];
  by_category: Partial<Record<PlanCategory, BillingPlan[]>>;
};
