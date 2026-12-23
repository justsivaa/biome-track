import React from "react";
import { useTrackerStore } from "../store/useTrackerStore";
import { STATUSES, type ItemStatus } from "../types/models";

const STATUS_COLOR: Record<string, string> = {
  Open: "var(--status-open)",
  "In Progress": "var(--status-progress)",
  "In Review": "var(--status-review)",
  Completed: "var(--status-completed)",
  Later: "var(--status-later)",
  Blocked: "var(--status-blocked)",
};

export const BoardView: React.FC = () => {
  const { items, selectedItemId, selectItem, updateItem } = useTrackerStore();

  const onDragStart = (e: React.DragEvent, itemId: string) => {
    e.dataTransfer.setData("text/plain", itemId);
  };

  const onDrop = (e: React.DragEvent, targetStatus: ItemStatus) => {
    e.preventDefault();
    const itemId = e.dataTransfer.getData("text/plain");
    if (itemId) {
      void updateItem(itemId, { status: targetStatus });
    }
  };

  return (
    <div className="board-wrap">
      {STATUSES.map((status) => {
        const colItems = items.filter((i) => i.status === status);
        return (
          <div
            key={status}
            className="board-col"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => onDrop(e, status)}
          >
            <div className="board-col-header">
              <span style={{ display: "flex", alignItems: "center" }}>
                <span
                  className="status-dot"
                  style={{ background: STATUS_COLOR[status] }}
                />
                {status}
              </span>
              <span className="nav-count">{colItems.length}</span>
            </div>
            <div className="board-col-body">
              {colItems.map((item) => (
                <div
                  key={item.id}
                  draggable
                  onDragStart={(e) => onDragStart(e, item.id)}
                  onClick={() => void selectItem(item.id)}
                  className={`board-card ${item.id === selectedItemId ? "selected" : ""}`}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <span className="mono" style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                      {item.code}
                    </span>
                    <span className="badge-subtle">{item.module}</span>
                  </div>
                  <div style={{ fontSize: 12.5, lineHeight: 1.4 }}>{item.title}</div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontSize: 11,
                      color: "var(--text-muted)",
                    }}
                  >
                    <span>{item.category}</span>
                    <span>{item.priority}</span>
                  </div>
                </div>
              ))}
              {colItems.length === 0 && (
                <div
                  style={{
                    padding: 16,
                    textAlign: "center",
                    color: "var(--text-faint)",
                    fontSize: 12,
                  }}
                >
                  Drop items here
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
