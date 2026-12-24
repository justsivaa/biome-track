import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckSquare,
  FolderOpen,
  FolderPlus,
  History,
  Minus,
  Paperclip,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { api } from "../services/api";
import { useTrackerStore } from "../store/useTrackerStore";
import {
  PRIORITY_COLORS,
  STATUS_COLORS,
} from "../types/models";
import { formatDateTime } from "../utils/dateFormat";
import { DatePicker } from "./DatePicker";
import { Dropdown } from "./Dropdown";

const RIGHT_SIDEBAR_STORAGE_KEY = "biometrack_right_sidebar_w";
const DEFAULT_INSPECTOR_WIDTH = 420;
const MIN_INSPECTOR_WIDTH = 320;
const MAX_INSPECTOR_WIDTH = 720;

function loadInspectorWidth(): number {
  try {
    const raw = localStorage.getItem(RIGHT_SIDEBAR_STORAGE_KEY);
    const n = raw ? Number(raw) : DEFAULT_INSPECTOR_WIDTH;
    if (!Number.isNaN(n) && n >= MIN_INSPECTOR_WIDTH && n <= MAX_INSPECTOR_WIDTH) {
      return n;
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_INSPECTOR_WIDTH;
}

export const InspectorPanel: React.FC = () => {
  const {
    selectedDetails,
    selectItem,
    updateItem,
    deleteItem,
    prefs,
    modules,
    statuses,
    priorities,
    categories,
    addModule,
    askConfirm,
    notify,
  } = useTrackerStore();

  const [taskText, setTaskText] = useState("");
  const [remarks, setRemarks] = useState("");
  const [estimate, setEstimate] = useState("");
  const [newSubtask, setNewSubtask] = useState("");
  const [saving, setSaving] = useState(false);

  // Adjustable right sidebar width
  const [panelWidth, setPanelWidth] = useState<number>(loadInspectorWidth);
  const [isResizing, setIsResizing] = useState(false);
  const resizeRef = useRef<{ startX: number; startW: number } | null>(null);

  useEffect(() => {
    if (!selectedDetails) return;
    const it = selectedDetails.item;
    setTaskText(it.feedback || it.title);
    setRemarks(it.remarks || "");
    setEstimate(it.estimateHours != null ? String(it.estimateHours) : "");
  }, [selectedDetails?.item.id, selectedDetails?.item.updatedAt]);

  // Pointer-event drag resize for right sidebar
  useEffect(() => {
    if (!isResizing) return;

    const onPointerMove = (e: PointerEvent) => {
      const st = resizeRef.current;
      if (!st) return;
      const next = Math.min(
        MAX_INSPECTOR_WIDTH,
        Math.max(MIN_INSPECTOR_WIDTH, Math.round(st.startW + (st.startX - e.clientX)))
      );
      setPanelWidth(next);
    };

    const onPointerUp = () => {
      setIsResizing(false);
      resizeRef.current = null;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };

    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [isResizing]);

  useEffect(() => {
    try {
      localStorage.setItem(RIGHT_SIDEBAR_STORAGE_KEY, String(panelWidth));
    } catch {
      // ignore storage errors
    }
  }, [panelWidth]);

  const item = selectedDetails?.item;
  const origTask = item ? item.feedback || item.title : "";
  const origRemarks = item ? item.remarks || "" : "";
  const origEstimate = item && item.estimateHours != null ? String(item.estimateHours) : "";

  const isDirty = Boolean(
    item &&
      (taskText !== origTask || remarks !== origRemarks || estimate !== origEstimate)
  );

  const handleSaveChanges = useCallback(async () => {
    if (!item || !isDirty || saving) return;
    const patch: Record<string, unknown> = {};

    if (taskText !== origTask) {
      const trimmed = taskText.trim();
      if (!trimmed) {
        notify("Task description cannot be empty");
        return;
      }
      const firstLine =
        trimmed
          .split("\n")
          .find((l) => l.trim().length > 0)
          ?.trim()
          .slice(0, 84) || trimmed.slice(0, 84);
      patch.feedback = trimmed;
      patch.title = firstLine;
    }

    if (remarks !== origRemarks) {
      patch.remarks = remarks;
    }

    if (estimate !== origEstimate) {
      const parsed = estimate.trim() === "" ? null : parseFloat(estimate);
      patch.estimateHours = parsed !== null && !Number.isNaN(parsed) ? parsed : null;
    }

    if (Object.keys(patch).length === 0) return;
    setSaving(true);
    try {
      await updateItem(item.id, patch);
      notify("Changes saved");
    } finally {
      setSaving(false);
    }
  }, [item, isDirty, saving, taskText, origTask, remarks, origRemarks, estimate, origEstimate, updateItem, notify]);

  const handleDiscardChanges = () => {
    setTaskText(origTask);
    setRemarks(origRemarks);
    setEstimate(origEstimate);
  };

  // Ctrl+S / Cmd+S shortcut to save inspector edits
  useEffect(() => {
    if (!isDirty) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void handleSaveChanges();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isDirty, handleSaveChanges]);

  if (!selectedDetails || !item) return null;
  const { subtasks, attachments, activity } = selectedDetails;

  const commitField = (patch: Record<string, unknown>) => {
    void updateItem(item.id, patch);
  };

  const handleAddSubtask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubtask.trim()) return;
    await api.addSubtask(item.id, newSubtask.trim());
    setNewSubtask("");
    await selectItem(item.id);
  };

  const handleToggleSubtask = async (subId: string, completed: boolean) => {
    await api.toggleSubtask(subId, completed);
    await selectItem(item.id);
  };

  const handleDeleteSubtask = async (subId: string) => {
    await api.deleteSubtask(subId);
    await selectItem(item.id);
  };

  const handleAddAttachments = async () => {
    try {
      const added = await api.pickAndAddAttachments(item.id);
      if (added.length > 0) {
        await selectItem(item.id);
        notify(
          added.length === 1
            ? `Attached ${added[0].fileName}`
            : `Attached ${added.length} files`
        );
      }
    } catch (err) {
      notify(String(err));
    }
  };

  const handleAddFolder = async () => {
    try {
      const added = await api.pickAndAddFolder(item.id);
      if (added.length > 0) {
        await selectItem(item.id);
        notify(
          added.length === 1
            ? `Attached folder (1 file)`
            : `Attached folder (${added.length} files)`
        );
      }
    } catch (err) {
      notify(String(err));
    }
  };

  const handleDelete = () => {
    askConfirm({
      title: "Move Task to Bin",
      message: `Move ${item.code} to Bin? It will be permanently deleted after 30 days.`,
      confirmLabel: "Move to Bin",
      onConfirm: () => deleteItem(item.id),
    });
  };

  const startResize = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    resizeRef.current = { startX: e.clientX, startW: panelWidth };
    setIsResizing(true);
  };

  return (
    <aside
      className={`inspector ${isResizing ? "resizing" : ""}`}
      style={{ width: panelWidth, minWidth: panelWidth }}
    >
      <div
        className={`inspector-resizer ${isResizing ? "active" : ""}`}
        onPointerDown={startResize}
        onDoubleClick={() => setPanelWidth(DEFAULT_INSPECTOR_WIDTH)}
        title="Drag to resize panel (double-click to reset)"
      />

      <div className="inspector-header">
        <span className="mono" style={{ fontWeight: 600, fontSize: 12.5 }}>
          {item.code}
        </span>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          {isDirty && (
            <>
              <button
                type="button"
                className="btn btn-ghost"
                style={{ height: 26, padding: "0 8px", fontSize: 11.5 }}
                onClick={handleDiscardChanges}
                disabled={saving}
                title="Discard unsaved edits"
              >
                <RotateCcw size={12} /> Discard
              </button>
              <button
                type="button"
                className="btn btn-primary"
                style={{ height: 26, padding: "0 10px", fontSize: 11.5 }}
                onClick={() => void handleSaveChanges()}
                disabled={saving}
                title="Save changes (Ctrl+S)"
              >
                <Save size={12} /> {saving ? "Saving..." : "Save"}
              </button>
            </>
          )}
          <button
            className="btn btn-ghost btn-icon"
            onClick={handleDelete}
            title="Delete task"
          >
            <Trash2 size={14} />
          </button>
          <button
            className="btn btn-ghost btn-icon"
            onClick={() => void selectItem(null)}
            title="Close (Esc)"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {isDirty && (
        <div className="inspector-save-banner">
          <span>You have unsaved changes</span>
          <span className="mono" style={{ fontSize: 10.5, opacity: 0.75 }}>
            Ctrl+S
          </span>
        </div>
      )}

      <div className="inspector-body">
        <div className="field-group">
          <label className="field-label">Task</label>
          <textarea
            className="textarea-field"
            style={{ minHeight: 144, fontSize: 13.5, fontWeight: 450 }}
            placeholder="Write task details..."
            value={taskText}
            onChange={(e) => setTaskText(e.target.value)}
          />
        </div>

        <div className="prop-list">
          <div className="prop-row">
            <span className="prop-label">Status</span>
            <Dropdown
              fullWidth
              size="sm"
              value={item.status}
              options={statuses.map((s) => ({
                value: s,
                label: s,
                dotColor: STATUS_COLORS[s]?.color || "var(--text-muted)",
              }))}
              onChange={(v) => commitField({ status: v })}
            />
          </div>
          <div className="prop-row">
            <span className="prop-label">Priority</span>
            <Dropdown
              fullWidth
              size="sm"
              value={item.priority}
              options={priorities.map((p) => ({
                value: p,
                label: p,
                dotColor: PRIORITY_COLORS[p] || "var(--text-muted)",
              }))}
              onChange={(v) => commitField({ priority: v })}
            />
          </div>
          <div className="prop-row">
            <span className="prop-label">Category</span>
            <Dropdown
              fullWidth
              size="sm"
              value={item.category}
              options={categories.map((c) => ({ value: c, label: c }))}
              onChange={(v) => commitField({ category: v })}
            />
          </div>
          <div className="prop-row">
            <span className="prop-label">Module</span>
            <Dropdown
              fullWidth
              size="sm"
              value={item.module || "General"}
              options={Array.from(new Set([...modules, item.module || "General"])).map((m) => ({
                value: m,
                label: m,
              }))}
              onChange={(v) => commitField({ module: v })}
              creatable
              createPlaceholder="New module..."
              onCreateOption={(name) => {
                addModule(name);
                commitField({ module: name });
              }}
            />
          </div>
          <div className="prop-row">
            <span className="prop-label">Created Date</span>
            <span
              className="mono"
              style={{
                fontSize: 12,
                color: "var(--text-secondary)",
                padding: "4px 2px",
              }}
            >
              {formatDateTime(item.createdAt, prefs.timeFormat)}
            </span>
          </div>
          <div className="prop-row">
            <span className="prop-label">Completed Date</span>
            <DatePicker
              fullWidth
              size="sm"
              align="right"
              placeholder="Completed date"
              value={item.dueDate}
              onChange={(v) => commitField({ dueDate: v })}
            />
          </div>
          <div className="prop-row">
            <span className="prop-label">Estimate (hrs)</span>
            <div className="estimate-stepper">
              <button
                type="button"
                className="estimate-step-btn"
                title="Decrease 0.5 hr"
                onClick={() => {
                  const cur = parseFloat(estimate) || 0;
                  const next = Math.max(0, Math.round((cur - 0.5) * 10) / 10);
                  setEstimate(next === 0 ? "" : String(next));
                  commitField({ estimateHours: next === 0 ? null : next });
                }}
              >
                <Minus size={11} />
              </button>
              <input
                type="number"
                step="0.5"
                min="0"
                className="estimate-input mono"
                placeholder="0.0"
                value={estimate}
                onChange={(e) => setEstimate(e.target.value)}
              />
              <button
                type="button"
                className="estimate-step-btn"
                title="Increase 0.5 hr"
                onClick={() => {
                  const cur = parseFloat(estimate) || 0;
                  const next = Math.round((cur + 0.5) * 10) / 10;
                  setEstimate(String(next));
                  commitField({ estimateHours: next });
                }}
              >
                <Plus size={11} />
              </button>
            </div>
          </div>
        </div>

        <div className="field-group">
          <label className="field-label">Notes</label>
          <textarea
            className="textarea-field"
            style={{ minHeight: 156 }}
            placeholder="Additional notes..."
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
          />
        </div>

        <div className="divider" />

        <div className="field-group">
          <label className="field-label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <CheckSquare size={12} /> Checklist ({subtasks.filter((s) => s.completed).length}/
            {subtasks.length})
          </label>
          {subtasks.map((sub) => (
            <div className="subtask-row" key={sub.id}>
              <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  className="ct-checkbox"
                  checked={sub.completed}
                  onChange={(e) => void handleToggleSubtask(sub.id, e.target.checked)}
                />
                <span
                  style={{
                    textDecoration: sub.completed ? "line-through" : "none",
                    color: sub.completed ? "var(--text-muted)" : "var(--text-primary)",
                  }}
                >
                  {sub.title}
                </span>
              </label>
              <button
                className="btn btn-ghost btn-icon"
                style={{ width: 22, height: 22 }}
                onClick={() => void handleDeleteSubtask(sub.id)}
              >
                <X size={12} />
              </button>
            </div>
          ))}
          <form onSubmit={handleAddSubtask} style={{ display: "flex", gap: 6, marginTop: 4 }}>
            <input
              className="input-field input-compact"
              placeholder="Add checklist item..."
              value={newSubtask}
              onChange={(e) => setNewSubtask(e.target.value)}
            />
            <button type="submit" className="btn" style={{ height: 30 }}>
              <Plus size={13} />
            </button>
          </form>
        </div>

        <div className="divider" />

        <div className="field-group">
          <label className="field-label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <History size={12} /> Activity
          </label>
          {activity.length === 0 ? (
            <div style={{ fontSize: 12, color: "var(--text-muted)" }}>No activity yet.</div>
          ) : (
            activity.map((a) => (
              <div key={a.id} style={{ fontSize: 11.5, color: "var(--text-secondary)", lineHeight: 1.5 }}>
                <span className="mono" style={{ color: "var(--text-faint)", marginRight: 6 }}>
                  {formatDateTime(a.createdAt, prefs.timeFormat)}
                </span>
                {a.action} <strong>{a.fieldName}</strong>
                {a.oldValue ? `: ${a.oldValue} → ${a.newValue}` : `: ${a.newValue}`}
              </div>
            ))
          )}
        </div>

        <div className="divider" />

        {/* Attachments Section at Bottom with Dedicated Design & Space */}
        <div className="attachments-section">
          <div className="attachments-header">
            <label className="field-label" style={{ display: "flex", alignItems: "center", gap: 6, margin: 0 }}>
              <Paperclip size={12} /> Attachments ({attachments.length})
            </label>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <button
                type="button"
                className="btn"
                style={{ height: 27, padding: "0 9px", fontSize: 11.5 }}
                onClick={handleAddAttachments}
                title="Attach one or more files"
              >
                <Upload size={12} /> Files
              </button>
              <button
                type="button"
                className="btn"
                style={{ height: 27, padding: "0 9px", fontSize: 11.5 }}
                onClick={handleAddFolder}
                title="Attach an entire folder with its file structure"
              >
                <FolderPlus size={12} /> Folder
              </button>
            </div>
          </div>

          {attachments.length === 0 ? (
            <button
              type="button"
              className="attachments-empty"
              onClick={handleAddAttachments}
            >
              <Paperclip size={14} />
              <span>No files attached yet — attach files or a folder</span>
            </button>
          ) : (
            <div className="attachments-list">
              {attachments.map((att) => (
                <div key={att.id} className="attachment-row">
                  <div
                    className="attachment-info"
                    style={{ cursor: "pointer" }}
                    title={`${att.fileName} (click to open file)`}
                    onClick={() => void api.openAttachment(att.storedPath)}
                  >
                    <Paperclip size={12} style={{ color: "var(--text-muted)", flexShrink: 0 }} />
                    <span className="attachment-name">{att.fileName}</span>
                  </div>
                  <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      style={{ width: 24, height: 24 }}
                      onClick={() => void api.revealAttachment(att.storedPath)}
                      title="Show in File Explorer"
                    >
                      <FolderOpen size={12} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      style={{ width: 24, height: 24 }}
                      onClick={() =>
                        askConfirm({
                          title: "Delete Attachment",
                          message: `Remove "${att.fileName}" from ${item.code}?`,
                          confirmLabel: "Remove",
                          onConfirm: async () => {
                            await api.deleteAttachment(att.id);
                            await selectItem(item.id);
                          },
                        })
                      }
                      title="Remove attachment"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
