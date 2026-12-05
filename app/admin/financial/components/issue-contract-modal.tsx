"use client";

import { useEffect, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileSignature,
  KeyRound,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";

import { contractAdminApi } from "@/hooks/use-contracts";
import type {
  ContractEnvelope,
  ContractTemplate,
  FiscalModality,
  TenantSigningCertificate,
} from "@/lib/types/contract";

interface IssueContractModalProps {
  open: boolean;
  riderId: string;
  customerName: string;
  initialTaxId?: string;
  canManageCertificate?: boolean;
  onClose: () => void;
  onIssued: (envelope: ContractEnvelope) => void;
}

const MODALITY_OPTIONS: Array<{
  id: FiscalModality;
  title: string;
  fiscalBadge: string;
  desc: string;
}> = [
  {
    id: "equipment_sale_and_service",
    title: "Contrato de Adesão Completo — Rastreador + Instalação Inclusa + M2M",
    fiscalBadge: "NF-e Hardware + Inst. Inclusa + NFS-e M2M",
    desc: "Aquisição definitiva do rastreador com serviço de instalação técnica obrigatoriamente incluso na Adesão, Valor Total da Adesão e plano M2M.",
  },
  {
    id: "comodato_and_service",
    title: "Comodato de Rastreador + Monitoramento M2M",
    fiscalBadge: "CFOP 5.908 • Súmula 573 STF",
    desc: "Empréstimo gratuito do módulo rastreador (sem ICMS na remessa) cumulado com instalação e plano M2M.",
  },
  {
    id: "service_m2m_only",
    title: "Apenas Conectividade e Plataforma M2M",
    fiscalBadge: "Serviço / NFS-e",
    desc: "Para veículos cujo módulo rastreador já pertence previamente ao contratante.",
  },
];

export function IssueContractModal(props: IssueContractModalProps) {
  if (!props.open) return null;
  return (
    <IssueContractDialog
      key={`${props.riderId}:${props.initialTaxId || ""}`}
      {...props}
    />
  );
}

function IssueContractDialog({
  riderId,
  customerName,
  initialTaxId = "",
  canManageCertificate = false,
  onClose,
  onIssued,
}: IssueContractModalProps) {
  const [templates, setTemplates] = useState<ContractTemplate[]>([]);
  const [selectedModality, setSelectedModality] = useState<FiscalModality>(
    "equipment_sale_and_service",
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [signerTaxId, setSignerTaxId] = useState(initialTaxId);
  const [customClauses, setCustomClauses] = useState("");
  const [expiresInDays, setExpiresInDays] = useState(15);
  const [issuing, setIssuing] = useState(false);
  const [error, setError] = useState("");

  // Optional Tenant e-CNPJ A1 ICP-Brasil certificate state
  const [showCertPanel, setShowCertPanel] = useState(false);
  const [certStatus, setCertStatus] = useState<{
    configured: boolean;
    certificate?: TenantSigningCertificate;
  } | null>(null);
  const [pfxBase64, setPfxBase64] = useState("");
  const [pfxFileName, setPfxFileName] = useState("");
  const [pfxPassword, setPfxPassword] = useState("");
  const [uploadingCert, setUploadingCert] = useState(false);
  const [certMsg, setCertMsg] = useState("");

  useEffect(() => {
    let active = true;
    contractAdminApi
      .listTemplates(true)
      .then((res) => {
        if (!active) return;
        const list = res.templates ?? [];
        setTemplates(list);
        const match = list.find(
          (t) => t.fiscal_modality === "equipment_sale_and_service",
        );
        if (match) setSelectedTemplateId(match.id);
      })
      .catch(() => {});

    contractAdminApi
      .getTenantCertificate()
      .then((st) => {
        if (active) setCertStatus(st);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !issuing) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [issuing, onClose]);

  const handleSelectModality = (mod: FiscalModality) => {
    setSelectedModality(mod);
    const match = templates.find((t) => t.fiscal_modality === mod);
    if (match) setSelectedTemplateId(match.id);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setPfxFileName(f.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPfxBase64(reader.result);
      }
    };
    reader.readAsDataURL(f);
  };

  const handleUploadCert = async () => {
    if (!pfxBase64 || !pfxPassword) {
      setError("Selecione o arquivo .pfx/.p12 e informe a senha do certificado A1.");
      return;
    }
    setUploadingCert(true);
    setError("");
    setCertMsg("");
    try {
      const res = await contractAdminApi.uploadTenantCertificate({
        label: pfxFileName,
        pfx_base64: pfxBase64,
        password: pfxPassword,
      });
      setCertStatus({ configured: true, certificate: res.certificate });
      setPfxPassword("");
      setPfxBase64("");
      setCertMsg("Certificado e-CNPJ A1 salvo e criptografado com sucesso!");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao validar certificado A1.",
      );
    } finally {
      setUploadingCert(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setIssuing(true);
    setError("");
    try {
      const res = await contractAdminApi.issueForRider(riderId, {
        template_id: selectedTemplateId || undefined,
        fiscal_modality: selectedModality,
        signer_tax_id: signerTaxId.trim() || undefined,
        custom_clauses: customClauses.trim() || undefined,
        expires_in_days: expiresInDays,
      });
      onIssued(res.contract);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Falha ao emitir contrato.",
      );
    } finally {
      setIssuing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !issuing) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border/70 px-5 py-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
              <ShieldCheck className="size-3" />
              Assinatura Auditável PAdES • Sem Custo ao Cliente
            </div>
            <h2 className="mt-1 font-display text-base font-bold text-foreground">
              Emitir Contrato para Aceite
            </h2>
            <p className="text-xs text-muted-foreground">
              Cliente:{" "}
              <strong className="text-foreground">{customerName}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={issuing}
            className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-secondary hover:text-foreground cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 text-xs">
            {/* Fiscal Modality Picker */}
            <div className="space-y-2">
              <label className="block font-semibold text-muted-foreground">
                Natureza Jurídica e Respaldo Fiscal
              </label>
              <div className="space-y-2">
                {MODALITY_OPTIONS.map((opt) => {
                  const selected = selectedModality === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectModality(opt.id)}
                      className={`w-full rounded-xl border p-3 text-left transition cursor-pointer ${
                        selected
                          ? "border-primary bg-primary/10"
                          : "border-border bg-background/60 hover:border-border/90"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-foreground">
                          {opt.title}
                        </span>
                        <span className="rounded-full bg-white/[0.07] px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                          {opt.fiscalBadge}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {opt.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional CPF/CNPJ & Expiration */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="sm:col-span-7">
                <label className="mb-1 block font-semibold text-muted-foreground">
                  CPF ou CNPJ do Cliente (opcional agora)
                </label>
                <input
                  type="text"
                  value={signerTaxId}
                  onChange={(e) => setSignerTaxId(e.target.value)}
                  placeholder="Solicitado ao cliente no aceite caso vazio"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-xs text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none"
                />
              </div>
              <div className="sm:col-span-5">
                <label className="mb-1 block font-semibold text-muted-foreground">
                  Validade do Link
                </label>
                <select
                  value={expiresInDays}
                  onChange={(e) => setExpiresInDays(Number(e.target.value))}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-xs text-foreground focus:border-primary focus:outline-none"
                >
                  <option value={7}>7 dias</option>
                  <option value={15}>15 dias (Padrão)</option>
                  <option value={30}>30 dias</option>
                </select>
              </div>
            </div>

            {/* Optional Custom Clauses */}
            <div>
              <label className="mb-1 block font-semibold text-muted-foreground">
                Cláusulas / Observações Específicas (opcional)
              </label>
              <textarea
                rows={2}
                value={customClauses}
                onChange={(e) => setCustomClauses(e.target.value)}
                placeholder="Ex: Fidelidade comercial de 12 meses para isenção de instalação..."
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none"
              />
            </div>

            {/* PAdES Seal Info & Optional ICP-Brasil A1 Configuration */}
            <div className="rounded-xl bg-white/[0.03] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <KeyRound className="size-3.5 text-emerald-400" />
                  <span className="font-semibold text-foreground">
                    Selo Digital PAdES:{" "}
                    {certStatus?.configured && certStatus.certificate ? (
                      <span className="text-emerald-400">
                        {certStatus.certificate.is_icp_brasil
                          ? "e-CNPJ A1 ICP-Brasil Ativo"
                          : certStatus.certificate.subject_cn}
                      </span>
                    ) : (
                      <span className="text-sky-300">
                        Certificado Institucional da Plataforma
                      </span>
                    )}
                  </span>
                </div>

                {canManageCertificate && (
                  <button
                    type="button"
                    onClick={() => setShowCertPanel((v) => !v)}
                    className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                  >
                    {showCertPanel
                      ? "Ocultar certificado A1"
                      : "Configurar e-CNPJ A1 (.pfx)"}
                  </button>
                )}
              </div>

              {certStatus?.configured && certStatus.certificate && !showCertPanel && (
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Titular: {certStatus.certificate.subject_cn} • Válido até{" "}
                  {new Date(certStatus.certificate.valid_until).toLocaleDateString(
                    "pt-BR",
                  )}
                </p>
              )}

              {showCertPanel && canManageCertificate && (
                <div className="mt-3 space-y-2.5 border-t border-white/[0.06] pt-3">
                  <p className="text-[11px] text-muted-foreground">
                    Envie o certificado digital <strong>e-CNPJ A1 (.pfx/.p12)</strong>{" "}
                    da sua empresa para selar os PDFs aceitos no padrão{" "}
                    <strong>ICP-Brasil PAdES</strong> (verificável em{" "}
                    <code>validar.iti.gov.br</code>). Cifrado em repouso com AES-256-GCM.
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                    <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-border bg-background/60 px-3 py-2 text-[11px] font-medium text-foreground hover:border-primary sm:col-span-6">
                      <Upload className="size-3.5 text-primary" />
                      <span className="truncate">
                        {pfxFileName || "Selecionar .pfx / .p12"}
                      </span>
                      <input
                        type="file"
                        accept=".pfx,.p12,application/x-pkcs12"
                        onChange={handleFileChange}
                        className="hidden"
                      />
                    </label>
                    <input
                      type="password"
                      value={pfxPassword}
                      onChange={(e) => setPfxPassword(e.target.value)}
                      placeholder="Senha do PFX"
                      className="rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground focus:border-primary focus:outline-none sm:col-span-4"
                    />
                    <button
                      type="button"
                      disabled={uploadingCert}
                      onClick={() => void handleUploadCert()}
                      className="rounded-xl bg-emerald-600 px-3 py-2 text-[11px] font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 cursor-pointer sm:col-span-2"
                    >
                      {uploadingCert ? "..." : "Salvar"}
                    </button>
                  </div>
                </div>
              )}

              {certMsg && (
                <div className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300">
                  <CheckCircle2 className="size-3.5" />
                  <span>{certMsg}</span>
                </div>
              )}
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-xl bg-rose-500/10 px-3 py-2.5 text-rose-300">
                <AlertCircle className="size-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-border/70 bg-background/40 px-5 py-3.5 text-xs">
            <span className="text-[11px] text-muted-foreground">
              Nenhuma cobrança será gerada ao cliente.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={issuing}
                className="rounded-xl border border-border px-4 py-2 font-semibold text-muted-foreground transition hover:bg-secondary hover:text-foreground cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={issuing}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                <FileSignature className="size-3.5" />
                {issuing ? "Emitindo..." : "Emitir & Gerar Link"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
