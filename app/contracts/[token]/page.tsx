"use client";

import { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ClipboardEvent, FormEvent, KeyboardEvent } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileSignature,
  FileText,
  Fingerprint,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  Mail,
  Send,
  ShieldCheck,
  UserCheck,
  XCircle,
} from "lucide-react";

import {
  buildPdfUrls,
  ContractPdfFrame,
  ContractPdfPreviewModal,
} from "@/app/components/contracts/contract-pdf-preview-modal";
import { RideOnLogo } from "@/app/components/rideon-logo";
import { contractPublicApi } from "@/hooks/use-contracts";
import { formatCNPJ } from "@/lib/cnpj";
import { formatCurrencyCents } from "@/lib/financial-format";
import { formatCpfCnpj, getTaxIdFeedback } from "@/lib/tax-id";
import type {
  CustomerContractPreview,
  RequestOTPResult,
} from "@/lib/types/contract";

function formatCnpjDisplay(raw?: string): string {
  const digits = (raw || "").replace(/\D/g, "");
  if (digits.length !== 14) return raw || "70.086.510/0001-09";
  return formatCNPJ(digits);
}

function SegmentedOtpInput({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
}) {
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: 6 }, (_, idx) => value[idx] || "");

  const updateAt = (idx: number, char: string) => {
    const clean = char.replace(/\D/g, "");
    if (!clean) {
      const next = digits.map((d, i) => (i === idx ? "" : d)).join("");
      onChange(next);
      return;
    }

    if (clean.length > 1) {
      const merged = clean.slice(0, 6);
      onChange(merged);
      const focusIdx = Math.min(merged.length, 5);
      inputsRef.current[focusIdx]?.focus();
      return;
    }

    const nextArr = [...digits];
    nextArr[idx] = clean;
    onChange(nextArr.join("").slice(0, 6));
    if (idx < 5) {
      inputsRef.current[idx + 1]?.focus();
    }
  };

  const handleKeyDown = (idx: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace") {
      if (digits[idx]) {
        e.preventDefault();
        const nextArr = [...digits];
        nextArr[idx] = "";
        onChange(nextArr.join(""));
      } else if (idx > 0) {
        e.preventDefault();
        const nextArr = [...digits];
        nextArr[idx - 1] = "";
        onChange(nextArr.join(""));
        inputsRef.current[idx - 1]?.focus();
      }
      return;
    }
    if (e.key === "ArrowLeft" && idx > 0) {
      e.preventDefault();
      inputsRef.current[idx - 1]?.focus();
    } else if (e.key === "ArrowRight" && idx < 5) {
      e.preventDefault();
      inputsRef.current[idx + 1]?.focus();
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    onChange(pasted);
    const focusIdx = Math.min(pasted.length, 5);
    inputsRef.current[focusIdx]?.focus();
  };

  return (
    <div className="flex items-center gap-2">
      {digits.map((digit, idx) => (
        <input
          key={idx}
          ref={(el) => {
            inputsRef.current[idx] = el;
          }}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={6}
          autoComplete={idx === 0 ? "one-time-code" : "off"}
          aria-label={`Dígito ${idx + 1} do código de confirmação`}
          disabled={disabled}
          value={digit}
          onChange={(e) => updateAt(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onPaste={handlePaste}
          onFocus={(e) => e.currentTarget.select()}
          className="h-11 w-10 rounded-xl border border-border/70 bg-background text-center font-mono text-base font-bold text-foreground transition focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/40 disabled:opacity-50 sm:h-12 sm:w-11"
        />
      ))}
    </div>
  );
}

export default function CustomerContractAcceptancePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);

  const [preview, setPreview] = useState<CustomerContractPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [downloadReceipt, setDownloadReceipt] = useState("");

  // Titular identification (no address collection)
  const [signerName, setSignerName] = useState("");
  const [signerTaxId, setSignerTaxId] = useState("");

  // OTP confirmation state (e-mail only)
  const [otpInfo, setOtpInfo] = useState<RequestOTPResult | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [sendingOtp, setSendingOtp] = useState(false);

  // Consent & UI state
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmingDecline, setConfirmingDecline] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [actionError, setActionError] = useState("");
  const [readerTab, setReaderTab] = useState<"text" | "pdf">("text");
  const [pdfModalOpen, setPdfModalOpen] = useState(false);

  const applyLoadedPreview = useCallback((data: CustomerContractPreview) => {
    setPreview(data);

    const fullName = data.contract.signer_snapshot?.full_name || "";
    if (fullName) {
      setSignerName((prev) => prev || fullName);
    }

    const rawDoc = data.contract.signer_snapshot?.document_number || "";
    if (rawDoc && !rawDoc.includes("*")) {
      setSignerTaxId(formatCpfCnpj(rawDoc));
    }

    if (typeof data.otp_cooldown_seconds === "number" && data.otp_cooldown_seconds > 0) {
      setOtpCooldown(data.otp_cooldown_seconds);
    }
  }, []);

  const refreshContract = useCallback(
    async (receiptOverride?: string) => {
      try {
        const data = await contractPublicApi.previewByToken(
          token,
          receiptOverride ?? (downloadReceipt || undefined),
        );
        applyLoadedPreview(data);
      } catch (err) {
        setLoadError(
          err instanceof Error
            ? err.message
            : "Não foi possível carregar este contrato.",
        );
      }
    },
    [token, downloadReceipt, applyLoadedPreview],
  );

  useEffect(() => {
    let active = true;
    contractPublicApi
      .previewByToken(token)
      .then((data) => {
        if (!active) return;
        applyLoadedPreview(data);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(
          err instanceof Error
            ? err.message
            : "Não foi possível carregar este contrato.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token, applyLoadedPreview]);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setOtpCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [otpCooldown]);

  const taxIdFeedback = useMemo(
    () => getTaxIdFeedback(signerTaxId),
    [signerTaxId],
  );
  const isNameValid = signerName.trim().length >= 3;
  const isTaxIdValid = taxIdFeedback.status === "valid";
  const isStep1Done = isNameValid && isTaxIdValid;
  const isStep2Done = otpCode.replace(/\D/g, "").length === 6;

  const emailDestinationMasked = useMemo(() => {
    const emailOpt = preview?.available_otp_channels?.find(
      (c) => c.channel === "email",
    );
    return (
      emailOpt?.destination_masked ||
      preview?.contract.signer_snapshot?.email ||
      ""
    );
  }, [preview]);

  const handleRequestOtp = async () => {
    if (otpCooldown > 0) return;
    setSendingOtp(true);
    setActionError("");
    try {
      const res = await contractPublicApi.requestOtp(token, "email");
      setOtpInfo(res);
      setOtpCooldown(res.cooldown_seconds ?? 30);
      if (res.dev_otp_preview) {
        setOtpCode(res.dev_otp_preview);
      }
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Erro ao solicitar código de confirmação.",
      );
    } finally {
      setSendingOtp(false);
    }
  };

  const handleAccept = async (e: FormEvent) => {
    e.preventDefault();
    if (!isNameValid) {
      setActionError(
        "Informe o nome completo ou razão social do titular (mínimo 3 caracteres).",
      );
      return;
    }
    if (!isTaxIdValid) {
      setActionError(
        taxIdFeedback.message || "Informe um CPF ou CNPJ válido do titular.",
      );
      return;
    }
    const cleanOtp = otpCode.replace(/\D/g, "");
    if (cleanOtp.length !== 6) {
      setActionError(
        "Solicite e informe o código de confirmação de 6 dígitos.",
      );
      return;
    }
    if (!acceptedTerms) {
      setActionError(
        "Marque a confirmação de leitura e concordância com os termos.",
      );
      return;
    }

    setSubmitting(true);
    setActionError("");
    try {
      const clientTimezone =
        Intl.DateTimeFormat().resolvedOptions().timeZone || "";
      const browserLang =
        typeof navigator !== "undefined" ? navigator.language || "" : "";
      const geoHint = [clientTimezone, browserLang].filter(Boolean).join(" • ");

      const res = await contractPublicApi.acceptByToken(token, {
        otp_code: cleanOtp,
        signer_name: signerName.trim(),
        signer_tax_id: signerTaxId.trim(),
        accepted_terms: true,
        client_timezone: clientTimezone || undefined,
        geo_hint: geoHint || undefined,
      });
      const receipt = res.download_receipt || "";
      if (receipt) {
        setDownloadReceipt(receipt);
      }
      await refreshContract(receipt || undefined);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Erro ao confirmar aceite.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecline = async () => {
    setDeclining(true);
    setActionError("");
    try {
      await contractPublicApi.declineByToken(
        token,
        "Recusado pelo cliente na página de aceite",
      );
      setConfirmingDecline(false);
      await refreshContract();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Erro ao registrar recusa.",
      );
    } finally {
      setDeclining(false);
    }
  };

  const adhesionFinancials = useMemo(() => {
    const c = preview?.contract;
    const items = c?.items_snapshot ?? [];
    if (!c || items.length === 0) return null;

    let equipCents = 0;
    let installCents = 0;
    for (const it of items) {
      if (it.equipment_ownership === "sale") {
        equipCents += it.equipment_reference_cents || 0;
      }
      installCents += it.installation_amount_cents || 0;
    }
    const totalAdhesionCents =
      c.fiscal_modality === "equipment_sale_and_service"
        ? equipCents + installCents
        : installCents;

    return {
      installCents,
      totalAdhesionCents,
      isCompleteAdhesion: c.fiscal_modality === "equipment_sale_and_service",
    };
  }, [preview]);

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background p-6 text-sm text-muted-foreground">
        <RideOnLogo />
        <div className="flex items-center gap-2 text-xs">
          <Loader2 className="size-4 animate-spin text-primary" />
          <span>Carregando instrumento contratual...</span>
        </div>
      </div>
    );
  }

  if (loadError || !preview) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-background p-6">
        <RideOnLogo href="/" />
        <div className="w-full max-w-md rounded-3xl border border-border/70 bg-card p-6 text-center shadow-xl">
          <AlertCircle className="mx-auto size-10 text-rose-400" />
          <h1 className="mt-3 font-display text-lg font-bold text-foreground">
            Link Indisponível
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            {loadError || "Este link de contrato é inválido ou expirou."}
          </p>
        </div>
      </div>
    );
  }

  const { contract, effective_status: status } = preview;
  const isAccepted = status === "accepted";
  const canSign = status === "awaiting_acceptance" || status === "viewed";
  const isRestricted = Boolean(preview.access_restricted);
  const canDownloadPdf = preview.can_download_pdf !== false && !isRestricted;
  const receiptQs = downloadReceipt
    ? `?receipt=${encodeURIComponent(downloadReceipt)}`
    : "";
  const pdfDownloadHref = `/api/public/contracts/access/${encodeURIComponent(token)}/pdf${receiptQs}`;
  const verifyHref = `/contracts/verify/${encodeURIComponent(contract.integrity.verification_code)}`;
  const issuerLegal =
    contract.issuer_snapshot.legal_name || "OXX Digital Solutions";
  const issuerCnpj = formatCnpjDisplay(contract.issuer_snapshot.cnpj);
  const maskedPrefilledDoc = contract.signer_snapshot?.document_number;

  return (
    <div className="min-h-screen bg-background px-4 py-8 text-foreground sm:px-6">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Top Brand & Trust Header */}
        <div className="rounded-3xl border border-border/60 bg-card/95 p-5 shadow-lg sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.07] pb-4">
            <div className="flex flex-wrap items-center gap-3.5">
              <RideOnLogo href="/" />
              <span className="hidden h-6 w-px bg-white/10 sm:inline-block" />
              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <Building2 className="size-3.5 text-primary/80" />
                <span>
                  <strong className="text-foreground">{issuerLegal}</strong> •
                  CNPJ <span className="font-mono">{issuerCnpj}</span>
                </span>
              </div>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-300">
              <Lock className="size-3" />
              Aceite Eletrônico Auditável PAdES
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <h1 className="font-display text-xl font-bold sm:text-2xl">
                {contract.title}
              </h1>
              <p className="text-xs text-muted-foreground">
                Contrato{" "}
                <span className="font-mono font-semibold text-foreground">
                  {contract.contract_number}
                </span>{" "}
                • Verificador{" "}
                <span className="font-mono text-foreground">
                  {contract.integrity.verification_code}
                </span>
              </p>
            </div>

            {canDownloadPdf && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPdfModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-primary/35 bg-primary/15 px-3.5 py-2.5 text-xs font-semibold text-foreground transition hover:bg-primary/25 cursor-pointer"
                >
                  <Eye className="size-4 text-primary" />
                  Visualizar PDF
                </button>
                <a
                  href={pdfDownloadHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.06] px-4 py-2.5 text-xs font-semibold text-foreground transition hover:bg-white/[0.12]"
                >
                  <Download className="size-4 text-primary" />
                  {isAccepted ? "Baixar PDF Assinado" : "Baixar Minuta PDF"}
                </a>
              </div>
            )}
          </div>
        </div>

        {/* Accepted Banner + Evidence Receipt */}
        {isAccepted && (
          <div className="space-y-4">
            <div className="rounded-3xl border border-emerald-500/25 bg-gradient-to-r from-emerald-500/20 via-emerald-500/10 to-card p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-500 text-white">
                    <ShieldCheck className="size-6" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="font-display text-lg font-bold text-emerald-300">
                      Contrato Aceito e Assinado Digitalmente!
                    </h2>
                    <p className="text-xs text-emerald-100/80">
                      Aceite registrado em{" "}
                      {contract.accepted_at
                        ? new Date(contract.accepted_at).toLocaleString("pt-BR")
                        : "—"}{" "}
                      com selo criptográfico PAdES e trilha imutável SHA-256.
                    </p>
                    <p className="font-mono text-[11px] text-emerald-200/80">
                      Código Verificador: {contract.integrity.verification_code}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {canDownloadPdf ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setPdfModalOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.1] px-3.5 py-2.5 text-xs font-semibold text-foreground transition hover:bg-white/[0.16] cursor-pointer"
                      >
                        <Eye className="size-4 text-emerald-300" />
                        Visualizar PDF
                      </button>
                      <a
                        href={pdfDownloadHref}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-500"
                      >
                        <Download className="size-4" />
                        Baixar Via Assinada (PDF)
                      </a>
                    </>
                  ) : (
                    <Link
                      href="/login"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-500"
                    >
                      <LogIn className="size-4" />
                      Entrar para Baixar PDF
                    </Link>
                  )}
                  <Link
                    href={verifyHref}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.08] px-3.5 py-2.5 text-xs font-semibold text-foreground transition hover:bg-white/[0.14]"
                  >
                    <ExternalLink className="size-3.5" />
                    Verificar Autenticidade
                  </Link>
                </div>
              </div>
              {isRestricted && (
                <p className="mt-3 rounded-xl bg-black/25 px-3.5 py-2 text-[11px] text-emerald-100/80">
                  Por proteção aos seus dados (LGPD), o texto completo e o PDF de
                  contratos já assinados ficam protegidos após o encerramento do
                  link público. Acesse sua conta em{" "}
                  <strong className="text-white">Financeiro &gt; Contratos</strong>{" "}
                  para baixar sua via assinada a qualquer momento.
                </p>
              )}
            </div>

            {!isRestricted && contract.acceptance && (
              <div className="rounded-3xl border border-border/60 bg-card/90 p-5 sm:p-6">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-300">
                    <Fingerprint className="size-4" />
                    Registro de Evidências do Aceite
                  </h3>
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                    {contract.acceptance.consent_version || "MP 2.200-2/2001"}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
                  <div className="rounded-2xl bg-white/[0.03] p-3">
                    <span className="block text-[10px] text-muted-foreground">
                      Titular Identificado
                    </span>
                    <strong className="mt-0.5 block text-foreground">
                      {contract.acceptance.signer_name_snapshot ||
                        contract.signer_snapshot.full_name}
                    </strong>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {contract.acceptance.signer_tax_id_masked ||
                        formatCpfCnpj(contract.signer_snapshot.document_number)}
                    </span>
                  </div>

                  <div className="rounded-2xl bg-white/[0.03] p-3">
                    <span className="block text-[10px] text-muted-foreground">
                      Confirmação por Código (OTP)
                    </span>
                    <strong className="mt-0.5 block text-foreground">
                      E-mail • {contract.acceptance.otp_destination_masked}
                    </strong>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      Validado em{" "}
                      {new Date(
                        contract.acceptance.otp_verified_at_utc,
                      ).toLocaleString("pt-BR")}
                    </span>
                  </div>

                  <div className="rounded-2xl bg-white/[0.03] p-3">
                    <span className="block text-[10px] text-muted-foreground">
                      Data / Hora do Aceite
                    </span>
                    <strong className="mt-0.5 block text-foreground">
                      {new Date(
                        contract.acceptance.accepted_at_utc,
                      ).toLocaleString("pt-BR")}
                    </strong>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {contract.acceptance.accepted_at_utc}
                    </span>
                  </div>

                  <div className="rounded-2xl bg-white/[0.03] p-3 sm:col-span-2 lg:col-span-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="text-muted-foreground">
                        Hash da Evidência (SHA-256):{" "}
                        <strong className="font-mono text-foreground">
                          {contract.acceptance.evidence_digest_sha256}
                        </strong>
                      </span>
                      {contract.acceptance.accepted_body_sha256 && (
                        <span className="text-muted-foreground">
                          SHA-256 do Texto:{" "}
                          <strong className="font-mono text-foreground">
                            {contract.acceptance.accepted_body_sha256.slice(0, 16)}
                            …
                          </strong>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Declined / Expired / Revoked Banner */}
        {!isAccepted && !canSign && (
          <div className="flex items-center gap-3 rounded-2xl border border-rose-500/25 bg-rose-500/12 p-5 text-xs text-rose-200">
            <XCircle className="size-5 shrink-0 text-rose-400" />
            <div>
              <strong className="block text-sm text-rose-300">
                {status === "declined"
                  ? "Contrato recusado"
                  : status === "expired"
                    ? "Prazo para aceite expirado"
                    : "Contrato revogado ou substituído"}
              </strong>
              <span>
                Por segurança, o conteúdo completo não fica mais acessível por
                este link. Caso precise de uma nova via atualizada, solicite ao
                responsável pelo seu atendimento.
              </span>
            </div>
          </div>
        )}

        {/* Adhesion Financial Summary Strip */}
        {adhesionFinancials && !isRestricted && (
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.08] px-5 py-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold text-emerald-300">
                Valor Total da Adesão
              </span>
              {(adhesionFinancials.installCents > 0 ||
                adhesionFinancials.isCompleteAdhesion) && (
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                  Instalação inclusa
                </span>
              )}
            </div>
            <p className="mt-1 font-mono text-xl font-extrabold text-emerald-200">
              {formatCurrencyCents(adhesionFinancials.totalAdhesionCents)}
            </p>
          </div>
        )}

        {/* Contract Document Reader */}
        {!isRestricted && contract.rendered_body && (
          <div className="rounded-3xl border border-border/60 bg-card/90 p-5 sm:p-7">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-foreground">
                  Documento do Contrato
                </span>
                {canDownloadPdf && (
                  <div className="inline-flex rounded-xl border border-white/[0.08] bg-background/70 p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setReaderTab("text")}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition cursor-pointer ${
                        readerTab === "text"
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <FileText className="size-3" />
                      Texto
                    </button>
                    <button
                      type="button"
                      onClick={() => setReaderTab("pdf")}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition cursor-pointer ${
                        readerTab === "pdf"
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Eye className="size-3" />
                      Visualizar PDF
                    </button>
                  </div>
                )}
              </div>
              {contract.integrity.unsigned_pdf_sha256 && (
                <span className="font-mono text-[11px]">
                  SHA-256: {contract.integrity.unsigned_pdf_sha256.slice(0, 16)}
                  …
                </span>
              )}
            </div>
            {readerTab === "pdf" && canDownloadPdf ? (
              <ContractPdfFrame
                key={buildPdfUrls(pdfDownloadHref).inlineUrl}
                inlineUrl={buildPdfUrls(pdfDownloadHref).inlineUrl}
                downloadUrl={buildPdfUrls(pdfDownloadHref).downloadUrl}
                title={contract.title}
                heightClassName="h-[540px]"
              />
            ) : (
              <div className="max-h-[460px] overflow-y-auto rounded-2xl border border-white/[0.06] bg-background/75 p-5 font-sans text-xs leading-relaxed whitespace-pre-wrap text-foreground/90">
                {contract.rendered_body}
              </div>
            )}
          </div>
        )}

        {/* Streamlined 3-Step Electronic Acceptance Form (No Address) */}
        {canSign && (
          <form
            onSubmit={handleAccept}
            className="space-y-5 rounded-3xl border border-border/60 bg-card/95 p-5 sm:p-7"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 font-display text-lg font-bold text-foreground">
                  <FileSignature className="size-5 text-primary" />
                  Aceite Eletrônico Rápido
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Confirme seus dados, valide o código recebido e finalize sem
                  burocracia (MP 2.200-2/2001 e Art. 784, § 4º do CPC).
                </p>
              </div>

              {/* Compact 3-Step Progress Pills */}
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 ${
                    isStep1Done
                      ? "bg-emerald-500/15 text-emerald-300"
                      : "bg-primary/15 text-primary"
                  }`}
                >
                  {isStep1Done ? <Check className="size-3" /> : "1."}
                  Identificação
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 ${
                    isStep2Done
                      ? "bg-emerald-500/15 text-emerald-300"
                      : isStep1Done
                        ? "bg-primary/15 text-primary"
                        : "bg-white/[0.05] text-muted-foreground"
                  }`}
                >
                  {isStep2Done ? <Check className="size-3" /> : "2."}
                  Código
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 ${
                    acceptedTerms
                      ? "bg-emerald-500/15 text-emerald-300"
                      : isStep2Done
                        ? "bg-primary/15 text-primary"
                        : "bg-white/[0.05] text-muted-foreground"
                  }`}
                >
                  {acceptedTerms ? <Check className="size-3" /> : "3."}
                  Aceite
                </span>
              </div>
            </div>

            {/* Step 1: Titular Identification (Name + CPF/CNPJ only) */}
            <div className="space-y-3 rounded-2xl bg-white/[0.025] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <UserCheck className="size-4 text-primary" />
                  1. Identificação do Titular
                </span>
                {(contract.signer_snapshot?.email ||
                  contract.signer_snapshot?.phone) && (
                  <span className="text-[11px] text-muted-foreground">
                    Contato vinculado:{" "}
                    {[
                      contract.signer_snapshot.email,
                      contract.signer_snapshot.phone,
                    ]
                      .filter(Boolean)
                      .join(" • ")}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-7">
                  <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                    Nome completo ou Razão social *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    value={signerName}
                    onChange={(e) => setSignerName(e.target.value)}
                    placeholder="Nome do titular conforme documento"
                    className="w-full rounded-xl border border-border/70 bg-background px-3.5 py-2.5 text-xs text-foreground focus:border-primary focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-5">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-muted-foreground">
                      CPF ou CNPJ do Titular *
                    </label>
                    {taxIdFeedback.message && (
                      <span
                        className={`text-[10px] font-semibold ${
                          taxIdFeedback.status === "valid"
                            ? "text-emerald-400"
                            : taxIdFeedback.status === "invalid"
                              ? "text-rose-400"
                              : "text-muted-foreground"
                        }`}
                      >
                        {taxIdFeedback.message}
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={signerTaxId}
                    onChange={(e) =>
                      setSignerTaxId(formatCpfCnpj(e.target.value))
                    }
                    placeholder={
                      preview.has_prefilled_tax_id
                        ? "Confirme seu CPF ou CNPJ completo"
                        : "000.000.000-00 ou 00.000.000/0000-00"
                    }
                    className="w-full rounded-xl border border-border/70 bg-background px-3.5 py-2.5 font-mono text-xs text-foreground focus:border-primary focus:outline-none"
                  />
                  {preview.has_prefilled_tax_id &&
                    maskedPrefilledDoc &&
                    maskedPrefilledDoc.includes("*") && (
                      <span className="mt-1 block text-[10px] text-muted-foreground">
                        Titular cadastrado: {maskedPrefilledDoc}
                      </span>
                    )}
                </div>
              </div>
            </div>

            {/* Step 2: 6-digit Code Confirmation */}
            <div className="space-y-3 rounded-2xl bg-white/[0.03] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <KeyRound className="size-4 text-emerald-400" />
                  <span>2. Confirmação por Código (6 dígitos)</span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {emailDestinationMasked && (
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-[11px] text-muted-foreground">
                      <Mail className="size-3 text-primary" />
                      E-mail:{" "}
                      <strong className="font-mono text-foreground">
                        {emailDestinationMasked}
                      </strong>
                    </span>
                  )}

                  <button
                    type="button"
                    disabled={sendingOtp || otpCooldown > 0}
                    onClick={() => void handleRequestOtp()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.08] px-3.5 py-2 text-xs font-semibold text-foreground transition hover:bg-white/[0.14] cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {sendingOtp ? (
                      <Loader2 className="size-3.5 animate-spin text-primary" />
                    ) : otpCooldown > 0 ? (
                      <Clock className="size-3.5 text-muted-foreground" />
                    ) : (
                      <Send className="size-3.5 text-primary" />
                    )}
                    {sendingOtp
                      ? "Enviando..."
                      : otpCooldown > 0
                        ? `Reenviar em ${otpCooldown}s`
                        : otpInfo
                          ? "Reenviar Código"
                          : "Enviar Código"}
                  </button>
                </div>
              </div>

              {otpInfo && (
                <p className="text-[11px] text-emerald-300">
                  Código enviado para{" "}
                  <strong>{otpInfo.destination_masked}</strong> (válido por 10
                  min).
                  {otpInfo.dev_otp_preview && (
                    <span className="ml-2 rounded-md bg-emerald-500/20 px-2 py-0.5 font-mono text-[11px]">
                      Sandbox • Código: {otpInfo.dev_otp_preview}
                    </span>
                  )}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <SegmentedOtpInput
                  value={otpCode}
                  onChange={setOtpCode}
                  disabled={submitting}
                />
                <span className="text-[11px] text-muted-foreground">
                  {otpInfo
                    ? "Digite ou cole os 6 dígitos recebidos."
                    : "Clique em “Enviar Código” para receber seu código."}
                </span>
              </div>
            </div>

            {/* Step 3: Consent & Automatic Evidence Recording */}
            <div className="space-y-3">
              <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-white/[0.025] p-4 text-xs">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="mt-0.5 size-4 rounded accent-primary cursor-pointer"
                />
                <span className="leading-relaxed text-muted-foreground">
                  Declaro que li integralmente e concordo com todas as cláusulas
                  do instrumento acima, confirmando minha identidade como
                  titular e reconhecendo a validade jurídica deste aceite
                  eletrônico nos termos da{" "}
                  <strong className="text-foreground">
                    MP nº 2.200-2/2001, Lei nº 14.063/2020 e Art. 784, § 4º do
                    CPC
                  </strong>
                  .
                </span>
              </label>

              <div className="flex items-start gap-2.5 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-[11px] text-muted-foreground">
                <Fingerprint className="mt-0.5 size-4 shrink-0 text-emerald-400" />
                <span>
                  <strong className="text-foreground">
                    Registro automático de evidências:
                  </strong>{" "}
                  ao confirmar, gravamos de forma imutável seu nome, CPF/CNPJ,
                  código OTP validado, data/hora, IP, dispositivo/fuso horário e
                  o selo criptográfico SHA-256 + PAdES do PDF.
                </span>
              </div>
            </div>

            {actionError && (
              <div className="flex items-center gap-2 rounded-2xl bg-rose-500/12 px-4 py-3 text-xs text-rose-300">
                <AlertCircle className="size-4 shrink-0" />
                <span>{actionError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              {confirmingDecline ? (
                <div className="flex flex-wrap items-center gap-2 rounded-xl bg-rose-500/10 px-3 py-1.5 text-xs">
                  <span className="text-rose-200">Confirmar recusa?</span>
                  <button
                    type="button"
                    disabled={declining || submitting}
                    onClick={() => void handleDecline()}
                    className="rounded-lg bg-rose-600 px-2.5 py-1 font-semibold text-white transition hover:bg-rose-500 cursor-pointer disabled:opacity-50"
                  >
                    {declining ? "Recusando..." : "Sim, recusar"}
                  </button>
                  <button
                    type="button"
                    disabled={declining}
                    onClick={() => setConfirmingDecline(false)}
                    className="rounded-lg px-2 py-1 text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={declining || submitting}
                  onClick={() => setConfirmingDecline(true)}
                  className="rounded-xl px-3 py-2 text-xs font-medium text-muted-foreground transition hover:bg-rose-500/10 hover:text-rose-300 cursor-pointer"
                >
                  Recusar termos
                </button>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-500 disabled:opacity-50 cursor-pointer"
              >
                <CheckCircle2 className="size-4" />
                {submitting
                  ? "Registrando Evidências & Selando PDF..."
                  : "Confirmar Aceite Eletrônico"}
              </button>
            </div>
          </form>
        )}
      </div>

      <ContractPdfPreviewModal
        open={pdfModalOpen}
        onClose={() => setPdfModalOpen(false)}
        pdfUrl={pdfDownloadHref}
        title={contract.title}
        contractNumber={contract.contract_number}
        isSigned={isAccepted}
      />
    </div>
  );
}
