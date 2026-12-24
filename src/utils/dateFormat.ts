export type TimeFormatOption = "12h" | "24h";

const MONTHS_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export function nowDateTime(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${y}-${m}-${day} ${hh}:${mm}`;
}

export function formatTimeParts(hour24: number, minute: number, fmt: TimeFormatOption): string {
  const mm = String(minute).padStart(2, "0");
  if (fmt === "24h") {
    return `${String(hour24).padStart(2, "0")}:${mm}`;
  }
  const period = hour24 >= 12 ? "PM" : "AM";
  const h12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${String(h12).padStart(2, "0")}:${mm} ${period}`;
}

export function parseDateTimeParts(raw: string | null | undefined): {
  datePart: string;
  hasTime: boolean;
  hour24: number;
  minute: number;
} | null {
  if (!raw) return null;
  const trimmed = raw.trim();

  // If ISO timestamp has timezone offset or trailing 'Z' (e.g. RFC3339 from Rust/SQLite),
  // convert to the user's local date and time.
  if (/^\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed)) {
    const d = new Date(trimmed);
    if (!Number.isNaN(d.getTime())) {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      return {
        datePart: `${y}-${m}-${day}`,
        hasTime: true,
        hour24: d.getHours(),
        minute: d.getMinutes(),
      };
    }
  }

  // Local "YYYY-MM-DD HH:mm" or "YYYY-MM-DD"
  const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})(?:[T\s](\d{2}):(\d{2}))?/);
  if (!match) return null;
  const datePart = match[1];
  if (match[2] !== undefined && match[3] !== undefined) {
    const h = Number(match[2]);
    const m = Number(match[3]);
    if (!Number.isNaN(h) && !Number.isNaN(m)) {
      return { datePart, hasTime: true, hour24: h, minute: m };
    }
  }
  return { datePart, hasTime: false, hour24: 0, minute: 0 };
}

/** Formats "YYYY-MM-DD HH:mm" or UTC ISO timestamps for table/activity display */
export function formatDateTime(
  raw: string | null | undefined,
  fmt: TimeFormatOption = "12h"
): string {
  if (!raw) return "—";
  const parsed = parseDateTimeParts(raw);
  if (!parsed) return raw;
  if (!parsed.hasTime) return parsed.datePart;
  return `${parsed.datePart} ${formatTimeParts(parsed.hour24, parsed.minute, fmt)}`;
}

/** Formats "YYYY-MM-DD HH:mm" for DatePicker trigger button */
export function formatPickerDisplay(
  raw: string | null | undefined,
  fmt: TimeFormatOption = "12h"
): string {
  if (!raw) return "";
  const parsed = parseDateTimeParts(raw);
  if (!parsed) return raw;
  const [y, m, d] = parsed.datePart.split("-").map(Number);
  if (!y || !m || !d) return raw;
  const dateLabel = `${MONTHS_SHORT[m - 1]} ${d}, ${y}`;
  if (!parsed.hasTime) return dateLabel;
  return `${dateLabel}, ${formatTimeParts(parsed.hour24, parsed.minute, fmt)}`;
}
