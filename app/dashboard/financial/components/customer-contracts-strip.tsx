"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileSignature,
  Lock,
  ShieldCheck,
} from "lucide-react";

import { ContractPdfPreviewModal } from "@/app/components/contracts/contract-pdf-preview-modal";
import type { ContractEnvelope } from "@/lib/types/contract";

function formatShortDate(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("pt-BR");
}

export function CustomerContractsStrip() {
  const [contracts, setContracts] = useState<ContractEnvelope[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [pdfPreviewOpen, setPdfPreviewOpen] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/contracts/me", {
      cache: "no-store",
      credentials: "same-origin",
    })
      .then(async (res) => {
        if (!res.ok) return null;
        return res.json().catch(() => null);
      })
      .then((body) => {
        if (!active) return;
        if (Array.isArray(body?.contracts)) {
          setContracts(body.contracts);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const visible = contracts.filter(
    (c) =>
      c.status === "awaiting_acceptance" ||
      c.status === "viewed" ||
      c.status === "accepted",
  );

  if (!loaded) {
    return (
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Lock className="size-3.5 text-muted-foreground/70" />
        <span>Verificando contrato vinculado...</span>
      </div>
    );
  }

  if (visible.length === 0) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
          <ShieldCheck className="size-4 text-muted-foreground/70" />
          <span>Nenhum contrato emitido pelo seu gerente até o momento.</span>
        </div>
      </div>
    );
  }

  const latest = visible[0];
  const isAccepted = latest.status === "accepted";
  const token = latest.access_token;
  const issuerName =
    latest.issuer_snapshot?.trade_name ||
    latest.issuer_snapshot?.legal_name ||
    "Gestor responsável";
  const verificationCode = latest.integrity?.verification_code;
  const activeSha256 =
    (isAccepted
      ? latest.integrity?.signed_pdf_sha256
      : latest.integrity?.unsigned_pdf_sha256) ||
    latest.integrity?.unsigned_pdf_sha256;
  const securePdfUrl = `/api/contracts/me/${encodeURIComponent(latest.id)}/pdf`;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Contrato
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground/80">
            <Lock className="size-3" />
            Acesso restrito ao titular
          </span>
        </div>

        {isAccepted ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-400">
            <CheckCircle2 className="size-3" />
            Assinado digitalmente
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-400">
            <Clock className="size-3" />
            Aguardando aceite
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <FileSignature className="size-4 shrink-0 text-muted-foreground" />
            <span className="font-semibold text-foreground">{latest.title}</span>
            <span className="font-mono text-xs text-muted-foreground">
              {latest.contract_number}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span>Emitido por {issuerName}</span>
            <span>
              {isAccepted
                ? `Assinado em ${formatShortDate(latest.accepted_at)}`
                : `Emitido em ${formatShortDate(latest.issued_at)}`}
            </span>
            {verificationCode && (
              <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                <ShieldCheck className="size-3 text-emerald-400" />
                {verificationCode}
              </span>
            )}
            {latest.integrity?.icp_brasil_sealed && (
              <span className="text-[11px] font-medium text-emerald-400/90">
                Selo PAdES ICP-Brasil
              </span>
            )}
            {activeSha256 && (
              <span className="font-mono text-[11px] text-muted-foreground/75">
                SHA-256 {activeSha256.slice(0, 12)}…
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPdfPreviewOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.05] px-3.5 py-2 text-xs font-semibold text-foreground transition hover:bg-white/[0.1] cursor-pointer"
          >
            <Eye className="size-3.5" />
            {isAccepted ? "Visualizar PDF" : "Visualizar minuta"}
          </button>

          {isAccepted ? (
            <>
              <a
                href={securePdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.09] px-3.5 py-2 text-xs font-semibold text-foreground transition hover:bg-white/[0.15]"
              >
                <Download className="size-3.5" />
                Baixar via assinada
              </a>
              {verificationCode && (
                <Link
                  href={`/contracts/verify/${encodeURIComponent(verificationCode)}`}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-medium text-muted-foreground transition hover:text-foreground"
                >
                  Verificar
                </Link>
              )}
            </>
          ) : (
            token && (
              <Link
                href={`/contracts/${encodeURIComponent(token)}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90"
              >
                <ExternalLink className="size-3.5" />
                Ler e assinar
              </Link>
            )
          )}
        </div>
      </div>

      <ContractPdfPreviewModal
        open={pdfPreviewOpen}
        onClose={() => setPdfPreviewOpen(false)}
        pdfUrl={securePdfUrl}
        title={latest.title}
        contractNumber={latest.contract_number}
        isSigned={isAccepted}
        verificationCode={verificationCode}
        sha256={activeSha256}
      />
    </div>
  );
}
