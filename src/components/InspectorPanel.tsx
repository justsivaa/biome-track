import React, { useEffect, useState } from "react";
import {
  CheckSquare,
  ExternalLink,
  History,
  MessageSquare,
  Minus,
  Paperclip,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { api } from "../services/api";
import { useTrackerStore } from "../store/useTrackerStore";
import {
  PRIORITY_COLORS,
  STATUS_COLORS,
} from "../types/models";
import { DatePicker } from "./DatePicker";
import { Dropdown } from "./Dropdown";

export const InspectorPanel: React.FC = () => {
  const {
    selectedDetails,
    selectItem,
    updateItem,
    deleteItem,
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
  const [newComment, setNewComment] = useState("");

  useEffect(() => {
    if (!selectedDetails) return;
    const it = selectedDetails.item;
    setTaskText(it.feedback || it.title);
    setRemarks(it.remarks);
    setEstimate(it.estimateHours != null ? String(it.estimateHours) : "");
  }, [selectedDetails?.item.id, selectedDetails?.item.updatedAt]);

  if (!selectedDetails) return null;
  const { item, subtasks, comments, attachments, activity } = selectedDetails;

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

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    await api.addComment(item.id, "Team", newComment.trim());
    setNewComment("");
    await selectItem(item.id);
  };

  const handleAddAttachment = async () => {
    try {
      const added = await api.pickAndAddAttachment(item.id);
      if (added) {
        await selectItem(item.id);
        notify(`Attached ${added.fileName}`);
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

  return (
    <aside className="inspector">
      <div className="inspector-header">
        <span className="mono" style={{ fontWeight: 600, fontSize: 12.5 }}>
          {item.code}
        </span>
        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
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

      <div className="inspector-body">
        <div className="field-group">
          <label className="field-label">Task</label>
          <textarea
            className="textarea-field"
            style={{ minHeight: 96, fontSize: 13.5, fontWeight: 450 }}
            placeholder="Write task details..."
            value={taskText}
            onChange={(e) => setTaskText(e.target.value)}
            onBlur={() => {
              const trimmed = taskText.trim();
              if (trimmed && trimmed !== item.feedback) {
                const firstLine =
                  trimmed
                    .split("\n")
                    .find((l) => l.trim().length > 0)
                    ?.trim()
                    .slice(0, 84) || trimmed.slice(0, 84);
                commitField({ feedback: trimmed, title: firstLine });
              }
            }}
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
            <span className="prop-label">Completed Date</span>
            <DatePicker
              fullWidth
              size="sm"
              align="right"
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
                onBlur={() => {
                  const parsed = estimate === "" ? null : parseFloat(estimate);
                  commitField({ estimateHours: Number.isNaN(parsed) ? null : parsed });
                }}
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
            style={{ minHeight: 58 }}
            placeholder="Additional notes..."
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            onBlur={() => {
              if (remarks !== item.remarks) commitField({ remarks });
            }}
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
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <label className="field-label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Paperclip size={12} /> Attachments ({attachments.length})
            </label>
            <button className="btn" style={{ height: 25, fontSize: 11.5 }} onClick={handleAddAttachment}>
              <Plus size={12} /> Attach
            </button>
          </div>
          {attachments.map((att) => (
            <div
              key={att.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "6px 8px",
                borderRadius: 6,
                border: "1px solid var(--border-hairline)",
                background: "var(--bg-canvas)",
              }}
            >
              <span style={{ fontSize: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {att.fileName}
              </span>
              <div style={{ display: "flex", gap: 4 }}>
                <button
                  className="btn btn-ghost btn-icon"
                  style={{ width: 22, height: 22 }}
                  onClick={() => void api.openAttachment(att.storedPath)}
                >
                  <ExternalLink size={12} />
                </button>
                <button
                  className="btn btn-ghost btn-icon"
                  style={{ width: 22, height: 22 }}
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
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="divider" />

        <div className="field-group">
          <label className="field-label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <MessageSquare size={12} /> Comments ({comments.length})
          </label>
          <form onSubmit={handleAddComment} style={{ display: "flex", gap: 6 }}>
            <input
              className="input-field input-compact"
              placeholder="Write a comment..."
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
            />
            <button type="submit" className="btn" style={{ height: 30 }}>
              Post
            </button>
          </form>
          {comments.map((c) => (
            <div className="comment-card" key={c.id}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: 11,
                  color: "var(--text-muted)",
                  marginBottom: 3,
                }}
              >
                <strong>{c.author}</strong>
                <span className="mono">{c.createdAt.slice(0, 16).replace("T", " ")}</span>
              </div>
              <div style={{ fontSize: 12.5 }}>{c.body}</div>
            </div>
          ))}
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
              <div key={a.id} style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>
                <span className="mono" style={{ color: "var(--text-faint)", marginRight: 6 }}>
                  {a.createdAt.slice(0, 10)}
                </span>
                {a.action} <strong>{a.fieldName}</strong>
                {a.oldValue ? `: ${a.oldValue} → ${a.newValue}` : `: ${a.newValue}`}
              </div>
            ))
          )}
        </div>
      </div>
    </aside>
  );
};
