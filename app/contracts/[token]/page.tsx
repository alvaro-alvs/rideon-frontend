"use client";

import { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileSignature,
  FileText,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  MapPin,
  Search,
  Send,
  ShieldCheck,
  XCircle,
} from "lucide-react";

import {
  buildPdfUrls,
  ContractPdfFrame,
  ContractPdfPreviewModal,
} from "@/app/components/contracts/contract-pdf-preview-modal";
import { RideOnLogo } from "@/app/components/rideon-logo";
import { contractPublicApi } from "@/hooks/use-contracts";
import { formatCurrencyCents } from "@/lib/financial-format";
import type {
  CustomerContractPreview,
  RequestOTPResult,
} from "@/lib/types/contract";

function formatCepMask(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

function formatCpfCnpjMask(raw: string): string {
  const d = raw.replace(/\D/g, "").slice(0, 14);
  if (d.length <= 11) {
    if (d.length <= 3) return d;
    if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
    if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
    return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9, 11)}`;
  }
  if (d.length <= 12) {
    return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8)}`;
  }
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12, 14)}`;
}

function formatCnpjDisplay(raw?: string): string {
  const d = (raw || "").replace(/\D/g, "");
  if (d.length !== 14) return raw || "70.086.510/0001-09";
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12, 14)}`;
}

