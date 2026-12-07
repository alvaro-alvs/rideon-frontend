"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Download,
  ExternalLink,
  Loader2,
  ShieldCheck,
  X,
} from "lucide-react";

import { RideOnLogo } from "@/app/components/rideon-logo";

export function buildPdfUrls(rawUrl: string): {
  inlineUrl: string;
  downloadUrl: string;
} {
  if (!rawUrl) return { inlineUrl: "", downloadUrl: "" };
  const sep = rawUrl.includes("?") ? "&" : "?";
  return {
    inlineUrl: `${rawUrl}${sep}inline=1`,
    downloadUrl: rawUrl,
  };
}

interface ContractPdfFrameProps {
  inlineUrl: string;
  downloadUrl: string;
  title: string;
  heightClassName?: string;
}

export function ContractPdfFrame({
  inlineUrl,
  downloadUrl,
  title,
  heightClassName = "h-[520px]",
}: ContractPdfFrameProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!inlineUrl) return;
    let active = true;
    let objectUrl: string | null = null;
    const controller = new AbortController();

    fetch(inlineUrl, {
      cache: "no-store",
      credentials: "same-origin",
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          const errJson = (await res.json().catch(() => null)) as {
            message?: string;
            error?: { message?: string };
          } | null;
          throw new Error(
            errJson?.error?.message ||
              errJson?.message ||
              "Não foi possível carregar a pré-visualização do PDF.",
          );
        }
        const rawBlob = await res.blob();
        const pdfBlob = new Blob([rawBlob], { type: "application/pdf" });
        objectUrl = URL.createObjectURL(pdfBlob);
        if (active) {
          setBlobUrl(objectUrl);
          setLoading(false);
        } else {
          URL.revokeObjectURL(objectUrl);
        }
      })
      .catch((err) => {
        if (!active || (err as { name?: string })?.name === "AbortError") {
          return;
        }
        setError(
          err instanceof Error
            ? err.message
            : "Falha ao carregar o documento PDF.",
        );
        setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [inlineUrl]);

  if (loading) {
    return (
      <div
        className={`flex ${heightClassName} flex-col items-center justify-center gap-3 rounded-2xl border border-white/[0.06] bg-background/70 text-xs text-muted-foreground`}
      >
        <Loader2 className="size-6 animate-spin text-primary" />
        <span>Renderizando pré-visualização do PDF...</span>
      </div>
    );
  }

  if (error || !blobUrl) {
    return (
      <div
        className={`flex ${heightClassName} flex-col items-center justify-center gap-3 rounded-2xl border border-rose-500/25 bg-rose-500/10 p-6 text-center text-xs text-rose-200`}
      >
        <AlertCircle className="size-7 text-rose-400" />
        <p className="max-w-md">{error || "PDF indisponível para exibição."}</p>
        <a
          href={downloadUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.1] px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/[0.18]"
        >
          <Download className="size-3.5" />
          Baixar PDF Diretamente
        </a>
      </div>
    );
  }

  return (
    <div
      className={`overflow-hidden rounded-2xl border border-white/[0.08] bg-zinc-900 ${heightClassName}`}
    >
      <iframe
        src={blobUrl}
        title={title}
        className="h-full w-full border-0 bg-white"
      />
    </div>
  );
}

interface ContractPdfPreviewModalProps {
  open: boolean;
  onClose: () => void;
  pdfUrl: string;
  title: string;
  contractNumber?: string;
  isSigned?: boolean;
  verificationCode?: string;
  sha256?: string;
}

export function ContractPdfPreviewModal({
  open,
  onClose,
  pdfUrl,
  title,
  contractNumber,
  isSigned = false,
  verificationCode,
  sha256,
}: ContractPdfPreviewModalProps) {
  const { inlineUrl, downloadUrl } = useMemo(
    () => buildPdfUrls(pdfUrl),
    [pdfUrl],
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || !pdfUrl) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Pré-visualização do contrato ${contractNumber || ""}`}
        className="flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-border/80 bg-card shadow-2xl"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <RideOnLogo compact />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="truncate font-display text-sm font-bold text-foreground">
                  {title}
                </span>
                {contractNumber && (
                  <span className="rounded-md bg-white/[0.07] px-2 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground">
                    {contractNumber}
                  </span>
                )}
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    isSigned
                      ? "bg-emerald-500/15 text-emerald-300"
                      : "bg-sky-500/15 text-sky-300"
                  }`}
                >
                  {isSigned && <ShieldCheck className="size-2.5" />}
                  {isSigned
                    ? "Via Assinada PAdES"
                    : "Pré-visualização da Minuta"}
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Confira o layout, cláusulas e valores antes de fazer o download.
                {(verificationCode || sha256) && (
                  <span className="ml-2 font-mono text-[10px] text-muted-foreground/80">
                    {verificationCode ? `• Cód. ${verificationCode}` : ""}
                    {sha256 ? ` • SHA-256 ${sha256.slice(0, 12)}…` : ""}
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={inlineUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.07] px-3 py-2 text-xs font-semibold text-foreground transition hover:bg-white/[0.13]"
            >
              <ExternalLink className="size-3.5" />
              <span className="hidden sm:inline">Abrir em Nova Guia</span>
            </a>
            <a
              href={downloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white transition ${
                isSigned
                  ? "bg-emerald-600 hover:bg-emerald-500"
                  : "bg-primary hover:opacity-90"
              }`}
            >
              <Download className="size-3.5" />
              Baixar PDF
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar pré-visualização"
              className="rounded-xl p-2 text-muted-foreground transition hover:bg-white/[0.08] hover:text-foreground cursor-pointer"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 p-3 sm:p-4">
          <ContractPdfFrame
            key={inlineUrl}
            inlineUrl={inlineUrl}
            downloadUrl={downloadUrl}
            title={title}
            heightClassName="h-full"
          />
        </div>
      </div>
    </div>
  );
}
