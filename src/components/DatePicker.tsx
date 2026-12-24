import React, { useEffect, useMemo, useRef, useState } from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock, X } from "lucide-react";
import { useTrackerStore } from "../store/useTrackerStore";
import {
  formatPickerDisplay,
  nowDateTime,
  parseDateTimeParts,
} from "../utils/dateFormat";

interface DatePickerProps {
  value: string | null;
  onChange: (value: string | null) => void;
  placeholder?: string;
  size?: "sm" | "md";
  fullWidth?: boolean;
  align?: "left" | "right";
}

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function formatIsoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function buildDateTime(dateIso: string, hour24: number, minute: number): string {
  const h = Math.max(0, Math.min(23, hour24));
  const m = Math.max(0, Math.min(59, minute));
  return `${dateIso} ${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export const DatePicker: React.FC<DatePickerProps> = ({
  value,
  onChange,
  placeholder = "Completed date",
  size = "sm",
  fullWidth = false,
  align = "left",
}) => {
  const timeFormat = useTrackerStore((s) => s.prefs.timeFormat || "12h");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const parsed = useMemo(() => parseDateTimeParts(value), [value]);

  const initialDate = useMemo(() => {
    if (parsed) {
      const [y, m] = parsed.datePart.split("-").map(Number);
      if (y && m) return { year: y, month: m - 1 };
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  }, [parsed]);

  const [viewYear, setViewYear] = useState(initialDate.year);
  const [viewMonth, setViewMonth] = useState(initialDate.month);

  const [hour24, setHour24] = useState<number>(() =>
    parsed?.hasTime ? parsed.hour24 : new Date().getHours()
  );
  const [minute, setMinute] = useState<number>(() =>
    parsed?.hasTime ? parsed.minute : new Date().getMinutes()
  );

  useEffect(() => {
    if (open) {
      setViewYear(initialDate.year);
      setViewMonth(initialDate.month);
      if (parsed?.hasTime) {
        setHour24(parsed.hour24);
        setMinute(parsed.minute);
      } else {
        const now = new Date();
        setHour24(now.getHours());
        setMinute(now.getMinutes());
      }
    }
  }, [open, initialDate.year, initialDate.month, parsed]);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const todayIso = useMemo(() => {
    const n = new Date();
    return formatIsoDate(n.getFullYear(), n.getMonth(), n.getDate());
  }, []);

  const days = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ day: number | null; iso: string | null }> = [];
    for (let i = 0; i < firstDay; i++) cells.push({ day: null, iso: null });
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ day: d, iso: formatIsoDate(viewYear, viewMonth, d) });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const commitTime = (nextH24: number, nextMin: number) => {
    setHour24(nextH24);
    setMinute(nextMin);
    const targetDate = parsed?.datePart || todayIso;
    onChange(buildDateTime(targetDate, nextH24, nextMin));
  };

  const isPm = hour24 >= 12;
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;

  return (
    <div
      ref={ref}
      className={`ct-dropdown ${fullWidth ? "full-width" : ""}`}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        className={`ct-dropdown-trigger ct-dd-${size} ${open ? "is-open" : ""}`}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="ct-dd-label">
          <CalendarIcon size={12.5} style={{ color: "var(--text-muted)", flexShrink: 0 }} />
          <span
            style={{
              color: value ? "var(--text-primary)" : "var(--text-muted)",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {value ? formatPickerDisplay(value, timeFormat) : placeholder}
          </span>
        </span>
        {value && (
          <span
            role="button"
            tabIndex={-1}
            className="dp-clear-x"
            onClick={(e) => {
              e.stopPropagation();
              onChange(null);
            }}
            title="Clear date"
          >
            <X size={11.5} />
          </span>
        )}
      </button>

      {open && (
        <div className={`dp-popover ${align === "right" ? "align-right" : ""}`}>
          <div className="dp-header">
            <button type="button" className="btn btn-ghost btn-icon" onClick={prevMonth}>
              <ChevronLeft size={14} />
            </button>
            <span className="dp-month-label">
              {MONTHS[viewMonth]} {viewYear}
            </span>
            <button type="button" className="btn btn-ghost btn-icon" onClick={nextMonth}>
              <ChevronRight size={14} />
            </button>
          </div>

          <div className="dp-weekdays">
            {WEEKDAYS.map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>

          <div className="dp-grid">
            {days.map((cell, idx) =>
              cell.day && cell.iso ? (
                <button
                  key={cell.iso}
                  type="button"
                  className={`dp-day ${cell.iso === parsed?.datePart ? "is-selected" : ""} ${
                    cell.iso === todayIso ? "is-today" : ""
                  }`}
                  onClick={() => {
                    onChange(buildDateTime(cell.iso!, hour24, minute));
                  }}
                >
                  {cell.day}
                </button>
              ) : (
                <span key={`empty-${idx}`} className="dp-empty" />
              )
            )}
          </div>

          <div className="dp-time-row">
            <span className="dp-time-label">
              <Clock size={12} /> Time
            </span>
            <div className="dp-time-controls">
              <input
                type="number"
                className="dp-time-input mono"
                min={timeFormat === "12h" ? 1 : 0}
                max={timeFormat === "12h" ? 12 : 23}
                value={String(timeFormat === "12h" ? hour12 : hour24).padStart(2, "0")}
                onChange={(e) => {
                  const raw = parseInt(e.target.value, 10);
                  if (Number.isNaN(raw)) return;
                  if (timeFormat === "12h") {
                    const clamped = Math.max(1, Math.min(12, raw));
                    const next24 = isPm
                      ? clamped === 12
                        ? 12
                        : clamped + 12
                      : clamped === 12
                        ? 0
                        : clamped;
                    commitTime(next24, minute);
                  } else {
                    commitTime(Math.max(0, Math.min(23, raw)), minute);
                  }
                }}
                aria-label="Hour"
              />
              <span className="dp-time-colon">:</span>
              <input
                type="number"
                className="dp-time-input mono"
                min={0}
                max={59}
                value={String(minute).padStart(2, "0")}
                onChange={(e) => {
                  const raw = parseInt(e.target.value, 10);
                  if (Number.isNaN(raw)) return;
                  commitTime(hour24, Math.max(0, Math.min(59, raw)));
                }}
                aria-label="Minute"
              />
              {timeFormat === "12h" && (
                <div className="dp-ampm-toggle">
                  <button
                    type="button"
                    className={`dp-ampm-btn ${!isPm ? "active" : ""}`}
                    onClick={() => {
                      if (isPm) commitTime(hour24 - 12, minute);
                    }}
                  >
                    AM
                  </button>
                  <button
                    type="button"
                    className={`dp-ampm-btn ${isPm ? "active" : ""}`}
                    onClick={() => {
                      if (!isPm) commitTime(hour24 + 12, minute);
                    }}
                  >
                    PM
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="dp-footer">
            <button
              type="button"
              className="btn btn-ghost"
              style={{ height: 24, fontSize: 11.5, padding: "0 8px" }}
              onClick={() => {
                onChange(nowDateTime());
                setOpen(false);
              }}
            >
              Now
            </button>
            <div style={{ display: "flex", gap: 4 }}>
              <button
                type="button"
                className="btn btn-ghost"
                style={{ height: 24, fontSize: 11.5, padding: "0 8px" }}
                onClick={() => {
                  onChange(null);
                  setOpen(false);
                }}
              >
                Clear
              </button>
              <button
                type="button"
                className="btn btn-primary"
                style={{ height: 24, fontSize: 11.5, padding: "0 10px" }}
                onClick={() => setOpen(false)}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
