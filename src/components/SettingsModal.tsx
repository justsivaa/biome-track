import React, { useState } from "react";
import { Database, FileSpreadsheet, FileText, Moon, Plus, Sun, Trash2, X } from "lucide-react";
import { api, isTauriRuntime } from "../services/api";
import {
  useTrackerStore,
  type FontOption,
  type ScaleOption,
} from "../store/useTrackerStore";
import { PRIORITY_COLORS, STATUS_COLORS } from "../types/models";
import { Dropdown } from "./Dropdown";

const FONT_OPTIONS: { value: FontOption; label: string }[] = [
  { value: "Inter", label: "Inter" },
  { value: "Plus Jakarta Sans", label: "Plus Jakarta Sans" },
  { value: "IBM Plex Sans", label: "IBM Plex Sans" },
  { value: "System", label: "System UI" },
  { value: "JetBrains Mono", label: "JetBrains Mono" },
];

const SCALE_OPTIONS: { value: ScaleOption; label: string }[] = [
  { value: "sm", label: "Small" },
  { value: "md", label: "Default" },
  { value: "lg", label: "Large" },
  { value: "xl", label: "XL" },
];

export const SettingsModal: React.FC = () => {
  const {
    showSettingsModal,
    setShowSettingsModal,
    theme,
    setTheme,
    prefs,
    setPrefs,
    statuses,
    priorities,
    categories,
    addStatus,
    removeStatus,
    addPriority,
    removePriority,
    addCategory,
    removeCategory,
    activeProjectId,
    init,
    askConfirm,
    notify,
  } = useTrackerStore();

  const [exportLog, setExportLog] = useState("");
  const [newStatus, setNewStatus] = useState("");
  const [newPriority, setNewPriority] = useState("");
  const [newCategory, setNewCategory] = useState("");

  if (!showSettingsModal) return null;

  const native = isTauriRuntime();

  const handleExportXlsx = async () => {
    try {
      const path = await api.exportXlsxDialog(activeProjectId);
      if (path) {
        setExportLog(`Saved Excel workbook: ${path}`);
        notify("Exported .xlsx");
      }
    } catch (err) {
      setExportLog(String(err));
    }
  };

  const handleExportCsv = async () => {
    try {
      const path = await api.exportCsvDialog(activeProjectId);
      if (path) {
        setExportLog(`Saved CSV: ${path}`);
        notify("Exported .csv");
      }
    } catch (err) {
      setExportLog(String(err));
    }
  };

  const handleBackup = async () => {
    try {
      const path = await api.createBackupDialog();
      if (path) {
        setExportLog(`Backup created: ${path}`);
        notify("Database backup saved");
      }
    } catch (err) {
      setExportLog(String(err));
    }
  };

  const handleResetBrowser = () => {
    askConfirm({
      title: "Reset Local Preview",
      message: "Clear all locally cached browser preview tasks and workspaces?",
      confirmLabel: "Reset",
      onConfirm: async () => {
        api.clearBrowserData();
        await init();
        notify("Workspace reset");
        setShowSettingsModal(false);
      },
    });
  };

  return (
    <div className="modal-backdrop" onClick={() => setShowSettingsModal(false)}>
      <div
        className="modal-card"
        style={{ width: 580, maxHeight: "86vh", display: "flex", flexDirection: "column" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <span>Settings</span>
          <button
            className="btn btn-ghost btn-icon"
            onClick={() => setShowSettingsModal(false)}
          >
            <X size={15} />
          </button>
        </div>

        <div className="modal-body" style={{ gap: 18, overflowY: "auto" }}>
          {/* Appearance */}
          <div>
            <div className="field-label" style={{ marginBottom: 4 }}>
              Appearance
            </div>
            <div className="setting-row">
              <div>
                <div style={{ fontWeight: 500 }}>Theme</div>
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  Switch interface appearance
                </div>
              </div>
              <div className="segmented-tabs">
                <button
                  type="button"
                  className={`seg-tab ${theme === "dark" ? "active" : ""}`}
                  onClick={() => setTheme("dark")}
                  style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
                >
                  <Moon size={12} /> Dark
                </button>
                <button
                  type="button"
                  className={`seg-tab ${theme === "light" ? "active" : ""}`}
                  onClick={() => setTheme("light")}
                  style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
                >
                  <Sun size={12} /> Light
                </button>
              </div>
            </div>

            <div className="setting-row">
              <div>
                <div style={{ fontWeight: 500 }}>Font Family</div>
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  Interface typeface
                </div>
              </div>
              <Dropdown
                size="sm"
                align="right"
                value={prefs.fontFamily}
                options={FONT_OPTIONS}
                onChange={(v) => setPrefs({ fontFamily: v as FontOption })}
              />
            </div>

            <div className="setting-row">
              <div>
                <div style={{ fontWeight: 500 }}>App Size</div>
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  Interface zoom scale
                </div>
              </div>
              <div className="segmented-tabs">
                {SCALE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`seg-tab ${prefs.appScale === opt.value ? "active" : ""}`}
                    onClick={() => setPrefs({ appScale: opt.value })}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="setting-row">
              <div>
                <div style={{ fontWeight: 500 }}>Row Density</div>
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  Vertical spacing in task list
                </div>
              </div>
              <div className="segmented-tabs">
                <button
                  type="button"
                  className={`seg-tab ${prefs.density === "comfortable" ? "active" : ""}`}
                  onClick={() => setPrefs({ density: "comfortable" })}
                >
                  Comfortable
                </button>
                <button
                  type="button"
                  className={`seg-tab ${prefs.density === "compact" ? "active" : ""}`}
                  onClick={() => setPrefs({ density: "compact" })}
                >
                  Compact
                </button>
              </div>
            </div>
          </div>

          {/* Custom Task Fields */}
          <div>
            <div className="field-label" style={{ marginBottom: 10 }}>
              Task Options (Status, Priority, Category)
            </div>

            {/* Statuses */}
            <div className="taxonomy-block">
              <div className="taxonomy-head">Statuses</div>
              <div className="taxonomy-chips">
                {statuses.map((s) => (
                  <span key={s} className="taxonomy-chip">
                    <span
                      className="status-dot"
                      style={{ background: STATUS_COLORS[s]?.color || "var(--text-muted)" }}
                    />
                    <span>{s}</span>
                    {s !== "Done" && statuses.length > 1 && (
                      <button
                        type="button"
                        className="taxonomy-remove"
                        onClick={() => removeStatus(s)}
                        title={`Remove ${s}`}
                      >
                        <X size={11} />
                      </button>
                    )}
                  </span>
                ))}
              </div>
              <form
                className="taxonomy-add"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newStatus.trim()) return;
                  addStatus(newStatus);
                  setNewStatus("");
                }}
              >
                <input
                  className="input-field input-compact"
                  placeholder="Add status..."
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                />
                <button type="submit" className="btn" style={{ height: 30 }}>
                  <Plus size={12} /> Add
                </button>
              </form>
            </div>

            {/* Priorities */}
            <div className="taxonomy-block">
              <div className="taxonomy-head">Priorities</div>
              <div className="taxonomy-chips">
                {priorities.map((p) => (
                  <span key={p} className="taxonomy-chip">
                    <span
                      className="status-dot"
                      style={{ background: PRIORITY_COLORS[p] || "var(--text-muted)" }}
                    />
                    <span>{p}</span>
                    {priorities.length > 1 && (
                      <button
                        type="button"
                        className="taxonomy-remove"
                        onClick={() => removePriority(p)}
                        title={`Remove ${p}`}
                      >
                        <X size={11} />
                      </button>
                    )}
                  </span>
                ))}
              </div>
              <form
                className="taxonomy-add"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newPriority.trim()) return;
                  addPriority(newPriority);
                  setNewPriority("");
                }}
              >
                <input
                  className="input-field input-compact"
                  placeholder="Add priority..."
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value)}
                />
                <button type="submit" className="btn" style={{ height: 30 }}>
                  <Plus size={12} /> Add
                </button>
              </form>
            </div>

            {/* Categories */}
            <div className="taxonomy-block">
              <div className="taxonomy-head">Categories</div>
              <div className="taxonomy-chips">
                {categories.map((c) => (
                  <span key={c} className="taxonomy-chip">
                    <span>{c}</span>
                    {categories.length > 1 && (
                      <button
                        type="button"
                        className="taxonomy-remove"
                        onClick={() => removeCategory(c)}
                        title={`Remove ${c}`}
                      >
                        <X size={11} />
                      </button>
                    )}
                  </span>
                ))}
              </div>
              <form
                className="taxonomy-add"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newCategory.trim()) return;
                  addCategory(newCategory);
                  setNewCategory("");
                }}
              >
                <input
                  className="input-field input-compact"
                  placeholder="Add category..."
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                />
                <button type="submit" className="btn" style={{ height: 30 }}>
                  <Plus size={12} /> Add
                </button>
              </form>
            </div>
          </div>

          {/* New Task Defaults */}
          <div>
            <div className="field-label" style={{ marginBottom: 4 }}>
              New Task Defaults
            </div>
            <div className="setting-row">
              <span style={{ fontWeight: 500 }}>Default Status</span>
              <Dropdown
                size="sm"
                align="right"
                value={prefs.defaultStatus}
                options={statuses.map((s) => ({
                  value: s,
                  label: s,
                  dotColor: STATUS_COLORS[s]?.color || "var(--text-muted)",
                }))}
                onChange={(v) => setPrefs({ defaultStatus: v })}
              />
            </div>
            <div className="setting-row">
              <span style={{ fontWeight: 500 }}>Default Priority</span>
              <Dropdown
                size="sm"
                align="right"
                value={prefs.defaultPriority}
                options={priorities.map((p) => ({
                  value: p,
                  label: p,
                  dotColor: PRIORITY_COLORS[p] || "var(--text-muted)",
                }))}
                onChange={(v) => setPrefs({ defaultPriority: v })}
              />
            </div>
            <div className="setting-row">
              <span style={{ fontWeight: 500 }}>Default Category</span>
              <Dropdown
                size="sm"
                align="right"
                value={prefs.defaultCategory}
                options={categories.map((c) => ({ value: c, label: c }))}
                onChange={(v) => setPrefs({ defaultCategory: v })}
              />
            </div>
          </div>

          {/* Export & Backup */}
          <div>
            <div className="field-label" style={{ marginBottom: 10 }}>
              Export &amp; Backup
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {native && (
                <button className="btn" onClick={handleExportXlsx}>
                  <FileSpreadsheet size={13} /> Export .xlsx
                </button>
              )}
              <button className="btn" onClick={handleExportCsv}>
                <FileText size={13} /> Export .csv
              </button>
              {native && (
                <button className="btn" onClick={handleBackup}>
                  <Database size={13} /> Backup .sqlite3
                </button>
              )}
              {!native && (
                <button className="btn" onClick={handleResetBrowser}>
                  <Trash2 size={13} /> Reset Local Preview
                </button>
              )}
            </div>
            {exportLog && (
              <div
                className="mono"
                style={{
                  marginTop: 10,
                  fontSize: 11.5,
                  padding: "8px 10px",
                  borderRadius: 6,
                  background: "var(--bg-canvas)",
                  border: "1px solid var(--border-hairline)",
                  wordBreak: "break-all",
                }}
              >
                {exportLog}
              </div>
            )}
          </div>
        </div>

        <div className="modal-footer" style={{ justifyContent: "flex-end" }}>
          <button className="btn btn-primary" onClick={() => setShowSettingsModal(false)}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
