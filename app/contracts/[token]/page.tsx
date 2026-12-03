"use client";

import { use, useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileSignature,
  KeyRound,
  Lock,
  Send,
  ShieldCheck,
  XCircle,
} from "lucide-react";

import { contractPublicApi } from "@/hooks/use-contracts";
import type {
  CustomerContractPreview,
  RequestOTPResult,
} from "@/lib/types/contract";

export default function CustomerContractAcceptancePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);

  const [preview, setPreview] = useState<CustomerContractPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  // Form states
  const [signerTaxId, setSignerTaxId] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [street, setStreet] = useState("");
  const [number, setNumber] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [city, setCity] = useState("");
  const [stateUf, setStateUf] = useState("");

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

  const applyLoadedPreview = useCallback((data: CustomerContractPreview) => {
    setPreview(data);
    if (data.contract.signer_snapshot.document_number) {
      setSignerTaxId(data.contract.signer_snapshot.document_number);
    }
    const addr = data.contract.signer_snapshot.address;
    if (addr) {
      setPostalCode(addr.postal_code || "");
      setStreet(addr.street || "");
      setNumber(addr.number || "");
      setNeighborhood(addr.neighborhood || "");
      setCity(addr.city || "");
      setStateUf(addr.state || "");
    }
  }, []);

  const refreshContract = useCallback(async () => {
    try {
      const data = await contractPublicApi.previewByToken(token);
      applyLoadedPreview(data);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "Não foi possível carregar este contrato.",
      );
    }
  }, [token, applyLoadedPreview]);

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
      await contractPublicApi.acceptByToken(token, {
        otp_code: otpCode.trim(),
        signer_tax_id: signerTaxId.trim(),
        address: street.trim()
          ? {
              postal_code: postalCode.trim(),
              street: street.trim(),
              number: number.trim(),
              neighborhood: neighborhood.trim(),
              city: city.trim(),
              state: stateUf.trim().toUpperCase(),
            }
          : undefined,
        accepted_terms: true,
      });
      await refreshContract();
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

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6 text-sm text-muted-foreground">
        Carregando instrumento contratual...
      </div>
    );
  }

  if (loadError || !preview) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="w-full max-w-md rounded-3xl bg-card p-6 text-center shadow-xl">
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
  const pdfDownloadHref = `/api/public/contracts/access/${encodeURIComponent(token)}/pdf`;
  const verifyHref = `/contracts/verify/${encodeURIComponent(contract.integrity.verification_code)}`;

  return (
    <div className="min-h-screen bg-background px-4 py-8 text-foreground sm:px-6">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Top Trust Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-card/90 p-5 sm:p-6">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-0.5 text-[11px] font-semibold text-emerald-300">
              <Lock className="size-3" />
              Ambiente Seguro de Formalização Eletrônica
            </div>
            <h1 className="font-display text-xl font-bold sm:text-2xl">
              {contract.title}
            </h1>
            <p className="text-xs text-muted-foreground">
              Emitido por{" "}
              <strong className="text-foreground">
                {contract.issuer_snapshot.legal_name}
              </strong>{" "}
              • Contrato{" "}
              <span className="font-mono text-foreground">
                {contract.contract_number}
              </span>
            </p>
          </div>

          <a
            href={pdfDownloadHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.06] px-4 py-2.5 text-xs font-semibold text-foreground transition hover:bg-white/[0.12]"
          >
            <Download className="size-4 text-primary" />
            {isAccepted ? "Baixar PDF Assinado" : "Baixar Minuta PDF"}
          </a>
        </div>

        {/* Accepted Banner */}
        {isAccepted && (
          <div className="rounded-3xl bg-gradient-to-r from-emerald-500/20 via-emerald-500/10 to-card p-6">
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
                <a
                  href={pdfDownloadHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-500"
                >
                  <Download className="size-4" />
                  Baixar Via Assinada (PDF)
                </a>
                <Link
                  href={verifyHref}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.08] px-3.5 py-2.5 text-xs font-semibold text-foreground transition hover:bg-white/[0.14]"
                >
                  <ExternalLink className="size-3.5" />
                  Verificar Autenticidade
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* Declined / Expired / Revoked Banner */}
        {!isAccepted && !canSign && (
          <div className="flex items-center gap-3 rounded-2xl bg-rose-500/12 p-5 text-xs text-rose-200">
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
                Caso precise de uma nova via atualizada, solicite ao responsável
                pelo seu atendimento.
              </span>
            </div>
          </div>
        )}

        {/* Contract Document Reader */}
        <div className="rounded-3xl bg-card/90 p-5 sm:p-7">
          <div className="mb-3 flex items-center justify-between text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">
              Texto Integral do Instrumento
            </span>
            <span className="font-mono text-[11px]">
              SHA-256: {contract.integrity.unsigned_pdf_sha256.slice(0, 16)}…
            </span>
          </div>
          <div className="max-h-[460px] overflow-y-auto rounded-2xl bg-background/70 p-5 font-sans text-xs leading-relaxed whitespace-pre-wrap text-foreground/90">
            {contract.rendered_body}
          </div>
        </div>

        {/* Electronic Acceptance Form */}
        {canSign && (
          <form
            onSubmit={handleAccept}
            className="space-y-5 rounded-3xl bg-card/95 p-5 sm:p-7"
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

            {/* Step 1: Signer CPF/CNPJ & Optional Address */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="sm:col-span-5">
                <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                  CPF ou CNPJ do Titular *
                </label>
                <input
                  type="text"
                  required
                  value={signerTaxId}
                  onChange={(e) => setSignerTaxId(e.target.value)}
                  placeholder="000.000.000-00"
                  className="w-full rounded-xl bg-background px-3.5 py-2.5 font-mono text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                  CEP (opcional)
                </label>
                <input
                  type="text"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="00000-000"
                  className="w-full rounded-xl bg-background px-3.5 py-2.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div className="sm:col-span-4">
                <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                  Cidade / UF (opcional)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Cidade"
                    className="col-span-2 rounded-xl bg-background px-3 py-2.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <input
                    type="text"
                    maxLength={2}
                    value={stateUf}
                    onChange={(e) => setStateUf(e.target.value.toUpperCase())}
                    placeholder="UF"
                    className="rounded-xl bg-background px-2.5 py-2.5 text-center font-mono text-xs uppercase text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
              </div>

              {preview.requires_address && (
                <>
                  <div className="sm:col-span-6">
                    <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                      Logradouro / Rua (para qualificação fiscal)
                    </label>
                    <input
                      type="text"
                      value={street}
                      onChange={(e) => setStreet(e.target.value)}
                      placeholder="Ex: Av. Brasil"
                      className="w-full rounded-xl bg-background px-3.5 py-2.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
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
                      className="w-full rounded-xl bg-background px-3 py-2.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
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
                      className="w-full rounded-xl bg-background px-3.5 py-2.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </div>
                </>
              )}
            </div>

            {/* Step 2: 6-digit OTP Challenge */}
            <div className="rounded-2xl bg-white/[0.03] p-4 space-y-3">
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
                    className="rounded-lg bg-background px-2.5 py-1.5 text-xs text-foreground focus:outline-none"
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
                  className="w-full rounded-xl bg-background px-4 py-2.5 font-mono text-sm font-bold tracking-widest text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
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
    </div>
  );
}
