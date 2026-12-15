"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Cpu, Loader2, Save, Sliders, X } from "lucide-react";
import type {
  GT06CommandTemplate,
  OccurrenceSettingsPayload,
} from "@/lib/types/occurrences";

const COMMAND_LABELS: Record<string, string> = {
  cut_fuel: "Bloqueio (Corte de Combustível / Relé)",
  restore_fuel: "Desbloqueio (Restaurar Relé)",
  get_status: "Solicitar Status",
  reboot: "Reiniciar Rastreador",
  set_interval: "Alterar Intervalo de Envio",
};

interface Props {
  open: boolean;
  canEdit: boolean;
  onClose: () => void;
}

export function OccurrenceSettingsModal({ open, canEdit, onClose }: Props) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [tab, setTab] = useState<"thresholds" | "gt06">("thresholds");
  const [data, setData] = useState<OccurrenceSettingsPayload | null>(null);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setError(null);
    setSavedMsg(null);
    fetch("/api/occurrences/settings", { cache: "no-store" })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json?.message || "Erro ao carregar configurações");
        setData(json.data);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Erro ao carregar"))
      .finally(() => setLoading(false));
  }, [open]);

  if (!open) return null;

  const updateThreshold = (
    key: keyof OccurrenceSettingsPayload["thresholds"],
    value: number,
  ) => {
    if (!data) return;
    setData({
      ...data,
      thresholds: {
        ...data.thresholds,
        [key]: Number.isFinite(value) ? value : 0,
      },
    });
  };

  const updateTemplate = (
    cmdKey: string,
    patch: Partial<GT06CommandTemplate>,
  ) => {
    if (!data) return;
    setData({
      ...data,
      gt06_command_templates: {
        ...data.gt06_command_templates,
        [cmdKey]: {
          ...(data.gt06_command_templates[cmdKey] || { mode: "ascii_0x80" }),
          ...patch,
        },
      },
    });
  };

  const handleSave = async () => {
    if (!data || !canEdit) return;
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      const res = await fetch("/api/occurrences/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.message || "Erro ao salvar configurações");
      setData(json.data);
      setSavedMsg("Configurações salvas e aplicadas imediatamente.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao salvar");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-foreground">
              Configurações da Central de Ocorrências
            </h2>
            <p className="text-xs text-muted-foreground">
              Limiares de detecção por organização e templates HEX/ASCII dos comandos GT06 TCP.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="flex gap-2 border-b border-border px-5 pt-3">
          <button
            type="button"
            onClick={() => setTab("thresholds")}
            className={`flex items-center gap-2 border-b-2 px-3 pb-2.5 text-xs font-semibold transition ${
              tab === "thresholds"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <Sliders className="size-3.5" />
            Limiares de Silêncio & Anomalias
          </button>
          <button
            type="button"
            onClick={() => setTab("gt06")}
            className={`flex items-center gap-2 border-b-2 px-3 pb-2.5 text-xs font-semibold transition ${
              tab === "gt06"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <Cpu className="size-3.5" />
            Templates GT06 TCP (HEX / ASCII)
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              <Loader2 className="mr-2 size-4 animate-spin" />
              Carregando configurações...
            </div>
          ) : !data ? (
            <p className="text-sm text-red-400">{error || "Não foi possível carregar."}</p>
          ) : tab === "thresholds" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Ignição ligada sem comunicar — Aviso (min)
                </span>
                <input
                  type="number"
                  min={5}
                  disabled={!canEdit}
                  value={data.thresholds.stale_ignition_warning_minutes}
                  onChange={(e) =>
                    updateThreshold("stale_ignition_warning_minutes", Number(e.target.value))
                  }
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Ignição ligada sem comunicar — Crítico (min)
                </span>
                <input
                  type="number"
                  min={15}
                  disabled={!canEdit}
                  value={data.thresholds.stale_ignition_critical_minutes}
                  onChange={(e) =>
                    updateThreshold("stale_ignition_critical_minutes", Number(e.target.value))
                  }
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Offline geral (desligado) — Aviso (horas)
                </span>
                <input
                  type="number"
                  min={1}
                  disabled={!canEdit}
                  value={data.thresholds.offline_warning_hours}
                  onChange={(e) =>
                    updateThreshold("offline_warning_hours", Number(e.target.value))
                  }
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Offline geral (desligado) — Crítico (horas — 168h = 7 dias)
                </span>
                <input
                  type="number"
                  min={1}
                  disabled={!canEdit}
                  value={data.thresholds.offline_critical_hours}
                  onChange={(e) =>
                    updateThreshold("offline_critical_hours", Number(e.target.value))
                  }
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Flapping TCP — Ciclos mínimos
                </span>
                <input
                  type="number"
                  min={3}
                  disabled={!canEdit}
                  value={data.thresholds.flapping_threshold_count}
                  onChange={(e) =>
                    updateThreshold("flapping_threshold_count", Number(e.target.value))
                  }
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Flapping TCP — Janela (min)
                </span>
                <input
                  type="number"
                  min={5}
                  disabled={!canEdit}
                  value={data.thresholds.flapping_window_minutes}
                  onChange={(e) =>
                    updateThreshold("flapping_window_minutes", Number(e.target.value))
                  }
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Reboque GPS sem ignição — Distância mínima (m)
                </span>
                <input
                  type="number"
                  min={50}
                  disabled={!canEdit}
                  value={data.thresholds.towing_min_distance_meters}
                  onChange={(e) =>
                    updateThreshold("towing_min_distance_meters", Number(e.target.value))
                  }
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Reboque GPS sem ignição — Velocidade mínima (km/h)
                </span>
                <input
                  type="number"
                  min={5}
                  disabled={!canEdit}
                  value={data.thresholds.towing_min_speed_kmh}
                  onChange={(e) =>
                    updateThreshold("towing_min_speed_kmh", Number(e.target.value))
                  }
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </label>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-400" />
                <div>
                  <p className="font-semibold">Modo Experimental — Comandos GT06 via TCP</p>
                  <p className="mt-0.5 text-amber-200/80">
                    Ajuste rapidamente o conteúdo ASCII ou HEX abaixo sem recompilar o broker.
                    No modo <code className="font-mono">hex_payload</code>, o broker calcula framing{" "}
                    <code className="font-mono">78 78</code>, tamanho, serial e CRC-16 automaticamente.
                  </p>
                </div>
              </div>

              {Object.keys(COMMAND_LABELS).map((cmdKey) => {
                const tpl = data.gt06_command_templates[cmdKey] || {
                  mode: "ascii_0x80" as const,
                };
                const mode = tpl.mode || "ascii_0x80";
                return (
                  <div
                    key={cmdKey}
                    className="space-y-3 rounded-xl border border-border bg-background/60 p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-foreground">
                          {COMMAND_LABELS[cmdKey]}
                        </p>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          {cmdKey}
                        </p>
                      </div>
                      <select
                        disabled={!canEdit}
                        value={mode}
                        onChange={(e) =>
                          updateTemplate(cmdKey, {
                            mode: e.target.value as GT06CommandTemplate["mode"],
                          })
                        }
                        className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-foreground"
                      >
                        <option value="ascii_0x80">ASCII 0x80 (padrão GT06)</option>
                        <option value="hex_payload">HEX Payload (CRC automático)</option>
                        <option value="raw_hex_frame">Raw HEX Frame completo</option>
                      </select>
                    </div>

                    {mode === "ascii_0x80" && (
                      <div className="grid gap-3 sm:grid-cols-3">
                        <label className="space-y-1 sm:col-span-2">
                          <span className="text-[11px] text-muted-foreground">
                            Comando ASCII (ex: RELAY,1# ou DYD,000000#)
                          </span>
                          <input
                            type="text"
                            disabled={!canEdit}
                            value={tpl.command || ""}
                            onChange={(e) =>
                              updateTemplate(cmdKey, { command: e.target.value })
                            }
                            className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 font-mono text-xs text-foreground"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] text-muted-foreground">
                            Idioma HEX (ex: 0002)
                          </span>
                          <input
                            type="text"
                            disabled={!canEdit}
                            value={tpl.language_hex || "0002"}
                            onChange={(e) =>
                              updateTemplate(cmdKey, { language_hex: e.target.value })
                            }
                            className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 font-mono text-xs text-foreground"
                          />
                        </label>
                        <label className="flex items-center gap-2 text-xs text-muted-foreground sm:col-span-3">
                          <input
                            type="checkbox"
                            disabled={!canEdit}
                            checked={tpl.include_language !== false}
                            onChange={(e) =>
                              updateTemplate(cmdKey, { include_language: e.target.checked })
                            }
                          />
                          Incluir 2 bytes de idioma no pacote 0x80
                        </label>
                      </div>
                    )}

                    {mode === "hex_payload" && (
                      <div className="grid gap-3 sm:grid-cols-4">
                        <label className="space-y-1">
                          <span className="text-[11px] text-muted-foreground">
                            Protocolo (1B)
                          </span>
                          <input
                            type="text"
                            disabled={!canEdit}
                            value={tpl.protocol_hex || "80"}
                            onChange={(e) =>
                              updateTemplate(cmdKey, { protocol_hex: e.target.value })
                            }
                            className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 font-mono text-xs text-foreground"
                          />
                        </label>
                        <label className="space-y-1 sm:col-span-3">
                          <span className="text-[11px] text-muted-foreground">
                            Bytes HEX do conteúdo (sem 7878, serial, CRC ou 0D0A)
                          </span>
                          <input
                            type="text"
                            disabled={!canEdit}
                            placeholder="0C 00 00 00 01 52 45 4C 41 59 2C 31 23 00 02"
                            value={tpl.hex_payload || ""}
                            onChange={(e) =>
                              updateTemplate(cmdKey, { hex_payload: e.target.value })
                            }
                            className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 font-mono text-xs text-foreground"
                          />
                        </label>
                      </div>
                    )}

                    {mode === "raw_hex_frame" && (
                      <div className="space-y-2">
                        <label className="block space-y-1">
                          <span className="text-[11px] text-muted-foreground">
                            Frame HEX completo (78 78 ... 0D 0A)
                          </span>
                          <input
                            type="text"
                            disabled={!canEdit}
                            placeholder="78 78 14 80 0C 00 00 00 01 52 45 4C 41 59 2C 31 23 00 02 00 01 XX XX 0D 0A"
                            value={tpl.raw_hex || ""}
                            onChange={(e) =>
                              updateTemplate(cmdKey, { raw_hex: e.target.value })
                            }
                            className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 font-mono text-xs text-foreground"
                          />
                        </label>
                        <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                          <label className="flex items-center gap-1.5">
                            <input
                              type="checkbox"
                              disabled={!canEdit}
                              checked={tpl.auto_fix_crc !== false}
                              onChange={(e) =>
                                updateTemplate(cmdKey, { auto_fix_crc: e.target.checked })
                              }
                            />
                            Recalcular CRC-16 automaticamente
                          </label>
                          <label className="flex items-center gap-1.5">
                            <input
                              type="checkbox"
                              disabled={!canEdit}
                              checked={Boolean(tpl.update_serial)}
                              onChange={(e) =>
                                updateTemplate(cmdKey, { update_serial: e.target.checked })
                              }
                            />
                            Atualizar serial automaticamente
                          </label>
                          <label className="flex items-center gap-1.5">
                            <input
                              type="checkbox"
                              disabled={!canEdit}
                              checked={Boolean(tpl.raw_literal)}
                              onChange={(e) =>
                                updateTemplate(cmdKey, { raw_literal: e.target.checked })
                              }
                            />
                            Enviar bytes literais (sem validar framing)
                          </label>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {error && (
            <p className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-400">
              {error}
            </p>
          )}
          {savedMsg && (
            <p className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-400">
              {savedMsg}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-border px-3.5 py-2 text-xs font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            Fechar
          </button>
          {canEdit && (
            <button
              type="button"
              disabled={saving || loading || !data}
              onClick={handleSave}
              className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Save className="size-3.5" />
              )}
              Salvar configurações
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
