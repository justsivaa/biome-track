import React, { useState } from "react";
import {
  Database,
  FileSpreadsheet,
  FileText,
  Moon,
  Palette,
  Plus,
  SlidersHorizontal,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import { api, isTauriRuntime } from "../services/api";
import {
  useTrackerStore,
  type FontOption,
  type ScaleOption,
} from "../store/useTrackerStore";
import { PRIORITY_COLORS, STATUS_COLORS } from "../types/models";
import { Dropdown } from "./Dropdown";

type SettingsTab = "appearance" | "workflow" | "data";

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

const TAB_META: Record<SettingsTab, { title: string; subtitle: string }> = {
  appearance: {
    title: "Appearance",
    subtitle: "Customize theme, typography, zoom scale, and table density",
  },
  workflow: {
    title: "Workflow & Fields",
    subtitle: "Configure default task values and custom statuses, priorities, and categories",
  },
  data: {
    title: "Data & Backup",
    subtitle: "Export tasks to spreadsheets or create a full SQLite database backup",
  },
};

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

  const [activeTab, setActiveTab] = useState<SettingsTab>("appearance");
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

  const navItems: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
    { id: "appearance", label: "Appearance", icon: <Palette size={15} /> },
    { id: "workflow", label: "Workflow", icon: <SlidersHorizontal size={15} /> },
    { id: "data", label: "Data & Backup", icon: <Database size={15} /> },
  ];

  const meta = TAB_META[activeTab];

  return (
    <div className="modal-backdrop" onClick={() => setShowSettingsModal(false)}>
      <div
        className="modal-card settings-shell"
        onClick={(e) => e.stopPropagation()}
      >
        <aside className="settings-nav">
          <div className="settings-nav-header">
            <span className="settings-nav-title">Settings</span>
          </div>
          <div className="settings-nav-list">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`settings-nav-item ${activeTab === item.id ? "active" : ""}`}
                onClick={() => setActiveTab(item.id)}
              >
                <span className="settings-nav-item-left">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
              </button>
            ))}
          </div>
        </aside>

        <section className="settings-content">
          <div className="settings-content-header">
            <div>
              <h2 className="settings-section-title">{meta.title}</h2>
              <p className="settings-section-sub">{meta.subtitle}</p>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              onClick={() => setShowSettingsModal(false)}
              aria-label="Close settings"
            >
              <X size={16} />
            </button>
          </div>

          <div className="settings-content-body">
            {activeTab === "appearance" && (
              <>
                <div className="settings-group">
                  <div className="settings-group-label">Interface</div>
                  <div className="settings-group-card">
                    <div className="setting-row">
                      <div>
                        <div className="setting-title">Theme</div>
                        <div className="setting-desc">Switch between dark and light surfaces</div>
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
                        <div className="setting-title">Font Family</div>
                        <div className="setting-desc">Primary typeface across workspace views</div>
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
                        <div className="setting-title">Time Format</div>
                        <div className="setting-desc">Display completed dates in 12-hour (AM/PM) or 24-hour time</div>
                      </div>
                      <div className="segmented-tabs">
                        <button
                          type="button"
                          className={`seg-tab ${(prefs.timeFormat || "12h") === "12h" ? "active" : ""}`}
                          onClick={() => setPrefs({ timeFormat: "12h" })}
                        >
                          12h (AM/PM)
                        </button>
                        <button
                          type="button"
                          className={`seg-tab ${prefs.timeFormat === "24h" ? "active" : ""}`}
                          onClick={() => setPrefs({ timeFormat: "24h" })}
                        >
                          24h
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="settings-group">
                  <div className="settings-group-label">Layout &amp; Scale</div>
                  <div className="settings-group-card">
                    <div className="setting-row">
                      <div>
                        <div className="setting-title">App Size</div>
                        <div className="setting-desc">Adjust overall interface zoom level</div>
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
                        <div className="setting-title">Row Density</div>
                        <div className="setting-desc">Vertical padding in task tables and lists</div>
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
                </div>
              </>
            )}

            {activeTab === "workflow" && (
              <>
                <div className="settings-group">
                  <div className="settings-group-label">New Task Defaults</div>
                  <div className="settings-group-card">
                    <div className="setting-row">
                      <div>
                        <div className="setting-title">Default Status</div>
                        <div className="setting-desc">Initial status for newly created tasks</div>
                      </div>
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
                      <div>
                        <div className="setting-title">Default Priority</div>
                        <div className="setting-desc">Initial priority level for new tasks</div>
                      </div>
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
                      <div>
                        <div className="setting-title">Default Category</div>
                        <div className="setting-desc">Initial category tag for new tasks</div>
                      </div>
                      <Dropdown
                        size="sm"
                        align="right"
                        value={prefs.defaultCategory}
                        options={categories.map((c) => ({ value: c, label: c }))}
                        onChange={(v) => setPrefs({ defaultCategory: v })}
                      />
                    </div>
                  </div>
                </div>

                <div className="settings-group">
                  <div className="settings-group-label">Custom Options</div>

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

                  <div className="taxonomy-block" style={{ marginBottom: 0 }}>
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
              </>
            )}

            {activeTab === "data" && (
              <>
                <div className="settings-group">
                  <div className="settings-group-label">Export</div>
                  <div className="settings-group-card">
                    {native && (
                      <div className="setting-row">
                        <div>
                          <div className="setting-title">Excel Workbook (.xlsx)</div>
                          <div className="setting-desc">Formatted spreadsheet of the active workspace</div>
                        </div>
                        <button className="btn" onClick={handleExportXlsx}>
                          <FileSpreadsheet size={13} /> Export .xlsx
                        </button>
                      </div>
                    )}
                    <div className="setting-row">
                      <div>
                        <div className="setting-title">CSV Spreadsheet (.csv)</div>
                        <div className="setting-desc">Plain comma-separated export for any tool</div>
                      </div>
                      <button className="btn" onClick={handleExportCsv}>
                        <FileText size={13} /> Export .csv
                      </button>
                    </div>
                  </div>
                </div>

                <div className="settings-group">
                  <div className="settings-group-label">Database</div>
                  <div className="settings-group-card">
                    {native ? (
                      <div className="setting-row">
                        <div>
                          <div className="setting-title">SQLite Online Backup</div>
                          <div className="setting-desc">Save a complete snapshot of all workspaces and tasks</div>
                        </div>
                        <button className="btn" onClick={handleBackup}>
                          <Database size={13} /> Backup .sqlite3
                        </button>
                      </div>
                    ) : (
                      <div className="setting-row">
                        <div>
                          <div className="setting-title">Reset Browser Preview</div>
                          <div className="setting-desc">Clear cached browser preview data</div>
                        </div>
                        <button className="btn" onClick={handleResetBrowser}>
                          <Trash2 size={13} /> Reset
                        </button>
                      </div>
                    )}
                  </div>
                  {exportLog && (
                    <div
                      className="mono"
                      style={{
                        marginTop: 10,
                        fontSize: 11.5,
                        padding: "9px 11px",
                        borderRadius: 8,
                        background: "var(--bg-canvas)",
                        border: "1px solid var(--border-hairline)",
                        wordBreak: "break-all",
                      }}
                    >
                      {exportLog}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
