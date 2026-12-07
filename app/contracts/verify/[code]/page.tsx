"use client";

import { use, useCallback, useEffect, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileCheck2,
  Hash,
  Search,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from "lucide-react";

import { RideOnLogo } from "@/app/components/rideon-logo";
import { contractPublicApi } from "@/hooks/use-contracts";
import type { PublicVerificationResponse } from "@/lib/types/contract";

export default function PublicContractVerifierPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = use(params);

  const [codeInput, setCodeInput] = useState(
    code === "check" ? "" : decodeURIComponent(code),
  );
  const [shaInput, setShaInput] = useState("");
  const [fileName, setFileName] = useState("");
  const [result, setResult] = useState<PublicVerificationResponse | null>(null);
  const [loading, setLoading] = useState(code !== "check");
  const [error, setError] = useState("");

  const verifyCode = useCallback(async (targetCode: string) => {
    const clean = targetCode.trim();
    if (!clean || clean === "check") {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const data = await contractPublicApi.verifyByCode(clean);
      setResult(data);
    } catch (err) {
      setResult(null);
      setError(
        err instanceof Error
          ? err.message
          : "Código verificador não localizado.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!code || code === "check") return;
    let active = true;
    contractPublicApi
      .verifyByCode(decodeURIComponent(code).trim())
      .then((data) => {
        if (active) setResult(data);
      })
      .catch((err) => {
        if (!active) return;
        setResult(null);
        setError(
          err instanceof Error
            ? err.message
            : "Código verificador não localizado.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [code]);

  const handleCodeSearch = async (e: FormEvent) => {
    e.preventDefault();
    await verifyCode(codeInput);
  };

  const handleHashSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!shaInput.trim()) return;
    setLoading(true);
    setError("");
    try {
      const data = await contractPublicApi.verifyByFileOrHash({
        sha256_hex: shaInput.trim(),
      });
      setResult(data);
    } catch (err) {
      setResult(null);
      setError(
        err instanceof Error
          ? err.message
          : "Nenhum documento custodiado corresponde a este hash SHA-256.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handlePdfUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setLoading(true);
    setError("");

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const b64 = typeof reader.result === "string" ? reader.result : "";
        const data = await contractPublicApi.verifyByFileOrHash({
          pdf_base64: b64,
        });
        setResult(data);
      } catch (err) {
        setResult(null);
        setError(
          err instanceof Error
            ? err.message
            : "O arquivo PDF enviado foi alterado ou não pertence a esta base.",
        );
      } finally {
        setLoading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="min-h-screen bg-background px-4 py-10 text-foreground sm:px-6">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Header */}
        <div className="rounded-3xl border border-border/60 bg-card/90 p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] pb-4">
            <RideOnLogo href="/" />
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-0.5 text-[11px] font-semibold text-emerald-300">
              <ShieldCheck className="size-3.5" />
              Validador Público de Integridade Criptográfica e Respaldo Fiscal
            </div>
          </div>
          <h1 className="font-display text-2xl font-bold">
            Auditoria Pública de Contrato Digital (PAdES & Hash-Chain)
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Conferência pública de autoria, integridade SHA-256, selo PAdES
            ICP-Brasil e enquadramento fiscal (Art. 784, § 4º do CPC e MP
            2.200-2/2001).
          </p>

          {/* Lookup Controls */}
          <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-12">
            <form
              onSubmit={handleCodeSearch}
              className="flex gap-2 md:col-span-5"
            >
              <input
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                placeholder="Código (ex: VRF-XXXX-XXXX-XXXX)"
                className="flex-1 rounded-xl bg-background px-3.5 py-2.5 font-mono text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2.5 text-xs font-semibold text-primary-foreground cursor-pointer"
              >
                <Search className="size-3.5" />
                Consultar
              </button>
            </form>

            <form
              onSubmit={handleHashSubmit}
              className="flex gap-2 md:col-span-4"
            >
              <input
                type="text"
                value={shaInput}
                onChange={(e) => setShaInput(e.target.value)}
                placeholder="Ou Hash SHA-256 do PDF..."
                className="flex-1 rounded-xl bg-background px-3.5 py-2.5 font-mono text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
              <button
                type="submit"
                title="Verificar por SHA-256"
                className="inline-flex items-center gap-1 rounded-xl bg-white/[0.08] px-3 py-2.5 text-xs font-semibold text-foreground hover:bg-white/[0.14] cursor-pointer"
              >
                <Hash className="size-3.5" />
              </button>
            </form>

            <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-border bg-background/60 px-3 py-2.5 text-xs font-semibold text-foreground transition hover:border-primary md:col-span-3">
              <Upload className="size-3.5 text-emerald-400" />
              <span className="truncate">
                {fileName || "Conferir Arquivo PDF"}
              </span>
              <input
                type="file"
                accept="application/pdf,.pdf"
                onChange={handlePdfUpload}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {loading && (
          <div className="rounded-3xl bg-card/80 p-8 text-center text-xs text-muted-foreground">
            Verificando assinaturas criptográficas e cadeia de hashes...
          </div>
        )}

        {error && !loading && (
          <div className="flex items-center gap-3 rounded-3xl bg-rose-500/12 p-5 text-xs text-rose-200">
            <AlertCircle className="size-5 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {result && !loading && (
          <div className="space-y-4">
            {/* Authenticity Verdict Banner */}
            <div
              className={`rounded-3xl p-6 ${
                result.authentic
                  ? "bg-gradient-to-r from-emerald-500/20 via-emerald-500/10 to-card"
                  : "bg-rose-500/15"
              }`}
            >
              <div className="flex items-start gap-3.5">
                {result.authentic ? (
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-500 text-white">
                    <CheckCircle2 className="size-6" />
                  </div>
                ) : (
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-rose-500 text-white">
                    <ShieldAlert className="size-6" />
                  </div>
                )}
                <div className="space-y-1">
                  <h2 className="font-display text-lg font-bold text-foreground">
                    {result.authentic
                      ? "Documento Autêntico e Criptograficamente Íntegro"
                      : "Atenção: Divergência Criptográfica Detectada"}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {result.legal_basis}
                  </p>
                </div>
              </div>
            </div>

            {/* Fiscal & Parties Grid */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2.5 rounded-3xl bg-card/90 p-5 text-xs">
                <h3 className="font-semibold text-foreground">
                  Qualificação Fiscal e Objeto
                </h3>
                <div className="space-y-1.5 text-muted-foreground">
                  <div>
                    Contrato:{" "}
                    <strong className="font-mono text-foreground">
                      {result.contract_number}
                    </strong>{" "}
                    ({result.verification_code})
                  </div>
                  <div>
                    Natureza Fiscal:{" "}
                    <strong className="text-emerald-300">
                      {result.fiscal_modality_label}
                    </strong>
                  </div>
                  <div>
                    Contratada (Emissor):{" "}
                    <strong className="text-foreground">
                      {result.issuer_legal_name}
                    </strong>{" "}
                    — CNPJ {result.issuer_cnpj}
                  </div>
                  <div>
                    Signatário (LGPD):{" "}
                    <strong className="text-foreground">
                      {result.signer_name}
                    </strong>{" "}
                    — Doc. {result.signer_document_masked}
                  </div>
                  {result.equipment_serials &&
                    result.equipment_serials.length > 0 && (
                      <div>
                        IMEI(s) / Seriais Vinculados:{" "}
                        <span className="font-mono text-foreground">
                          {result.equipment_serials.join(", ")}
                        </span>
                      </div>
                    )}
                  <div>
                    Guarda Tributária (Art. 173 CTN): até{" "}
                    <strong className="text-foreground">
                      {new Date(result.retention_until).toLocaleDateString(
                        "pt-BR",
                      )}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 rounded-3xl bg-card/90 p-5 text-xs">
                <h3 className="flex items-center gap-1.5 font-semibold text-foreground">
                  <FileCheck2 className="size-4 text-emerald-400" />
                  Prova Criptográfica PAdES & Hash-Chain
                </h3>
                <div className="space-y-1.5 text-muted-foreground">
                  <div>
                    Status do Aceite:{" "}
                    <strong className="uppercase text-foreground">
                      {result.status}
                    </strong>
                    {result.accepted_at
                      ? ` (${new Date(result.accepted_at).toLocaleString("pt-BR")})`
                      : ""}
                  </div>
                  <div>
                    Trilha Hash-Chain:{" "}
                    <strong
                      className={
                        result.audit_chain.valid
                          ? "text-emerald-400"
                          : "text-rose-400"
                      }
                    >
                      {result.audit_chain.valid
                        ? `Íntegra (${result.audit_chain.events_checked} eventos encadeados)`
                        : result.audit_chain.reason}
                    </strong>
                  </div>
                  {result.pades_signature && (
                    <>
                      <div>
                        Assinatura PAdES (CMS/PKCS#7):{" "}
                        <strong
                          className={
                            result.pades_signature.valid
                              ? "text-emerald-400"
                              : "text-rose-400"
                          }
                        >
                          {result.pades_signature.valid
                            ? result.pades_signature.icp_brasil
                              ? "Válida • Certificado ICP-Brasil A1"
                              : "Válida • Selo Institucional X.509"
                            : result.pades_signature.reason}
                        </strong>
                      </div>
                      {result.pades_signature.subject_cn && (
                        <div className="truncate">
                          Certificado: {result.pades_signature.subject_cn}
                        </div>
                      )}
                    </>
                  )}
                  <div className="pt-1 font-mono text-[10px] break-all text-foreground/80">
                    SHA-256 Original: {result.integrity.unsigned_pdf_sha256}
                  </div>
                  {result.integrity.signed_pdf_sha256 && (
                    <div className="font-mono text-[10px] break-all text-emerald-300">
                      SHA-256 PDF Assinado: {result.integrity.signed_pdf_sha256}
                    </div>
                  )}
                  {result.acceptance_summary && (
                    <div className="mt-2 space-y-1 rounded-xl bg-white/[0.03] p-2.5 text-[11px]">
                      <div className="font-semibold text-foreground">
                        Evidências do Aceite Eletrônico (LGPD)
                      </div>
                      <div>
                        Confirmação:{" "}
                        <strong className="text-foreground">
                          E-mail ({result.acceptance_summary.otp_destination_masked})
                        </strong>
                      </div>
                      <div>
                        Método:{" "}
                        <strong className="text-foreground">
                          {result.acceptance_summary.auth_method ===
                          "jwt_plus_otp_plus_tax_id"
                            ? "Sessão Autenticada + Código OTP + CPF/CNPJ"
                            : "Link Seguro + Código OTP + CPF/CNPJ"}
                        </strong>
                      </div>
                      <div className="font-mono text-[10px] break-all text-muted-foreground">
                        SHA-256 Evidência:{" "}
                        {result.acceptance_summary.evidence_digest_sha256}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
