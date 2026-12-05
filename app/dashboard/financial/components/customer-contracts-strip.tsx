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
} from "lucide-react";

import { ContractPdfPreviewModal } from "@/app/components/contracts/contract-pdf-preview-modal";
import type { ContractEnvelope } from "@/lib/types/contract";

export function CustomerContractsStrip() {
  const [contracts, setContracts] = useState<ContractEnvelope[]>([]);
  const [pdfPreviewOpen, setPdfPreviewOpen] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/contracts/me", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return null;
        return res.json().catch(() => null);
      })
      .then((body) => {
        if (!active || !Array.isArray(body?.contracts)) return;
        setContracts(body.contracts);
      })
      .catch(() => {});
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
  if (visible.length === 0) return null;

  const latest = visible[0];
  const isAccepted = latest.status === "accepted";
  const token = latest.access_token;

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-5 py-4 text-xs ${
        isAccepted
          ? "border-emerald-500/25 bg-emerald-500/[0.07]"
          : "border-primary/30 bg-primary/[0.08]"
      }`}
    >
      <div className="flex items-center gap-3">
        <div
          className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${
            isAccepted
              ? "bg-emerald-500/20 text-emerald-400"
              : "bg-primary/20 text-primary"
          }`}
        >
          <FileSignature className="size-4" />
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-foreground">
              {latest.title} ({latest.contract_number})
            </span>
            {isAccepted ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                <CheckCircle2 className="size-2.5" />
                Aceito digitalmente
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                <Clock className="size-2.5" />
                Aguardando seu aceite
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {isAccepted
              ? `Assinado eletronicamente em ${latest.accepted_at ? new Date(latest.accepted_at).toLocaleDateString("pt-BR") : "—"}`
              : "Revise os termos do seu contrato e confirme seu aceite eletrônico."}
          </p>
        </div>
      </div>

      {(isAccepted || token) && (
        <div className="flex flex-wrap items-center gap-2">
          {isAccepted ? (
            <>
              <button
                type="button"
                onClick={() => setPdfPreviewOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.08] px-3 py-2 font-semibold text-foreground transition hover:bg-white/[0.14] cursor-pointer"
              >
                <Eye className="size-3.5 text-emerald-400" />
                Visualizar PDF
              </button>
              <a
                href={`/api/contracts/me/${encodeURIComponent(latest.id)}/pdf`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 font-semibold text-white transition hover:bg-emerald-500"
              >
                <Download className="size-3.5" />
                Baixar PDF Assinado
              </a>
            </>
          ) : (
            token && (
              <Link
                href={`/contracts/${encodeURIComponent(token)}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 font-semibold text-primary-foreground transition hover:opacity-90"
              >
                <ExternalLink className="size-3.5" />
                Ler e Aceitar Contrato
              </Link>
            )
          )}
        </div>
      )}

      {isAccepted && (
        <ContractPdfPreviewModal
          open={pdfPreviewOpen}
          onClose={() => setPdfPreviewOpen(false)}
          pdfUrl={`/api/contracts/me/${encodeURIComponent(latest.id)}/pdf`}
          title={latest.title}
          contractNumber={latest.contract_number}
          isSigned
        />
      )}
    </div>
  );
}
