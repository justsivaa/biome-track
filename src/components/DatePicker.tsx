import React, { useEffect, useMemo, useRef, useState } from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from "lucide-react";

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

function formatIso(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function formatDisplay(iso: string | null): string {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return `${MONTHS[m - 1].slice(0, 3)} ${d}, ${y}`;
}

export const DatePicker: React.FC<DatePickerProps> = ({
  value,
  onChange,
  placeholder = "Due date",
  size = "sm",
  fullWidth = false,
  align = "left",
}) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const initialDate = useMemo(() => {
    if (value) {
      const [y, m] = value.split("-").map(Number);
      if (y && m) return { year: y, month: m - 1 };
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  }, [value]);

  const [viewYear, setViewYear] = useState(initialDate.year);
  const [viewMonth, setViewMonth] = useState(initialDate.month);

  useEffect(() => {
    if (open) {
      setViewYear(initialDate.year);
      setViewMonth(initialDate.month);
    }
  }, [open, initialDate.year, initialDate.month]);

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
    return formatIso(n.getFullYear(), n.getMonth(), n.getDate());
  }, []);

  const days = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ day: number | null; iso: string | null }> = [];
    for (let i = 0; i < firstDay; i++) cells.push({ day: null, iso: null });
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ day: d, iso: formatIso(viewYear, viewMonth, d) });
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
          <span style={{ color: value ? "var(--text-primary)" : "var(--text-muted)" }}>
            {value ? formatDisplay(value) : placeholder}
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
                  className={`dp-day ${cell.iso === value ? "is-selected" : ""} ${
                    cell.iso === todayIso ? "is-today" : ""
                  }`}
                  onClick={() => {
                    onChange(cell.iso);
                    setOpen(false);
                  }}
                >
                  {cell.day}
                </button>
              ) : (
                <span key={`empty-${idx}`} className="dp-empty" />
              )
            )}
          </div>

          <div className="dp-footer">
            <button
              type="button"
              className="btn btn-ghost"
              style={{ height: 24, fontSize: 11.5, padding: "0 8px" }}
              onClick={() => {
                onChange(todayIso);
                setOpen(false);
              }}
            >
              Today
            </button>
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
          </div>
        </div>
      )}
    </div>
  );
};
