import React, { useEffect, useRef } from "react";
import { Download, Plus, RotateCcw, Search } from "lucide-react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { api, isTauriRuntime } from "../services/api";
import { useTrackerStore } from "../store/useTrackerStore";
import {
  CATEGORIES,
  PRIORITIES,
  PRIORITY_COLORS,
  type GroupByOption,
} from "../types/models";
import { Dropdown } from "./Dropdown";
import { Titlebar } from "./Titlebar";

const QUICK_STATUSES = ["All", "To Do", "In Progress", "In Review", "On Hold", "Done"];

export const Toolbar: React.FC = () => {
  const {
    items,
    filters,
    setFilter,
    activeProjectId,
    setShowNewModal,
    notify,
  } = useTrackerStore();

  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const inInput =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT";
      if (!inInput && e.key === "/") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const handleExport = async () => {
    try {
      const path = isTauriRuntime()
        ? await api.exportXlsxDialog(activeProjectId)
        : await api.exportCsvDialog(activeProjectId);
      if (path) notify("Exported tasks");
    } catch (err) {
      notify(String(err));
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLElement>) => {
    if (!isTauriRuntime()) return;
    if ((e.target as HTMLElement).closest("button, input")) return;
    void getCurrentWindow().toggleMaximize();
  };

  return (
    <header
      className={`toolbar ${isTauriRuntime() ? "toolbar-native" : ""}`}
      data-tauri-drag-region
      onDoubleClick={handleDoubleClick}
    >
      <div className="toolbar-left" data-tauri-drag-region>
        <div className="search-box">
          <Search size={13.5} style={{ color: "var(--text-muted)", flexShrink: 0 }} />
          <input
            ref={searchRef}
            type="text"
            placeholder="Search tasks, ID, module, notes..."
            value={filters.search}
            onChange={(e) => void setFilter({ search: e.target.value })}
          />
          <span className="kbd">/</span>
        </div>
        <span className="mono" style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
          {items.length} {items.length === 1 ? "task" : "tasks"}
        </span>
      </div>

      <div className="toolbar-right" data-tauri-drag-region>
        <button className="btn" onClick={handleExport} title="Export tasks">
          <Download size={13} />
          <span>Export</span>
        </button>
        <button className="btn btn-primary" onClick={() => setShowNewModal(true)}>
          <Plus size={14} />
          <span>New Task</span>
        </button>
        <Titlebar />
      </div>
    </header>
  );
};

export const FilterBar: React.FC = () => {
  const {
    viewMode,
    filters,
    setFilter,
    resetFilters,
    groupBy,
    setGroupBy,
    modules,
  } = useTrackerStore();

  if (viewMode !== "table") return null;

  const hasActiveFilters =
    filters.search !== "" ||
    filters.status !== "All" ||
    filters.category !== "All" ||
    filters.priority !== "All" ||
    filters.module !== "All";

  return (
    <div className="filter-bar">
      <div className="filter-controls">
        <div className="segmented-tabs">
          {QUICK_STATUSES.map((st) => (
            <button
              key={st}
              type="button"
              className={`seg-tab ${filters.status === st ? "active" : ""}`}
              onClick={() => void setFilter({ status: st })}
            >
              {st}
            </button>
          ))}
        </div>

        <Dropdown
          size="sm"
          prefix="Category:"
          value={filters.category}
          options={[
            { value: "All", label: "All" },
            ...CATEGORIES.map((c) => ({ value: c, label: c })),
          ]}
          onChange={(v) => void setFilter({ category: v })}
        />

        <Dropdown
          size="sm"
          prefix="Priority:"
          value={filters.priority}
          options={[
            { value: "All", label: "All" },
            ...PRIORITIES.map((p) => ({
              value: p,
              label: p,
              dotColor: PRIORITY_COLORS[p],
            })),
          ]}
          onChange={(v) => void setFilter({ priority: v })}
        />

        <Dropdown
          size="sm"
          prefix="Module:"
          value={filters.module}
          options={[
            { value: "All", label: "All" },
            ...modules.map((m) => ({ value: m, label: m })),
          ]}
          onChange={(v) => void setFilter({ module: v })}
        />

        {hasActiveFilters && (
          <button
            className="btn btn-ghost"
            style={{ height: 28, padding: "0 8px" }}
            onClick={() => void resetFilters()}
          >
            <RotateCcw size={12} /> Reset
          </button>
        )}
      </div>

      <div className="filter-controls">
        <Dropdown
          size="sm"
          align="right"
          prefix="Group:"
          value={groupBy}
          options={[
            { value: "none", label: "None" },
            { value: "status", label: "Status" },
            { value: "priority", label: "Priority" },
            { value: "module", label: "Module" },
            { value: "category", label: "Category" },
          ]}
          onChange={(v) => setGroupBy(v as GroupByOption)}
        />
      </div>
    </div>
  );
};
