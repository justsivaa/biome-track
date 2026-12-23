import React, { useMemo, useState } from "react";
import {
  CheckSquare,
  ListTodo,
  MessageSquare,
  Paperclip,
  Plus,
  Trash2,
} from "lucide-react";
import { useTrackerStore } from "../store/useTrackerStore";
import {
  PRIORITY_COLORS,
  STATUS_COLORS,
  type TrackerItem,
} from "../types/models";
import { Dropdown } from "./Dropdown";

type SortKey = "seqNo" | "category" | "priority" | "status" | "module" | "dueDate";

export const TableView: React.FC = () => {
  const {
    items,
    groupBy,
    prefs,
    modules,
    statuses,
    priorities,
    categories,
    selectedItemId,
    selectItem,
    updateItem,
    checkedIds,
    toggleChecked,
    toggleCheckAll,
    clearChecked,
    bulkUpdate,
    bulkDelete,
    askConfirm,
    filters,
    analytics,
    setShowNewModal,
  } = useTrackerStore();

  const [sortKey, setSortKey] = useState<SortKey>("seqNo");
  const [sortAsc, setSortAsc] = useState(true);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((v) => !v);
    else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const sorted = useMemo(() => {
    const arr = [...items];
    arr.sort((a, b) => {
      const av = a[sortKey] ?? "";
      const bv = b[sortKey] ?? "";
      if (typeof av === "number" && typeof bv === "number") {
        return sortAsc ? av - bv : bv - av;
      }
      return sortAsc
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av));
    });
    return arr;
  }, [items, sortKey, sortAsc]);

  const grouped = useMemo(() => {
    if (groupBy === "none") return [{ label: "", rows: sorted }];
    const map = new Map<string, TrackerItem[]>();
    for (const row of sorted) {
      const key = String(row[groupBy] || "None");
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(row);
    }
    return Array.from(map.entries()).map(([label, rows]) => ({ label, rows }));
  }, [sorted, groupBy]);

  const isWorkspaceEmpty =
    (analytics?.total ?? 0) === 0 &&
    filters.search === "" &&
    filters.status === "All" &&
    filters.category === "All" &&
    filters.priority === "All" &&
    filters.module === "All";

  if (isWorkspaceEmpty) {
    return (
      <div className="empty-state">
        <div className="empty-icon-box">
          <ListTodo size={22} />
        </div>
        <h2 className="empty-title">No tasks yet</h2>
        <p className="empty-desc">
          Create your first task to start organizing work across modules and tracking progress.
        </p>
        <button className="btn btn-primary" onClick={() => setShowNewModal(true)}>
          <Plus size={14} /> New Task
        </button>
      </div>
    );
  }

  return (
    <>
      {checkedIds.length > 0 && (
        <div className="bulk-bar">
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <strong className="mono">{checkedIds.length} selected</strong>
            <Dropdown
              size="sm"
              value=""
              placeholder="Set Status"
              options={statuses.map((s) => ({
                value: s,
                label: s,
                dotColor: STATUS_COLORS[s]?.color || "var(--text-muted)",
              }))}
              onChange={(v) => void bulkUpdate({ status: v })}
            />
            <Dropdown
              size="sm"
              value=""
              placeholder="Set Priority"
              options={priorities.map((p) => ({
                value: p,
                label: p,
                dotColor: PRIORITY_COLORS[p] || "var(--text-muted)",
              }))}
              onChange={(v) => void bulkUpdate({ priority: v })}
            />
            <Dropdown
              size="sm"
              value=""
              placeholder="Set Module"
              options={modules.map((m) => ({ value: m, label: m }))}
              onChange={(v) => void bulkUpdate({ module: v })}
            />
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button className="btn btn-ghost" style={{ height: 28 }} onClick={clearChecked}>
              Cancel
            </button>
            <button
              className="btn btn-danger"
              style={{ height: 28 }}
              onClick={() =>
                askConfirm({
                  title: "Move Tasks to Bin",
                  message: `Move ${checkedIds.length} selected ${
                    checkedIds.length === 1 ? "task" : "tasks"
                  } to Bin? They will be permanently deleted after 30 days.`,
                  confirmLabel: "Move to Bin",
                  onConfirm: () => bulkDelete(),
                })
              }
            >
              <Trash2 size={12} /> Delete
            </button>
          </div>
        </div>
      )}

      <div className="table-wrap">
        <table className={`data-table ${prefs.density === "compact" ? "compact" : ""}`}>
          <thead>
            <tr>
              <th style={{ width: 42, textAlign: "center" }}>
                <input
                  type="checkbox"
                  className="ct-checkbox"
                  checked={items.length > 0 && checkedIds.length === items.length}
                  onChange={toggleCheckAll}
                />
              </th>
              <th style={{ width: 88 }} onClick={() => handleSort("seqNo")}>
                ID {sortKey === "seqNo" ? (sortAsc ? "↑" : "↓") : ""}
              </th>
              <th style={{ width: "39%" }}>Task</th>
              <th style={{ width: 114 }} onClick={() => handleSort("category")}>
                Category {sortKey === "category" ? (sortAsc ? "↑" : "↓") : ""}
              </th>
              <th style={{ width: 112 }} onClick={() => handleSort("priority")}>
                Priority {sortKey === "priority" ? (sortAsc ? "↑" : "↓") : ""}
              </th>
              <th style={{ width: 126 }} onClick={() => handleSort("status")}>
                Status {sortKey === "status" ? (sortAsc ? "↑" : "↓") : ""}
              </th>
              <th style={{ width: 122 }} onClick={() => handleSort("module")}>
                Module {sortKey === "module" ? (sortAsc ? "↑" : "↓") : ""}
              </th>
              <th style={{ width: 106 }} onClick={() => handleSort("dueDate")}>
                Completed Date {sortKey === "dueDate" ? (sortAsc ? "↑" : "↓") : ""}
              </th>
            </tr>
          </thead>
          <tbody>
            {grouped.map((group) => (
              <React.Fragment key={group.label || "all"}>
                {group.label && (
                  <tr className="group-row">
                    <td colSpan={8}>
                      {group.label} <span className="mono">({group.rows.length})</span>
                    </td>
                  </tr>
                )}
                {group.rows.map((item) => {
                  const isSelected = item.id === selectedItemId;
                  const isChecked = checkedIds.includes(item.id);
                  const stColor = STATUS_COLORS[item.status] || { color: "var(--text-secondary)", bg: "var(--bg-subtle)" };

                  return (
                    <tr
                      key={item.id}
                      className={isSelected ? "selected" : ""}
                      onClick={() => void selectItem(item.id)}
                    >
                      <td
                        style={{ textAlign: "center", paddingTop: 13 }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          className="ct-checkbox"
                          checked={isChecked}
                          onChange={() => toggleChecked(item.id)}
                        />
                      </td>
                      <td className="mono" style={{ fontSize: 12, color: "var(--text-muted)" }}>
                        {item.code}
                      </td>
                      <td>
                        <div className="feedback-cell">{item.feedback || item.title}</div>
                        {(item.subtaskCount > 0 ||
                          item.commentCount > 0 ||
                          item.attachmentCount > 0) && (
                          <div className="feedback-meta">
                            {item.subtaskCount > 0 && (
                              <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
                                <CheckSquare size={11} />
                                {item.subtaskDone}/{item.subtaskCount}
                              </span>
                            )}
                            {item.commentCount > 0 && (
                              <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
                                <MessageSquare size={11} />
                                {item.commentCount}
                              </span>
                            )}
                            {item.attachmentCount > 0 && (
                              <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
                                <Paperclip size={11} />
                                {item.attachmentCount}
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td>
                        <Dropdown
                          size="pill"
                          value={item.category}
                          options={categories.map((c) => ({ value: c, label: c }))}
                          onChange={(val) => void updateItem(item.id, { category: val })}
                        />
                      </td>
                      <td>
                        <Dropdown
                          size="pill"
                          value={item.priority}
                          options={priorities.map((p) => ({
                            value: p,
                            label: p,
                            dotColor: PRIORITY_COLORS[p] || "var(--text-muted)",
                          }))}
                          onChange={(val) => void updateItem(item.id, { priority: val })}
                        />
                      </td>
                      <td>
                        <Dropdown
                          size="pill"
                          pillStyle={stColor}
                          value={item.status}
                          options={statuses.map((s) => ({
                            value: s,
                            label: s,
                            dotColor: STATUS_COLORS[s]?.color || "var(--text-muted)",
                          }))}
                          onChange={(val) => void updateItem(item.id, { status: val })}
                        />
                      </td>
                      <td>
                        <span className="badge-subtle">{item.module || "General"}</span>
                      </td>
                      <td className="mono" style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                        {item.dueDate || "—"}
                      </td>
                    </tr>
                  );
                })}
              </React.Fragment>
            ))}
            {items.length === 0 && (
              <tr>
                <td
                  colSpan={8}
                  style={{
                    textAlign: "center",
                    padding: 48,
                    color: "var(--text-muted)",
                  }}
                >
                  No tasks match your current filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
};
