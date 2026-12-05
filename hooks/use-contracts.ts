import type {
  AuditChainVerificationResult,
  ContractAuditEvent,
  ContractEnvelope,
  ContractTemplate,
  CustomerContractPreview,
  FiscalAddressSnapshot,
  FiscalModality,
  PublicVerificationResponse,
  RequestOTPResult,
  TenantSigningCertificate,
} from "@/lib/types/contract";

async function parseJson<T>(res: Response, fallback: string): Promise<T> {
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const msg =
      body?.error?.message ||
      body?.error?.error?.message ||
      body?.message ||
      fallback;
    throw new Error(msg);
  }
  return body as T;
}

export const contractAdminApi = {
  async listTemplates(onlyActive = true): Promise<{ templates: ContractTemplate[] }> {
    const res = await fetch(
      `/api/admin/contracts/templates${onlyActive ? "?active=true" : ""}`,
      { cache: "no-store" },
    );
    return parseJson(res, "Falha ao carregar modelos de contrato.");
  },

  async issueForRider(
    riderId: string,
    payload: {
      template_id?: string;
      fiscal_modality: FiscalModality;
      signer_tax_id?: string;
      custom_clauses?: string;
      expires_in_days?: number;
    },
  ): Promise<{ contract: ContractEnvelope }> {
    const res = await fetch(
      `/api/admin/contracts/onboardings/${encodeURIComponent(riderId)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
    );
    return parseJson(res, "Falha ao emitir contrato para o cliente.");
  },

  async listRiderContracts(
    riderId: string,
  ): Promise<{ contracts: ContractEnvelope[] }> {
    const res = await fetch(
      `/api/admin/contracts/onboardings/${encodeURIComponent(riderId)}`,
      { cache: "no-store" },
    );
    return parseJson(res, "Falha ao consultar contratos do cliente.");
  },

  async resendContract(contractId: string): Promise<{ contract: ContractEnvelope }> {
    const res = await fetch(
      `/api/admin/contracts/${encodeURIComponent(contractId)}/resend`,
      { method: "POST" },
    );
    return parseJson(res, "Falha ao reenviar contrato.");
  },

  async revokeContract(
    contractId: string,
    reason?: string,
  ): Promise<{ contract: ContractEnvelope }> {
    const res = await fetch(
      `/api/admin/contracts/${encodeURIComponent(contractId)}/revoke`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason || "" }),
      },
    );
    return parseJson(res, "Falha ao revogar contrato.");
  },

  async getAuditTrail(contractId: string): Promise<{
    contract_id: string;
    verification: AuditChainVerificationResult;
    audit_events: ContractAuditEvent[];
  }> {
    const res = await fetch(
      `/api/admin/contracts/${encodeURIComponent(contractId)}/audit`,
      { cache: "no-store" },
    );
    return parseJson(res, "Falha ao consultar trilha de auditoria do contrato.");
  },

  async getTenantCertificate(): Promise<{
    configured: boolean;
    fallback_mode?: string;
    certificate?: TenantSigningCertificate;
  }> {
    const res = await fetch("/api/admin/contracts/tenant-certificate", {
      cache: "no-store",
    });
    return parseJson(res, "Falha ao consultar certificado digital A1.");
  },

  async uploadTenantCertificate(payload: {
    label?: string;
    pfx_base64: string;
    password: string;
  }): Promise<{
    configured: boolean;
    certificate: TenantSigningCertificate;
  }> {
    const res = await fetch("/api/admin/contracts/tenant-certificate", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return parseJson(res, "Falha ao cadastrar certificado A1 (.pfx).");
  },
};

export const contractPublicApi = {
  async previewByToken(
    token: string,
    receipt?: string,
  ): Promise<CustomerContractPreview> {
    const qs = receipt ? `?receipt=${encodeURIComponent(receipt)}` : "";
    const res = await fetch(
      `/api/public/contracts/access/${encodeURIComponent(token)}${qs}`,
      { cache: "no-store" },
    );
    return parseJson(res, "Link de contrato inválido ou expirado.");
  },

  async requestOtp(
    token: string,
    channel: "email" | "sms_whatsapp" = "email",
  ): Promise<RequestOTPResult> {
    const res = await fetch(
      `/api/public/contracts/access/${encodeURIComponent(token)}/otp`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel }),
      },
    );
    return parseJson(res, "Falha ao enviar código de confirmação.");
  },

  async acceptByToken(
    token: string,
    payload: {
      otp_code: string;
      signer_name?: string;
      signer_tax_id: string;
      address?: FiscalAddressSnapshot;
      accepted_terms: boolean;
    },
  ): Promise<{ contract: ContractEnvelope; download_receipt?: string }> {
    const res = await fetch(
      `/api/public/contracts/access/${encodeURIComponent(token)}/accept`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
    );
    return parseJson(res, "Falha ao registrar aceite eletrônico.");
  },

  async declineByToken(
    token: string,
    reason?: string,
  ): Promise<{ contract: ContractEnvelope }> {
    const res = await fetch(
      `/api/public/contracts/access/${encodeURIComponent(token)}/decline`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason || "" }),
      },
    );
    return parseJson(res, "Falha ao recusar contrato.");
  },

  async verifyByCode(code: string): Promise<PublicVerificationResponse> {
    const res = await fetch(
      `/api/public/contracts/verify/${encodeURIComponent(code)}`,
      { cache: "no-store" },
    );
    return parseJson(res, "Código verificador não encontrado.");
  },

  async verifyByFileOrHash(payload: {
    sha256_hex?: string;
    pdf_base64?: string;
  }): Promise<PublicVerificationResponse> {
    const res = await fetch("/api/public/contracts/verify-file", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return parseJson(
      res,
      "Nenhum contrato autêntico corresponde ao hash/arquivo informado.",
    );
  },
};
