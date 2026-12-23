import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Plus } from "lucide-react";

export interface DropdownOption {
  value: string;
  label: string;
  dotColor?: string;
  sublabel?: string;
}

interface DropdownProps {
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  prefix?: string;
  size?: "sm" | "md" | "pill";
  pillStyle?: { color: string; bg: string };
  fullWidth?: boolean;
  align?: "left" | "right";
  creatable?: boolean;
  createPlaceholder?: string;
  onCreateOption?: (name: string) => void;
}

export const Dropdown: React.FC<DropdownProps> = ({
  value,
  options,
  onChange,
  placeholder = "Select...",
  prefix,
  size = "md",
  pillStyle,
  fullWidth = false,
  align = "left",
  creatable = false,
  createPlaceholder = "New item...",
  onCreateOption,
}) => {
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState<number>(-1);
  const [draft, setDraft] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const idx = options.findIndex((o) => o.value === value);
    setHighlighted(idx >= 0 ? idx : 0);
  }, [open, options, value]);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [open]);

  const current = options.find((o) => o.value === value);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (options.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        const next = (highlighted + 1) % options.length;
        setHighlighted(next);
        onChange(options[next].value);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        const prev = (highlighted - 1 + options.length) % options.length;
        setHighlighted(prev);
        onChange(options[prev].value);
      }
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (open && highlighted >= 0 && highlighted < options.length) {
        onChange(options[highlighted].value);
        setOpen(false);
      } else {
        setOpen((v) => !v);
      }
    } else if (e.key === "Escape") {
      if (open) {
        e.preventDefault();
        setOpen(false);
      }
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean || !onCreateOption) return;
    onCreateOption(clean);
    onChange(clean);
    setDraft("");
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <div
      ref={ref}
      className={`ct-dropdown ${fullWidth ? "full-width" : ""}`}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        ref={triggerRef}
        type="button"
        className={`ct-dropdown-trigger ct-dd-${size} ${open ? "is-open" : ""}`}
        style={
          size === "pill" && pillStyle
            ? { background: pillStyle.bg, color: pillStyle.color, borderColor: "transparent" }
            : undefined
        }
        onClick={() => setOpen((v) => !v)}
        onKeyDown={handleKeyDown}
      >
        <span className="ct-dd-label">
          {current?.dotColor && (
            <span className="status-dot" style={{ background: current.dotColor }} />
          )}
          {prefix && <span className="ct-dd-prefix">{prefix}</span>}
          <span>{current?.label ?? placeholder}</span>
        </span>
        {size !== "pill" && (
          <ChevronDown
            size={12.5}
            style={{
              color: "var(--text-muted)",
              flexShrink: 0,
              transform: open ? "rotate(180deg)" : "none",
              transition: "transform 120ms ease",
            }}
          />
        )}
      </button>

      {open && (
        <div
          className={`popover-menu ${align === "right" ? "align-right" : ""}`}
          style={{ minWidth: fullWidth ? "100%" : 178 }}
        >
          {options.map((opt, idx) => {
            const active = opt.value === value;
            const isHighlighted = idx === highlighted;
            return (
              <button
                key={opt.value}
                type="button"
                className={`popover-option ${active ? "active" : ""} ${
                  isHighlighted ? "is-highlighted" : ""
                }`}
                onMouseEnter={() => setHighlighted(idx)}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
              >
                <span style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                  {opt.dotColor && (
                    <span className="status-dot" style={{ background: opt.dotColor }} />
                  )}
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {opt.label}
                  </span>
                </span>
                <span style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                  {opt.sublabel && (
                    <span className="mono" style={{ fontSize: 10.5, color: "var(--text-faint)" }}>
                      {opt.sublabel}
                    </span>
                  )}
                  {active && <Check size={12.5} style={{ color: "var(--text-primary)" }} />}
                </span>
              </button>
            );
          })}

          {creatable && onCreateOption && (
            <form onSubmit={handleCreate} className="dd-create-row">
              <input
                className="input-field input-compact"
                style={{ height: 26, fontSize: 12 }}
                placeholder={createPlaceholder}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
              />
              <button
                type="submit"
                className="btn btn-primary btn-icon"
                style={{ width: 26, height: 26 }}
                title="Create"
              >
                <Plus size={12} />
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
};
