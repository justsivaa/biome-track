import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useTrackerStore } from "../store/useTrackerStore";
import {
  CATEGORIES,
  PRIORITIES,
  PRIORITY_COLORS,
  STATUSES,
  STATUS_COLORS,
} from "../types/models";
import { DatePicker } from "./DatePicker";
import { Dropdown } from "./Dropdown";

export const NewItemModal: React.FC = () => {
  const { showNewModal, setShowNewModal, createItem, prefs, modules, addModule } =
    useTrackerStore();
  const [taskText, setTaskText] = useState("");
  const [category, setCategory] = useState(prefs.defaultCategory);
  const [priority, setPriority] = useState(prefs.defaultPriority);
  const [status, setStatus] = useState(prefs.defaultStatus);
  const [moduleName, setModuleName] = useState(modules[0] || "General");
  const [dueDate, setDueDate] = useState<string | null>(null);

  useEffect(() => {
    if (showNewModal) {
      setCategory(prefs.defaultCategory);
      setPriority(prefs.defaultPriority);
      setStatus(prefs.defaultStatus);
      setModuleName(modules[0] || "General");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showNewModal]);

  if (!showNewModal) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskText.trim()) return;
    await createItem({
      feedback: taskText.trim(),
      category,
      priority,
      status,
      module: moduleName || "General",
      dueDate,
      remarks: "",
    });
    setTaskText("");
    setDueDate(null);
    setShowNewModal(false);
  };

  const moduleOptions = Array.from(new Set([...modules, moduleName || "General"])).map((m) => ({
    value: m,
    label: m,
  }));

  return (
    <div className="modal-backdrop" onClick={() => setShowNewModal(false)}>
      <div className="modal-card" style={{ width: 620 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>New Task</span>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={() => setShowNewModal(false)}
          >
            <X size={15} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <textarea
              className="modal-task-input"
              autoFocus
              required
              placeholder="Write your task... (supports multiple lines)"
              value={taskText}
              onChange={(e) => setTaskText(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  void handleSubmit(e);
                }
              }}
            />

            <div className="modal-props-grid">
              <div className="modal-prop-field">
                <span className="modal-prop-label">Status</span>
                <Dropdown
                  fullWidth
                  size="sm"
                  value={status}
                  options={STATUSES.map((s) => ({
                    value: s,
                    label: s,
                    dotColor: STATUS_COLORS[s]?.color,
                  }))}
                  onChange={setStatus}
                />
              </div>

              <div className="modal-prop-field">
                <span className="modal-prop-label">Priority</span>
                <Dropdown
                  fullWidth
                  size="sm"
                  value={priority}
                  options={PRIORITIES.map((p) => ({
                    value: p,
                    label: p,
                    dotColor: PRIORITY_COLORS[p],
                  }))}
                  onChange={setPriority}
                />
              </div>

              <div className="modal-prop-field">
                <span className="modal-prop-label">Category</span>
                <Dropdown
                  fullWidth
                  size="sm"
                  value={category}
                  options={CATEGORIES.map((c) => ({ value: c, label: c }))}
                  onChange={setCategory}
                />
              </div>

              <div className="modal-prop-field">
                <span className="modal-prop-label">Module</span>
                <Dropdown
                  fullWidth
                  size="sm"
                  value={moduleName}
                  options={moduleOptions}
                  onChange={setModuleName}
                  creatable
                  createPlaceholder="New module..."
                  onCreateOption={(name) => {
                    addModule(name);
                    setModuleName(name);
                  }}
                />
              </div>

              <div className="modal-prop-field">
                <span className="modal-prop-label">Due Date</span>
                <DatePicker
                  fullWidth
                  size="sm"
                  align="right"
                  value={dueDate}
                  onChange={setDueDate}
                  placeholder="Select date"
                />
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
              <span className="kbd">Tab</span> + <span className="kbd">↑↓</span> to change fields ·{" "}
              <span className="kbd">Ctrl+Enter</span> to save
            </span>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                className="btn"
                onClick={() => setShowNewModal(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                Create Task
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
