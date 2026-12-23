import React, { useState } from "react";
import { Database, FileSpreadsheet, FileText, Moon, Sun, Trash2, X } from "lucide-react";
import { api, isTauriRuntime } from "../services/api";
import {
  useTrackerStore,
  type FontOption,
  type ScaleOption,
} from "../store/useTrackerStore";
import {
  CATEGORIES,
  PRIORITIES,
  PRIORITY_COLORS,
  STATUSES,
  STATUS_COLORS,
} from "../types/models";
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
    activeProjectId,
    init,
    askConfirm,
    notify,
  } = useTrackerStore();

  const [exportLog, setExportLog] = useState("");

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
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>Settings</span>
          <button
            className="btn btn-ghost btn-icon"
            onClick={() => setShowSettingsModal(false)}
          >
            <X size={15} />
          </button>
        </div>

        <div className="modal-body" style={{ gap: 16 }}>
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
                options={STATUSES.map((s) => ({
                  value: s,
                  label: s,
                  dotColor: STATUS_COLORS[s]?.color,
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
                options={PRIORITIES.map((p) => ({
                  value: p,
                  label: p,
                  dotColor: PRIORITY_COLORS[p],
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
                options={CATEGORIES.map((c) => ({ value: c, label: c }))}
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
