"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Loader2,
  MapPin,
  MessageSquarePlus,
  Phone,
  Radio,
  RotateCcw,
  Send,
  ShieldAlert,
  Terminal,
  UserCheck,
  X,
} from "lucide-react";
import {
  CATEGORY_META,
  RESOLUTION_OPTIONS,
  STATUS_META,
  type OccurrenceDetail,
} from "@/lib/types/occurrences";

interface Props {
  occurrenceId: string | null;
  onClose: () => void;
  onUpdated: () => void;
}

function formatDateTime(iso?: string) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function OccurrenceDetailDrawer({
  occurrenceId,
  onClose,
  onUpdated,
}: Props) {
  const [detail, setDetail] = useState<OccurrenceDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const [noteText, setNoteText] = useState("");
  const [closeMode, setCloseMode] = useState<"resolved" | "false_positive" | null>(
    null,
  );
  const [resolutionCode, setResolutionCode] = useState(RESOLUTION_OPTIONS[0].code);
  const [resolutionNotes, setResolutionNotes] = useState("");
  const [copiedPhone, setCopiedPhone] = useState(false);

  // Experimental TCP command quick tester
  const [showTcpBox, setShowTcpBox] = useState(false);
  const [tcpCmdType, setTcpCmdType] = useState<
    "get_status" | "cut_fuel" | "restore_fuel" | "raw_hex"
  >("get_status");
  const [tcpRawHex, setTcpRawHex] = useState("");
  const [tcpResult, setTcpResult] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!occurrenceId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/occurrences/${occurrenceId}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.message || "Erro ao carregar ocorrência");
      setDetail(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao carregar detalhes");
    } finally {
      setLoading(false);
    }
  }, [occurrenceId]);

  useEffect(() => {
    if (occurrenceId) {
      setCloseMode(null);
      setNoteText("");
      setTcpResult(null);
      void loadDetail();
    } else {
      setDetail(null);
    }
  }, [occurrenceId, loadDetail]);

  if (!occurrenceId) return null;

  const occ = detail?.occurrence;
  const events = detail?.events || [];

  const handleAssignSelf = async () => {
    setActionBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/occurrences/${occurrenceId}/assign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ start_investigating: true }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.message || "Falha ao assumir ocorrência");
      await loadDetail();
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao assumir");
    } finally {
      setActionBusy(false);
    }
  };

  const handleStatusChange = async (
    status: "open" | "investigating" | "resolved" | "false_positive",
    code?: string,
    notes?: string,
  ) => {
    setActionBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/occurrences/${occurrenceId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          resolution_code: code || "",
          resolution_notes: notes || "",
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.message || "Falha ao atualizar status");
      setCloseMode(null);
      setResolutionNotes("");
      await loadDetail();
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao atualizar status");
    } finally {
      setActionBusy(false);
    }
  };

  const handleAddNote = async () => {
    if (!noteText.trim()) return;
    setActionBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/occurrences/${occurrenceId}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: noteText.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.message || "Falha ao adicionar nota");
      setNoteText("");
      await loadDetail();
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar nota");
    } finally {
      setActionBusy(false);
    }
  };

  const handleSendTcpCommand = async () => {
    if (!occ?.motorcycle_id) return;
    setActionBusy(true);
    setTcpResult(null);
    try {
      const payload: Record<string, unknown> =
        tcpCmdType === "raw_hex"
          ? { mode: "raw_hex_frame", raw_hex: tcpRawHex.trim(), auto_fix_crc: true }
          : {};
      const res = await fetch(`/api/motorcycles/${occ.motorcycle_id}/commands`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: tcpCmdType,
          payload,
          confirm_action: true,
          reason: `Ocorrência ${occ.code}`,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setTcpResult(`Falha (${res.status}): ${json?.message || json?.error?.message || "erro ao enviar"}`);
      } else {
        const hexSent = json?.data?.encoded_hex || json?.encoded_hex || "";
        setTcpResult(
          `Comando enviado (status: ${json?.data?.status || "pending"})${hexSent ? ` — HEX: ${hexSent}` : ""}`,
        );
      }
    } catch (err) {
      setTcpResult(err instanceof Error ? err.message : "Erro de rede ao enviar comando");
    } finally {
      setActionBusy(false);
    }
  };

  const cleanPhone = (occ?.customer_phone || "").replace(/\D/g, "");

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-2xl flex-col border-l border-border bg-card shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-muted-foreground">
                {occ?.code || "Carregando..."}
              </span>
              {occ && (
                <>
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${CATEGORY_META[occ.category].badgeClass}`}
                  >
                    {CATEGORY_META[occ.category].label}
                  </span>
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${STATUS_META[occ.status].badgeClass}`}
                  >
                    {STATUS_META[occ.status].label}
                  </span>
                </>
              )}
            </div>
            <h2 className="mt-1.5 truncate text-base font-bold text-foreground">
              {occ?.title || "Detalhes da Ocorrência"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {loading && !occ ? (
            <div className="flex items-center justify-center py-16 text-muted-foreground">
              <Loader2 className="mr-2 size-4 animate-spin" />
              Carregando ocorrência...
            </div>
          ) : error && !occ ? (
            <p className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-400">
              {error}
            </p>
          ) : occ ? (
            <>
              {/* Quick Actions Bar */}
              <div className="flex flex-wrap items-center gap-2">
                {occ.status === "open" || occ.status === "investigating" ? (
                  <>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={handleAssignSelf}
                      className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
                    >
                      <UserCheck className="size-3.5" />
                      {occ.assigned_to ? "Assumir para mim" : "Assumir atendimento"}
                    </button>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => setCloseMode("resolved")}
                      className="flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
                    >
                      <CheckCircle2 className="size-3.5" />
                      Encerrar como Resolvida
                    </button>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => setCloseMode("false_positive")}
                      className="flex items-center gap-1.5 rounded-lg border border-border bg-secondary px-3 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground"
                    >
                      Falso Positivo
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => handleStatusChange("open")}
                    className="flex items-center gap-1.5 rounded-lg border border-border bg-secondary px-3 py-2 text-xs font-semibold text-foreground hover:bg-secondary/80"
                  >
                    <RotateCcw className="size-3.5" />
                    Reabrir Ocorrência
                  </button>
                )}
              </div>

              {/* Resolution Form */}
              {closeMode && (
                <div className="space-y-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-foreground">
                      {closeMode === "resolved"
                        ? "Encerrar como Resolvida"
                        : "Marcar como Falso Positivo"}
                    </p>
                    <button
                      type="button"
                      onClick={() => setCloseMode(null)}
                      className="text-xs text-muted-foreground hover:text-foreground"
                    >
                      Cancelar
                    </button>
                  </div>
                  <select
                    value={resolutionCode}
                    onChange={(e) => setResolutionCode(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                  >
                    {RESOLUTION_OPTIONS.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <textarea
                    rows={2}
                    placeholder="Observações do encerramento (opcional)..."
                    value={resolutionNotes}
                    onChange={(e) => setResolutionNotes(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                  />
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() =>
                      handleStatusChange(closeMode, resolutionCode, resolutionNotes)
                    }
                    className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                  >
                    Confirmar encerramento
                  </button>
                </div>
              )}

              {error && (
                <p className="rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 text-xs text-red-400">
                  {error}
                </p>
              )}

              {/* Summary + Metadata Grid */}
              <div className="rounded-xl border border-border bg-background/60 p-4">
                <p className="text-sm text-foreground">{occ.summary}</p>
                <div className="mt-3 grid gap-2.5 text-xs sm:grid-cols-2">
                  <div>
                    <span className="text-muted-foreground">Veículo: </span>
                    <span className="font-semibold text-foreground">
                      {occ.vehicle_plate || "Sem placa"}{" "}
                      {occ.vehicle_model ? `· ${occ.vehicle_model}` : ""}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">IMEI: </span>
                    <span className="font-mono font-semibold text-foreground">
                      {occ.imei || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Regra: </span>
                    <span className="font-mono text-foreground">{occ.rule_code}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Sinais correlacionados: </span>
                    <span className="font-semibold text-foreground">{occ.signal_count}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Responsável: </span>
                    <span className="font-semibold text-foreground">
                      {occ.assigned_to_name || "Não atribuído"}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Último sinal: </span>
                    <span className="text-foreground">
                      {formatDateTime(occ.last_signal_at)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Customer Contact (Manual Action Only) */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background/60 p-3.5">
                <div className="flex items-center gap-2.5">
                  <Phone className="size-4 text-primary" />
                  <div>
                    <p className="text-xs font-bold text-foreground">
                      {occ.customer_name || "Cliente não vinculado"}
                    </p>
                    <p className="font-mono text-xs text-muted-foreground">
                      {occ.customer_phone || "Sem telefone cadastrado"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {occ.customer_phone && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(occ.customer_phone || "");
                          setCopiedPhone(true);
                          setTimeout(() => setCopiedPhone(false), 1800);
                        }}
                        className="flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground"
                      >
                        <Copy className="size-3" />
                        {copiedPhone ? "Copiado" : "Copiar"}
                      </button>
                      {cleanPhone && (
                        <a
                          href={`https://wa.me/${cleanPhone.startsWith("55") ? cleanPhone : `55${cleanPhone}`}`}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
                        >
                          WhatsApp
                          <ExternalLink className="size-3" />
                        </a>
                      )}
                    </>
                  )}
                  {occ.motorcycle_id && (
                    <Link
                      href={`/dashboard?vehicle=${occ.motorcycle_id}`}
                      className="flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-foreground hover:bg-secondary"
                    >
                      <MapPin className="size-3 text-primary" />
                      Ver no Mapa
                    </Link>
                  )}
                </div>
              </div>

              {/* Location & Possible Causes */}
              {occ.last_location && (
                <div className="flex items-center justify-between rounded-xl border border-border bg-background/60 px-3.5 py-2.5 text-xs">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <MapPin className="size-3.5 text-primary" />
                    <span className="font-mono">
                      {occ.last_location.latitude.toFixed(5)},{" "}
                      {occ.last_location.longitude.toFixed(5)}
                    </span>
                    {typeof occ.last_location.speed === "number" && (
                      <span>· {occ.last_location.speed.toFixed(0)} km/h</span>
                    )}
                  </div>
                  <a
                    href={`https://www.google.com/maps?q=${occ.last_location.latitude},${occ.last_location.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 font-semibold text-primary hover:underline"
                  >
                    Google Maps
                    <ExternalLink className="size-3" />
                  </a>
                </div>
              )}

              {occ.possible_causes && occ.possible_causes.length > 0 && (
                <div className="space-y-2 rounded-xl border border-amber-500/25 bg-amber-500/5 p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                    <AlertTriangle className="size-3.5" />
                    Causas Prováveis (Diagnóstico Interno)
                  </div>
                  <ul className="space-y-1.5">
                    {occ.possible_causes.map((c) => (
                      <li key={c.code} className="text-xs text-muted-foreground">
                        <span className="font-semibold text-foreground">{c.title}:</span>{" "}
                        {c.description}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Experimental GT06 TCP Command Box */}
              {occ.motorcycle_id && (
                <div className="rounded-xl border border-border bg-background/60 p-3.5">
                  <button
                    type="button"
                    onClick={() => setShowTcpBox((v) => !v)}
                    className="flex w-full items-center justify-between text-xs font-bold text-foreground"
                  >
                    <span className="flex items-center gap-2">
                      <Terminal className="size-3.5 text-amber-400" />
                      Comandos GT06 via TCP (Experimental / Campo)
                    </span>
                    <span className="text-[11px] font-normal text-muted-foreground">
                      {showTcpBox ? "Ocultar" : "Expandir"}
                    </span>
                  </button>
                  {showTcpBox && (
                    <div className="mt-3 space-y-2.5 border-t border-border pt-3">
                      <p className="text-[11px] text-amber-300/90">
                        Os templates HEX/ASCII usados aqui podem ser alterados rapidamente em{" "}
                        <strong>Configurações → Templates GT06 TCP</strong>.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <select
                          value={tcpCmdType}
                          onChange={(e) =>
                            setTcpCmdType(e.target.value as typeof tcpCmdType)
                          }
                          className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs text-foreground"
                        >
                          <option value="get_status">Solicitar Status (get_status)</option>
                          <option value="cut_fuel">Bloqueio (cut_fuel)</option>
                          <option value="restore_fuel">Desbloqueio (restore_fuel)</option>
                          <option value="raw_hex">HEX Customizado (raw_hex)</option>
                        </select>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={handleSendTcpCommand}
                          className="flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
                        >
                          <Radio className="size-3.5" />
                          Enviar via TCP
                        </button>
                      </div>
                      {tcpCmdType === "raw_hex" && (
                        <input
                          type="text"
                          placeholder="78 78 14 80 ... 0D 0A (CRC recalculado automaticamente)"
                          value={tcpRawHex}
                          onChange={(e) => setTcpRawHex(e.target.value)}
                          className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 font-mono text-xs text-foreground"
                        />
                      )}
                      {tcpResult && (
                        <p className="rounded-lg border border-border bg-card p-2 font-mono text-[11px] text-foreground">
                          {tcpResult}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Timeline */}
              <div className="space-y-3">
                <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  <Clock className="size-3.5" />
                  Linha do Tempo ({events.length})
                </h3>
                <div className="space-y-2.5 border-l-2 border-border pl-4">
                  {events.map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-lg border border-border/70 bg-background/50 p-3"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                        <span className="font-semibold text-foreground">
                          {ev.actor_name || ev.actor_role}
                        </span>
                        <span className="font-mono">{formatDateTime(ev.created_at)}</span>
                      </div>
                      <p className="mt-1 text-xs text-foreground/90">{ev.message}</p>
                    </div>
                  ))}
                  {events.length === 0 && (
                    <p className="text-xs text-muted-foreground">
                      Nenhum evento registrado ainda.
                    </p>
                  )}
                </div>
              </div>

              {/* Add Note */}
              <div className="space-y-2 border-t border-border pt-4">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <MessageSquarePlus className="size-3.5 text-primary" />
                  Adicionar nota de investigação
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") void handleAddNote();
                    }}
                    placeholder="Ex: Ligamos para o cliente, moto está em manutenção..."
                    className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                  />
                  <button
                    type="button"
                    disabled={actionBusy || !noteText.trim()}
                    onClick={handleAddNote}
                    className="flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
                  >
                    <Send className="size-3.5" />
                    Registrar
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground">
              <ShieldAlert className="mb-2 size-8 opacity-40" />
              <p className="text-sm">Selecione uma ocorrência para investigar.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