type ViaCepResponse = {
  cep?: string;
  logradouro?: string;
  complemento?: string;
  bairro?: string;
  localidade?: string;
  uf?: string;
  ibge?: string;
  erro?: boolean | string;
};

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

  // Form states
  const [signerTaxId, setSignerTaxId] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [street, setStreet] = useState("");
  const [number, setNumber] = useState("");
  const [complement, setComplement] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [city, setCity] = useState("");
  const [stateUf, setStateUf] = useState("");
  const [cityIbgeCode, setCityIbgeCode] = useState("");

  // ViaCEP lookup state
  const [cepLoading, setCepLoading] = useState(false);
  const [cepFeedback, setCepFeedback] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);
  const lastQueriedCepRef = useRef("");
  const cepAbortRef = useRef<AbortController | null>(null);

  const [otpChannel, setOtpChannel] = useState<"email" | "sms_whatsapp">(
    "email",
  );
  const [otpInfo, setOtpInfo] = useState<RequestOTPResult | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [sendingOtp, setSendingOtp] = useState(false);

  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [actionError, setActionError] = useState("");
  const [readerTab, setReaderTab] = useState<"text" | "pdf">("text");
  const [pdfModalOpen, setPdfModalOpen] = useState(false);

  const applyLoadedPreview = useCallback((data: CustomerContractPreview) => {
    setPreview(data);
    const rawDoc = data.contract.signer_snapshot?.document_number || "";
    if (rawDoc && !rawDoc.includes("*")) {
      setSignerTaxId(formatCpfCnpjMask(rawDoc));
    }
    const addr = data.contract.signer_snapshot?.address;
    if (addr) {
      if (addr.postal_code) {
        const clean = addr.postal_code.replace(/\D/g, "");
        if (clean.length === 8) lastQueriedCepRef.current = clean;
        setPostalCode(formatCepMask(addr.postal_code));
      }
      if (addr.street) setStreet(addr.street);
      if (addr.number) setNumber(addr.number);
      if (addr.complement) setComplement(addr.complement);
      if (addr.neighborhood) setNeighborhood(addr.neighborhood);
      if (addr.city) setCity(addr.city);
      if (addr.state) setStateUf(addr.state);
      if (addr.city_ibge_code) setCityIbgeCode(addr.city_ibge_code);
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
      cepAbortRef.current?.abort();
    };
  }, [token, applyLoadedPreview]);

  const lookupViaCep = useCallback(async (rawCep: string, force = false) => {
    const digits = rawCep.replace(/\D/g, "");
    if (digits.length !== 8) {
      if (force) {
        setCepFeedback({
          kind: "error",
          text: "Informe um CEP válido com 8 dígitos para consultar.",
        });
      }
      return;
    }
    if (!force && lastQueriedCepRef.current === digits) {
      return;
    }

    lastQueriedCepRef.current = digits;
    cepAbortRef.current?.abort();
    const controller = new AbortController();
    cepAbortRef.current = controller;

    setCepLoading(true);
    setCepFeedback(null);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`, {
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error("Falha ao consultar serviço ViaCEP.");
      }
      const data = (await res.json()) as ViaCepResponse;
      if (data.erro === true || data.erro === "true") {
        setCepFeedback({
          kind: "error",
          text: "CEP não encontrado na base do ViaCEP. Preencha o endereço manualmente.",
        });
        return;
      }

      if (data.logradouro) setStreet(data.logradouro);
      if (data.bairro) setNeighborhood(data.bairro);
      if (data.localidade) setCity(data.localidade);
      if (data.uf) setStateUf(data.uf.toUpperCase());
      if (data.complemento) {
        setComplement((prev) => prev || data.complemento || "");
      }
      if (data.ibge) setCityIbgeCode(data.ibge);

      setCepFeedback({
        kind: "success",
        text: "Endereço localizado e preenchido via ViaCEP.",
      });
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") return;
      setCepFeedback({
        kind: "error",
        text: "Não foi possível consultar o ViaCEP agora. Preencha os campos manualmente.",
      });
    } finally {
      setCepLoading(false);
    }
  }, []);

  const handleCepChange = (value: string) => {
    const masked = formatCepMask(value);
    setPostalCode(masked);
    const digits = masked.replace(/\D/g, "");
    if (digits.length < 8) {
      lastQueriedCepRef.current = "";
      setCepFeedback(null);
    } else if (digits.length === 8) {
      void lookupViaCep(digits, false);
    }
  };

  const handleRequestOtp = async () => {
    setSendingOtp(true);
    setActionError("");
    try {
      const res = await contractPublicApi.requestOtp(token, otpChannel);
      setOtpInfo(res);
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
    if (!signerTaxId.trim()) {
      setActionError("Informe seu CPF ou CNPJ para qualificação contratual.");
      return;
    }
    if (!otpCode.trim()) {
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
      const hasAnyAddress =
        street.trim() || postalCode.trim() || city.trim() || stateUf.trim();
      const res = await contractPublicApi.acceptByToken(token, {
        otp_code: otpCode.trim(),
        signer_tax_id: signerTaxId.trim(),
        address: hasAnyAddress
          ? {
              postal_code: postalCode.trim(),
              street: street.trim(),
              number: number.trim(),
              complement: complement.trim() || undefined,
              neighborhood: neighborhood.trim(),
              city: city.trim(),
              city_ibge_code: cityIbgeCode.trim() || undefined,
              state: stateUf.trim().toUpperCase(),
            }
          : undefined,
        accepted_terms: true,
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
    let m2mMonthlyCents = 0;
    let m2mYearlyCents = 0;
    for (const it of items) {
      if (it.equipment_ownership === "sale") {
        equipCents += it.equipment_reference_cents || 0;
      }
      installCents += it.installation_amount_cents || 0;
      if ((it.data_plan_cycle || "").toLowerCase() === "yearly") {
        m2mYearlyCents += it.data_plan_amount_cents || 0;
      } else {
        m2mMonthlyCents += it.data_plan_amount_cents || 0;
      }
    }
    const totalAdhesionCents =
      c.fiscal_modality === "equipment_sale_and_service"
        ? equipCents + installCents
        : installCents;

    return {
      equipCents,
      installCents,
      totalAdhesionCents,
      m2mMonthlyCents,
      m2mYearlyCents,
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
              Formalização Eletrônica Auditável PAdES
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

        {/* Accepted Banner */}
        {isAccepted && (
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
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-border/60 bg-card/90 p-4">
              <span className="text-[11px] font-medium text-muted-foreground">
                {adhesionFinancials.isCompleteAdhesion
                  ? "Aquisição de Equipamentos"
                  : "Regime do Equipamento"}
              </span>
              <p className="mt-1 font-mono text-base font-bold text-foreground">
                {adhesionFinancials.isCompleteAdhesion
                  ? formatCurrencyCents(adhesionFinancials.equipCents)
                  : contract.fiscal_modality === "comodato_and_service"
                    ? "Comodato (Sem custo)"
                    : "Equipamento Próprio"}
              </p>
            </div>

            <div className="rounded-2xl border border-border/60 bg-card/90 p-4">
              <span className="text-[11px] font-medium text-muted-foreground">
                Serviço de Instalação Técnica
              </span>
              <p className="mt-1 font-mono text-base font-bold text-foreground">
                {formatCurrencyCents(adhesionFinancials.installCents)}
              </p>
              {adhesionFinancials.isCompleteAdhesion && (
                <span className="mt-0.5 inline-block text-[10px] font-semibold text-emerald-400">
                  Sempre incluso na Adesão
                </span>
              )}
            </div>

            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.08] p-4">
              <span className="text-[11px] font-semibold text-emerald-300">
                Valor Total da Adesão
              </span>
              <p className="mt-1 font-mono text-lg font-extrabold text-emerald-200">
                {formatCurrencyCents(adhesionFinancials.totalAdhesionCents)}
              </p>
              <span className="mt-0.5 block text-[10px] text-emerald-100/75">
                {adhesionFinancials.m2mMonthlyCents > 0
                  ? `+ Plano M2M ${formatCurrencyCents(adhesionFinancials.m2mMonthlyCents)}/mês`
                  : adhesionFinancials.m2mYearlyCents > 0
                    ? `+ Plano M2M ${formatCurrencyCents(adhesionFinancials.m2mYearlyCents)}/ano`
                    : "Conforme plano M2M vinculado"}
              </span>
            </div>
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
              <div className="max-h-[480px] overflow-y-auto rounded-2xl border border-white/[0.06] bg-background/75 p-5 font-sans text-xs leading-relaxed whitespace-pre-wrap text-foreground/90">
                {contract.rendered_body}
              </div>
            )}
          </div>
        )}

        {/* Electronic Acceptance Form */}
        {canSign && (
          <form
            onSubmit={handleAccept}
            className="space-y-5 rounded-3xl border border-border/60 bg-card/95 p-5 sm:p-7"
          >
            <div>
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-foreground">
                <FileSignature className="size-5 text-primary" />
                Confirmar Aceite Eletrônico
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Assinatura eletrônica avançada com validade jurídica plena (MP
                2.200-2/2001 e Art. 784, § 4º do CPC).
              </p>
            </div>

            {/* Step 1: Signer CPF/CNPJ & ViaCEP Address */}
            <div className="space-y-3 rounded-2xl bg-white/[0.025] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <MapPin className="size-3.5 text-primary" />
                  Qualificação Civil e Endereço Fiscal (Busca por CEP via ViaCEP)
                </span>
                {cepLoading && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-primary">
                    <Loader2 className="size-3 animate-spin" />
                    Consultando ViaCEP...
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-5">
                  <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                    CPF ou CNPJ do Titular *
                  </label>
                  <input
                    type="text"
                    required
                    value={signerTaxId}
                    onChange={(e) =>
                      setSignerTaxId(formatCpfCnpjMask(e.target.value))
                    }
                    placeholder={
                      preview.has_prefilled_tax_id
                        ? "Confirme seu CPF ou CNPJ completo"
                        : "000.000.000-00"
                    }
                    className="w-full rounded-xl border border-border/70 bg-background px-3.5 py-2.5 font-mono text-xs text-foreground focus:border-primary focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                    CEP (preenchimento automático)
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={9}
                      value={postalCode}
                      onChange={(e) => handleCepChange(e.target.value)}
                      placeholder="00000-000"
                      className="w-full rounded-xl border border-border/70 bg-background px-3.5 py-2.5 font-mono text-xs text-foreground focus:border-primary focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={cepLoading}
                      onClick={() => void lookupViaCep(postalCode, true)}
                      title="Buscar endereço pelo CEP (ViaCEP)"
                      className="inline-flex shrink-0 items-center justify-center rounded-xl border border-border/70 bg-white/[0.06] px-3 text-xs font-semibold text-foreground transition hover:bg-white/[0.12] disabled:opacity-50 cursor-pointer"
                    >
                      {cepLoading ? (
                        <Loader2 className="size-3.5 animate-spin text-primary" />
                      ) : (
                        <Search className="size-3.5 text-primary" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="sm:col-span-3">
                  <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                    Estado (UF)
                  </label>
                  <input
                    type="text"
                    maxLength={2}
                    value={stateUf}
                    onChange={(e) => setStateUf(e.target.value.toUpperCase())}
                    placeholder="UF"
                    className="w-full rounded-xl border border-border/70 bg-background px-3 py-2.5 text-center font-mono text-xs uppercase text-foreground focus:border-primary focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-6">
                  <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                    Logradouro / Rua
                  </label>
                  <input
                    type="text"
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    placeholder="Preenchido pelo CEP ou informe manualmente"
                    className="w-full rounded-xl border border-border/70 bg-background px-3.5 py-2.5 text-xs text-foreground focus:border-primary focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                    Número
                  </label>
                  <input
                    type="text"
                    value={number}
                    onChange={(e) => setNumber(e.target.value)}
                    placeholder="123"
                    className="w-full rounded-xl border border-border/70 bg-background px-3 py-2.5 text-xs text-foreground focus:border-primary focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                    Bairro
                  </label>
                  <input
                    type="text"
                    value={neighborhood}
                    onChange={(e) => setNeighborhood(e.target.value)}
                    placeholder="Centro"
                    className="w-full rounded-xl border border-border/70 bg-background px-3.5 py-2.5 text-xs text-foreground focus:border-primary focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-7">
                  <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                    Cidade
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Preenchida pelo CEP"
                    className="w-full rounded-xl border border-border/70 bg-background px-3.5 py-2.5 text-xs text-foreground focus:border-primary focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-5">
                  <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                    Complemento (opcional)
                  </label>
                  <input
                    type="text"
                    value={complement}
                    onChange={(e) => setComplement(e.target.value)}
                    placeholder="Apto, Sala, Bloco..."
                    className="w-full rounded-xl border border-border/70 bg-background px-3.5 py-2.5 text-xs text-foreground focus:border-primary focus:outline-none"
                  />
                </div>
              </div>

              {cepFeedback && (
                <p
                  className={`text-[11px] font-medium ${
                    cepFeedback.kind === "success"
                      ? "text-emerald-300"
                      : "text-amber-300"
                  }`}
                >
                  {cepFeedback.text}
                </p>
              )}
            </div>

            {/* Step 2: 6-digit OTP Challenge */}
            <div className="space-y-3 rounded-2xl bg-white/[0.03] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <KeyRound className="size-4 text-emerald-400" />
                  <span>Validação por Código Único (OTP de 6 dígitos)</span>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <select
                    value={otpChannel}
                    onChange={(e) =>
                      setOtpChannel(e.target.value as "email" | "sms_whatsapp")
                    }
                    className="rounded-lg border border-border/70 bg-background px-2.5 py-1.5 text-xs text-foreground focus:outline-none"
                  >
                    <option value="email">Receber por E-mail</option>
                    <option value="sms_whatsapp">Receber por Celular</option>
                  </select>

                  <button
                    type="button"
                    disabled={sendingOtp}
                    onClick={() => void handleRequestOtp()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.08] px-3 py-1.5 text-xs font-semibold text-foreground transition hover:bg-white/[0.14] cursor-pointer disabled:opacity-50"
                  >
                    <Send className="size-3.5 text-primary" />
                    {sendingOtp
                      ? "Enviando..."
                      : otpInfo
                        ? "Reenviar Código"
                        : "Enviar Código"}
                  </button>
                </div>
              </div>

              {otpInfo && (
                <p className="text-[11px] text-emerald-300">
                  Código enviado para{" "}
                  <strong>{otpInfo.destination_masked}</strong>.
                  {otpInfo.dev_otp_preview && (
                    <span className="ml-2 rounded-md bg-emerald-500/20 px-2 py-0.5 font-mono text-[11px]">
                      Ambiente de teste • OTP: {otpInfo.dev_otp_preview}
                    </span>
                  )}
                </p>
              )}

              <div className="max-w-xs">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) =>
                    setOtpCode(e.target.value.replace(/\D/g, ""))
                  }
                  placeholder="Digite os 6 dígitos"
                  className="w-full rounded-xl border border-border/70 bg-background px-4 py-2.5 font-mono text-sm font-bold tracking-widest text-foreground focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            {/* Step 3: Explicit Legal Consent */}
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-white/[0.025] p-3.5 text-xs">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-0.5 size-4 rounded accent-primary cursor-pointer"
              />
              <span className="leading-relaxed text-muted-foreground">
                Declaro que li integralmente e concordo com todas as cláusulas
                do instrumento acima, reconhecendo como válida e autêntica minha
                assinatura eletrônica nos termos da MP nº 2.200-2/2001 e do Art.
                784, § 4º do Código de Processo Civil.
              </span>
            </label>

            {actionError && (
              <div className="flex items-center gap-2 rounded-2xl bg-rose-500/12 px-4 py-3 text-xs text-rose-300">
                <AlertCircle className="size-4 shrink-0" />
                <span>{actionError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                disabled={declining || submitting}
                onClick={() => void handleDecline()}
                className="rounded-xl px-3 py-2 text-xs font-medium text-muted-foreground transition hover:bg-rose-500/10 hover:text-rose-300 cursor-pointer"
              >
                {declining ? "Registrando..." : "Recusar termos"}
              </button>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-500 disabled:opacity-50 cursor-pointer"
              >
                <CheckCircle2 className="size-4" />
                {submitting
                  ? "Selando PDF & Registrando Aceite..."
                  : "Aceitar e Assinar Contrato"}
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
