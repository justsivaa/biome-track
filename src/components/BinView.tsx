import React from "react";
import { RotateCcw, Trash2 } from "lucide-react";
import { useTrackerStore } from "../store/useTrackerStore";

const RETENTION_DAYS = 30;

function daysRemaining(deletedAt?: string | null): number {
  if (!deletedAt) return RETENTION_DAYS;
  const deletedMs = new Date(deletedAt).getTime();
  if (Number.isNaN(deletedMs)) return RETENTION_DAYS;
  const elapsedDays = Math.floor((Date.now() - deletedMs) / (1000 * 60 * 60 * 24));
  return Math.max(0, RETENTION_DAYS - elapsedDays);
}

export const BinView: React.FC = () => {
  const { binItems, restoreItem, purgeItem, emptyBin, askConfirm } = useTrackerStore();

  const handleEmptyBin = () => {
    if (binItems.length === 0) return;
    askConfirm({
      title: "Empty Bin",
      message: `Permanently delete all ${binItems.length} ${
        binItems.length === 1 ? "task" : "tasks"
      } in the Bin? This cannot be undone.`,
      confirmLabel: "Empty Bin",
      onConfirm: () => emptyBin(),
    });
  };

  return (
    <div style={{ flex: 1, overflowY: "auto", padding: "20px 24px" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 16,
          paddingBottom: 12,
          borderBottom: "1px solid var(--border-hairline)",
        }}
      >
        <div>
          <div style={{ fontSize: 15, fontWeight: 600 }}>Bin</div>
          <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
            Deleted tasks are permanently removed after 30 days.
          </div>
        </div>
        {binItems.length > 0 && (
          <button className="btn btn-danger" onClick={handleEmptyBin}>
            <Trash2 size={13} />
            <span>Empty Bin</span>
          </button>
        )}
      </div>

      {binItems.length === 0 ? (
        <div className="empty-state" style={{ paddingTop: 64 }}>
          <Trash2 size={28} style={{ color: "var(--text-faint)", marginBottom: 8 }} />
          <div style={{ fontSize: 14, fontWeight: 500 }}>Bin is empty</div>
          <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 4 }}>
            Tasks you delete stay here for 30 days before permanent removal.
          </div>
        </div>
      ) : (
        <div
          style={{
            border: "1px solid var(--border-hairline)",
            borderRadius: "var(--radius-lg)",
            overflow: "hidden",
            background: "var(--bg-surface)",
          }}
        >
          {binItems.map((it, idx) => {
            const left = daysRemaining(it.deletedAt);
            return (
              <div
                key={it.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 14,
                  padding: "11px 14px",
                  borderTop: idx === 0 ? "none" : "1px solid var(--border-hairline)",
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span className="mono" style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                      {it.code}
                    </span>
                    <span className="module-tag">{it.module || "General"}</span>
                    <span
                      className="mono"
                      style={{
                        fontSize: 11,
                        color: left <= 5 ? "var(--pri-critical)" : "var(--text-muted)",
                      }}
                    >
                      {left} {left === 1 ? "day" : "days"} left
                    </span>
                  </div>
                  <div
                    style={{
                      marginTop: 4,
                      fontSize: 13,
                      color: "var(--text-primary)",
                      whiteSpace: "pre-wrap",
                      overflow: "hidden",
                      display: "-webkit-box",
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: "vertical",
                    }}
                  >
                    {it.feedback || it.title}
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                  <button
                    className="btn"
                    style={{ height: 28, fontSize: 12 }}
                    onClick={() => void restoreItem(it.id)}
                  >
                    <RotateCcw size={12} /> Restore
                  </button>
                  <button
                    className="btn btn-ghost btn-icon"
                    style={{ width: 28, height: 28 }}
                    title="Delete forever"
                    onClick={() =>
                      askConfirm({
                        title: "Delete Forever",
                        message: `Permanently delete ${it.code}? This cannot be undone.`,
                        confirmLabel: "Delete Forever",
                        onConfirm: () => purgeItem(it.id),
                      })
                    }
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
