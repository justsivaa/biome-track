import React, { useEffect } from "react";
import { AlertTriangle, X } from "lucide-react";
import { useTrackerStore } from "../store/useTrackerStore";

export const ConfirmModal: React.FC = () => {
  const { confirmDialog, closeConfirm } = useTrackerStore();

  useEffect(() => {
    if (!confirmDialog) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeConfirm();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmDialog, closeConfirm]);

  if (!confirmDialog) return null;

  const handleConfirm = async () => {
    const fn = confirmDialog.onConfirm;
    closeConfirm();
    await fn();
  };

  return (
    <div className="modal-backdrop" onClick={closeConfirm}>
      <div
        className="modal-card"
        style={{ width: 420 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <AlertTriangle size={15} style={{ color: "var(--pri-critical)" }} />
            {confirmDialog.title}
          </span>
          <button className="btn btn-ghost btn-icon" onClick={closeConfirm}>
            <X size={15} />
          </button>
        </div>
        <div className="modal-body" style={{ fontSize: 13, color: "var(--text-secondary)" }}>
          {confirmDialog.message}
        </div>
        <div className="modal-footer" style={{ justifyContent: "flex-end" }}>
          <button type="button" className="btn" onClick={closeConfirm}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-danger"
            autoFocus
            onClick={() => void handleConfirm()}
          >
            {confirmDialog.confirmLabel || "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
};
