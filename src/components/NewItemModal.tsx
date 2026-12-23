import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useTrackerStore } from "../store/useTrackerStore";
import {
  PRIORITY_COLORS,
  STATUS_COLORS,
} from "../types/models";
import { DatePicker } from "./DatePicker";
import { Dropdown } from "./Dropdown";

const LAST_FIELDS_KEY = "biometrack_last_task_fields_v1";

interface LastTaskFields {
  status?: string;
  priority?: string;
  category?: string;
  module?: string;
}

function loadLastFields(): LastTaskFields {
  try {
    const raw = localStorage.getItem(LAST_FIELDS_KEY);
    if (raw) return JSON.parse(raw) as LastTaskFields;
  } catch {
    // ignore
  }
  return {};
}

function saveLastFields(fields: LastTaskFields): void {
  try {
    localStorage.setItem(LAST_FIELDS_KEY, JSON.stringify(fields));
  } catch {
    // ignore
  }
}

function todayIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export const NewItemModal: React.FC = () => {
  const { showNewModal, setShowNewModal, createItem, prefs, modules, statuses, priorities, categories, filters, addModule } =
    useTrackerStore();
  const [taskText, setTaskText] = useState("");
  const [category, setCategory] = useState(prefs.defaultCategory);
  const [priority, setPriority] = useState(prefs.defaultPriority);
  const [status, setStatus] = useState(prefs.defaultStatus);
  const [moduleName, setModuleName] = useState(modules[0] || "General");
  const [completedDate, setCompletedDate] = useState<string | null>(null);

  useEffect(() => {
    if (showNewModal) {
      const saved = loadLastFields();
      const nextStatus = saved.status || prefs.defaultStatus;
      const nextPriority = saved.priority || prefs.defaultPriority;
      const nextCategory = saved.category || prefs.defaultCategory;
      const nextModule =
        filters.module && filters.module !== "All" && modules.includes(filters.module)
          ? filters.module
          : saved.module && modules.includes(saved.module)
            ? saved.module
            : modules[0] || "General";

      setStatus(nextStatus);
      setPriority(nextPriority);
      setCategory(nextCategory);
      setModuleName(nextModule);
      setCompletedDate(nextStatus === "Done" ? todayIsoDate() : null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showNewModal]);

  if (!showNewModal) return null;

  const updateStatus = (val: string) => {
    setStatus(val);
    saveLastFields({ status: val, priority, category, module: moduleName });
    if (val === "Done") {
      setCompletedDate((prev) => prev || todayIsoDate());
    } else {
      setCompletedDate(null);
    }
  };

  const updatePriority = (val: string) => {
    setPriority(val);
    saveLastFields({ status, priority: val, category, module: moduleName });
  };

  const updateCategory = (val: string) => {
    setCategory(val);
    saveLastFields({ status, priority, category: val, module: moduleName });
  };

  const updateModule = (val: string) => {
    setModuleName(val);
    saveLastFields({ status, priority, category, module: val });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskText.trim()) return;
    saveLastFields({ status, priority, category, module: moduleName });
    await createItem({
      feedback: taskText.trim(),
      category,
      priority,
      status,
      module: moduleName || "General",
      dueDate: completedDate || (status === "Done" ? todayIsoDate() : null),
      remarks: "",
    });
    setTaskText("");
    setCompletedDate(status === "Done" ? todayIsoDate() : null);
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
                  options={statuses.map((s) => ({
                    value: s,
                    label: s,
                    dotColor: STATUS_COLORS[s]?.color || "var(--text-muted)",
                  }))}
                  onChange={updateStatus}
                />
              </div>

              <div className="modal-prop-field">
                <span className="modal-prop-label">Priority</span>
                <Dropdown
                  fullWidth
                  size="sm"
                  value={priority}
                  options={priorities.map((p) => ({
                    value: p,
                    label: p,
                    dotColor: PRIORITY_COLORS[p] || "var(--text-muted)",
                  }))}
                  onChange={updatePriority}
                />
              </div>

              <div className="modal-prop-field">
                <span className="modal-prop-label">Category</span>
                <Dropdown
                  fullWidth
                  size="sm"
                  value={category}
                  options={categories.map((c) => ({ value: c, label: c }))}
                  onChange={updateCategory}
                />
              </div>

              <div className="modal-prop-field">
                <span className="modal-prop-label">Module</span>
                <Dropdown
                  fullWidth
                  size="sm"
                  value={moduleName}
                  options={moduleOptions}
                  onChange={updateModule}
                  creatable
                  createPlaceholder="New module..."
                  onCreateOption={(name) => {
                    addModule(name);
                    updateModule(name);
                  }}
                />
              </div>

              <div className="modal-prop-field">
                <span className="modal-prop-label">Completed Date</span>
                <DatePicker
                  fullWidth
                  size="sm"
                  align="right"
                  value={completedDate}
                  onChange={setCompletedDate}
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
