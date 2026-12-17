/**
 * Formats an ISO timestamp into a human-friendly pt-BR day + time label:
 * - Today: "Hoje às HH:mm"
 * - Yesterday: "Ontem às HH:mm"
 * - 2 days ago: "Anteontem às HH:mm"
 * - 3–6 days ago: "Há N dias às HH:mm"
 * - 7+ days ago (same year): "DD/MM às HH:mm"
 * - Different year (or future): "DD/MM/YYYY às HH:mm"
 */
export function formatEventDateTime(
  isoDate: string | Date,
  now: Date = new Date(),
): string {
  const date = isoDate instanceof Date ? isoDate : new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "--";

  const time = date.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const toLocalDayIndex = (d: Date) =>
    Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);

  const diffDays = toLocalDayIndex(now) - toLocalDayIndex(date);

  if (diffDays === 0) return `Hoje às ${time}`;
  if (diffDays === 1) return `Ontem às ${time}`;
  if (diffDays === 2) return `Anteontem às ${time}`;
  if (diffDays >= 3 && diffDays <= 6) return `Há ${diffDays} dias às ${time}`;

  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  if (date.getFullYear() === now.getFullYear()) {
    return `${dd}/${mm} às ${time}`;
  }
  return `${dd}/${mm}/${date.getFullYear()} às ${time}`;
}
