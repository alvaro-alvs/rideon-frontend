"use client";

import { useState } from "react";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileSignature,
  History,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";

import { ContractPdfPreviewModal } from "@/app/components/contracts/contract-pdf-preview-modal";
import { contractAdminApi } from "@/hooks/use-contracts";
import type {
  AuditChainVerificationResult,
  ContractAuditEvent,
} from "@/lib/types/contract";
import type { ContractAcceptanceSummary } from "@/lib/types/financial";

interface ContractAcceptanceCardProps {
  summary?: ContractAcceptanceSummary;
  onOpenIssueModal: () => void;
  onMutated: () => Promise<void> | void;
  onToast: (msg: string) => void;
}

function formatDateTimeShort(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function modalityShortLabel(mod?: string): string {
  if (mod === "equipment_sale_and_service") return "Adesão Completa (Inst. Inclusa + M2M)";
  if (mod === "service_m2m_only") return "Serviço M2M";
  return "Comodato (CFOP 5.908) + M2M";
}

const AUDIT_EVENT_LABELS: Record<string, string> = {
  "contract.issued": "Contrato emitido",
  "contract.resent": "Link reenviado",
  "contract.viewed": "Visualizado pelo cliente",
  "contract.otp_sent": "Código OTP enviado",
  "contract.otp_verified": "Código OTP validado",
  "contract.accepted": "Aceite eletrônico registrado",
  "contract.pdf_sealed": "PDF selado (PAdES)",
  "contract.declined": "Recusado pelo cliente",
  "contract.revoked": "Contrato revogado",
};

function formatAuditEventLabel(type: string): string {
  return AUDIT_EVENT_LABELS[type] || type;
}

export function ContractAcceptanceCard({
  summary,
  onOpenIssueModal,
  onMutated,
  onToast,
}: ContractAcceptanceCardProps) {
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [auditOpen, setAuditOpen] = useState(false);
  const [pdfPreviewOpen, setPdfPreviewOpen] = useState(false);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [auditData, setAuditData] = useState<{
    verification: AuditChainVerificationResult;
    events: ContractAuditEvent[];
  } | null>(null);

  const status = summary?.status || "not_issued";
  const contractId = summary?.contract_id;
  const accessToken = summary?.access_token;

  const acceptanceUrl =
    typeof window !== "undefined" && accessToken
      ? `${window.location.origin}/contracts/${accessToken}`
      : accessToken
        ? `/contracts/${accessToken}`
        : "";

  const verifyUrl = summary?.verification_code
    ? `/contracts/verify/${encodeURIComponent(summary.verification_code)}`
    : "";

  const handleCopyLink = async () => {
    if (!acceptanceUrl) return;
    try {
      await navigator.clipboard.writeText(acceptanceUrl);
      setCopied(true);
      onToast("Link de aceite copiado para enviar ao cliente!");
      setTimeout(() => setCopied(false), 2500);
    } catch {
      onToast("Não foi possível copiar automaticamente.");
    }
  };

  const handleResend = async () => {
    if (!contractId) return;
    setBusy("resend");
    try {
      await contractAdminApi.resendContract(contractId);
      await onMutated();
      onToast("Prazo renovado e reenvio registrado na trilha de auditoria.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Erro ao reenviar contrato.");
    } finally {
      setBusy(null);
    }
  };

  const handleRevoke = async () => {
    if (!contractId) return;
    setBusy("revoke");
    try {
      await contractAdminApi.revokeContract(
        contractId,
        "Revogado pelo gestor no painel de adesão",
      );
      setAuditOpen(false);
      await onMutated();
      onToast("Minuta contratual revogada.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Erro ao revogar contrato.");
    } finally {
      setBusy(null);
    }
  };

  const handleToggleAudit = async () => {
    if (!contractId) return;
    if (auditOpen) {
      setAuditOpen(false);
      return;
    }
    setAuditOpen(true);
    setLoadingAudit(true);
    try {
      const res = await contractAdminApi.getAuditTrail(contractId);
      setAuditData({
        verification: res.verification,
        events: res.audit_events ?? [],
      });
    } catch {
      setAuditData(null);
    } finally {
      setLoadingAudit(false);
    }
  };

  if (status === "not_issued") {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white/[0.025] px-4 py-3 text-xs">
        <div className="flex items-center gap-2.5">
          <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] text-muted-foreground">
            <FileSignature className="size-3.5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-foreground">
                Formalização Contratual
              </span>
              <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                Opcional
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Acompanhe o aceite digital com respaldo fiscal quando desejar emitir contrato.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenIssueModal}
          className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-foreground transition hover:bg-white/[0.11] cursor-pointer"
        >
          <FileSignature className="size-3.5 text-primary" />
          Emitir Contrato
        </button>
      </div>
    );
  }

  const isAccepted = status === "accepted";
  const isViewed = status === "viewed";
  const isPending = status === "awaiting_acceptance" || isViewed;

  return (
    <div
      className={`rounded-2xl p-4 transition-colors ${
        isAccepted
          ? "bg-emerald-500/[0.06]"
          : isPending
            ? "bg-sky-500/[0.05]"
            : "bg-white/[0.03]"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div
            className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl ${
              isAccepted
                ? "bg-emerald-500/20 text-emerald-400"
                : isPending
                  ? "bg-sky-500/20 text-sky-300"
                  : "bg-white/[0.07] text-muted-foreground"
            }`}
          >
            {isAccepted ? (
              <ShieldCheck className="size-4" />
            ) : (
              <FileSignature className="size-4" />
            )}
          </div>

          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-foreground">
                Contrato {summary?.contract_number || ""}
              </span>

              {isAccepted && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                  <CheckCircle2 className="size-2.5" />
                  Aceito pelo cliente
                </span>
              )}
              {isViewed && (
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-sky-300">
                  <Eye className="size-2.5" />
                  Visualizado • Aguardando aceite
                </span>
              )}
              {status === "awaiting_acceptance" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-amber-300">
                  <Clock className="size-2.5" />
                  Aguardando aceite do cliente
                </span>
              )}
              {(status === "declined" ||
                status === "expired" ||
                status === "revoked") && (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-rose-300">
                  <XCircle className="size-2.5" />
                  {status === "declined"
                    ? "Recusado"
                    : status === "expired"
                      ? "Prazo expirado"
                      : "Revogado"}
                </span>
              )}

              <span className="rounded-full bg-white/[0.06] px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                {modalityShortLabel(summary?.fiscal_modality)}
              </span>
            </div>

            <p className="text-[11px] text-muted-foreground">
              {isAccepted ? (
                <>
                  Aceite eletrônico auditável registrado em{" "}
                  <strong className="text-emerald-300">
                    {formatDateTimeShort(summary?.accepted_at)}
                  </strong>
                  {summary?.icp_seal_applied
                    ? " • Selado com e-CNPJ ICP-Brasil (PAdES)"
                    : " • Selado digitalmente em padrão PAdES"}
                </>
              ) : isViewed ? (
                <>
                  Aberto pelo cliente em {formatDateTimeShort(summary?.viewed_at)}.
                  Aguardando confirmação com código OTP.
                </>
              ) : status === "awaiting_acceptance" ? (
                <>
                  Emitido em {formatDateTimeShort(summary?.issued_at)}. Envie o
                  link abaixo para o cliente revisar e aceitar.
                </>
              ) : (
                <>
                  Você pode emitir uma nova revisão contratual a qualquer momento
                  sem impactar o fluxo financeiro.
                </>
              )}
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-1.5">
          {isPending && acceptanceUrl && (
            <>
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1.5 text-[11px] font-semibold text-primary-foreground transition hover:opacity-90 cursor-pointer"
              >
                {copied ? (
                  <Check className="size-3" />
                ) : (
                  <Copy className="size-3" />
                )}
                {copied ? "Link Copiado" : "Copiar Link de Aceite"}
              </button>
              <a
                href={acceptanceUrl}
                target="_blank"
                rel="noreferrer"
                title="Abrir página de aceite do cliente"
                className="inline-flex items-center gap-1 rounded-lg bg-white/[0.06] px-2.5 py-1.5 text-[11px] font-semibold text-foreground transition hover:bg-white/[0.11]"
              >
                <ExternalLink className="size-3" />
                Abrir
              </a>
            </>
          )}

          {contractId && (
            <>
              <button
                type="button"
                onClick={() => setPdfPreviewOpen(true)}
                className="inline-flex items-center gap-1 rounded-lg bg-white/[0.06] px-2.5 py-1.5 text-[11px] font-semibold text-foreground transition hover:bg-white/[0.11] cursor-pointer"
              >
                <Eye className="size-3 text-primary" />
                Visualizar PDF
              </button>
              <a
                href={`/api/admin/contracts/${encodeURIComponent(contractId)}/pdf`}
                target="_blank"
                rel="noreferrer"
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                  isAccepted
                    ? "bg-emerald-600 text-white hover:bg-emerald-500"
                    : "bg-white/[0.06] text-foreground hover:bg-white/[0.11]"
                }`}
              >
                <Download className="size-3" />
                {isAccepted ? "PDF Assinado" : "Minuta PDF"}
              </a>
            </>
          )}

          {contractId && (
            <button
              type="button"
              onClick={() => void handleToggleAudit()}
              className="inline-flex items-center gap-1 rounded-lg bg-white/[0.06] px-2.5 py-1.5 text-[11px] font-semibold text-muted-foreground transition hover:bg-white/[0.11] hover:text-foreground cursor-pointer"
            >
              <History className="size-3" />
              Auditoria
            </button>
          )}

          {isAccepted && verifyUrl && (
            <a
              href={verifyUrl}
              target="_blank"
              rel="noreferrer"
              title="Página pública de verificação fiscal e jurídica"
              className="inline-flex items-center gap-1 rounded-lg bg-white/[0.06] px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 transition hover:bg-white/[0.11]"
            >
              <ShieldCheck className="size-3" />
              Validador
            </a>
          )}

          {isPending && contractId && (
            <>
              <button
                type="button"
                disabled={busy === "resend"}
                onClick={() => void handleResend()}
                title="Renovar prazo e registrar reenvio"
                className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-white/[0.08] hover:text-foreground cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`size-3.5 ${busy === "resend" ? "animate-spin" : ""}`}
                />
              </button>
              <button
                type="button"
                disabled={busy === "revoke"}
                onClick={() => void handleRevoke()}
                className="rounded-lg px-2 py-1 text-[11px] text-muted-foreground transition hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer disabled:opacity-50"
              >
                Revogar
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onOpenIssueModal}
            title={
              isPending
                ? "Emitir nova minuta atualizada substituindo a atual"
                : "Emitir novo contrato"
            }
            className="rounded-lg bg-white/[0.06] px-2.5 py-1.5 text-[11px] font-semibold text-muted-foreground transition hover:bg-white/[0.11] hover:text-foreground cursor-pointer"
          >
            Nova Emissão
          </button>
        </div>
      </div>

      {/* Expandable Forensic SHA-256 Hash-Chain Trail */}
      {auditOpen && (
        <div className="mt-3.5 space-y-2 rounded-xl bg-background/55 p-3 text-[11px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-foreground">
              Trilha Forense de Auditoria (Hash-Chain SHA-256)
            </span>
            {auditData?.verification && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  auditData.verification.valid
                    ? "bg-emerald-500/15 text-emerald-300"
                    : "bg-rose-500/15 text-rose-300"
                }`}
              >
                <ShieldCheck className="size-3" />
                {auditData.verification.valid
                  ? `Integridade Verificada (${auditData.verification.events_checked} eventos)`
                  : "Divergência detectada"}
              </span>
            )}
          </div>

          {loadingAudit ? (
            <p className="py-2 text-muted-foreground">
              Verificando cadeia criptográfica SHA-256...
            </p>
          ) : !auditData || auditData.events.length === 0 ? (
            <p className="py-2 text-muted-foreground">
              Nenhum evento registrado.
            </p>
          ) : (
            <div className="space-y-1.5">
              {auditData.events.map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/[0.025] px-2.5 py-1.5"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[10px] text-primary">
                      #{String(ev.sequence).padStart(2, "0")}
                    </span>
                    <span className="font-semibold text-foreground">
                      {formatAuditEventLabel(ev.event_type)}
                    </span>
                    <span className="text-muted-foreground">
                      {formatDateTimeShort(ev.occurred_at_utc)}
                    </span>
                    {ev.ip_address && (
                      <span className="font-mono text-[10px] text-muted-foreground">
                        IP {ev.ip_address}
                      </span>
                    )}
                    {ev.metadata?.channel && (
                      <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-sky-300">
                        {ev.metadata.channel}
                      </span>
                    )}
                    {ev.metadata?.evidence_sha256 && (
                      <span
                        title={`Evidência SHA-256: ${ev.metadata.evidence_sha256}`}
                        className="rounded bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300"
                      >
                        evid:{ev.metadata.evidence_sha256.slice(0, 10)}…
                      </span>
                    )}
                  </div>
                  <span
                    title={`Event SHA-256: ${ev.event_hash_sha256}`}
                    className="font-mono text-[10px] text-emerald-400/85"
                  >
                    sha256:{ev.event_hash_sha256.slice(0, 16)}…
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {contractId && (
        <ContractPdfPreviewModal
          open={pdfPreviewOpen}
          onClose={() => setPdfPreviewOpen(false)}
          pdfUrl={`/api/admin/contracts/${encodeURIComponent(contractId)}/pdf`}
          title={summary?.template_name || "Contrato Digital RideOn"}
          contractNumber={summary?.contract_number}
          isSigned={isAccepted}
        />
      )}
    </div>
  );
}
