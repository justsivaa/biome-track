import React, { useMemo, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Clock,
  Layers,
  ListChecks,
  PauseCircle,
  Search,
} from "lucide-react";
import { useTrackerStore } from "../store/useTrackerStore";
import { PRIORITY_COLORS, STATUS_COLORS } from "../types/models";

export const AnalyticsView: React.FC = () => {
  const { analytics, selectItem, setViewMode, setFilter } = useTrackerStore();
  const [auditQuery, setAuditQuery] = useState("");

  const filteredActivity = useMemo(() => {
    if (!analytics) return [];
    const q = auditQuery.trim().toLowerCase();
    if (!q) return analytics.recentActivity;
    return analytics.recentActivity.filter(
      (a) =>
        a.itemCode.toLowerCase().includes(q) ||
        a.action.toLowerCase().includes(q) ||
        a.fieldName.toLowerCase().includes(q) ||
        a.oldValue.toLowerCase().includes(q) ||
        a.newValue.toLowerCase().includes(q)
    );
  }, [analytics, auditQuery]);

  if (!analytics) {
    return (
      <div className="page-scroll" style={{ color: "var(--text-muted)" }}>
        Loading analytics...
      </div>
    );
  }

  const total = analytics.total;
  const pct = total > 0 ? analytics.completionRate : 0;
  const ringRadius = 20;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc - (pct / 100) * ringCirc;

  const maxPri = Math.max(1, ...analytics.byPriority.map((b) => b.count));
  const maxMod = Math.max(1, ...analytics.byModule.map((b) => b.count));

  const pctOf = (count: number) => (total > 0 ? `${Math.round((count / total) * 100)}%` : "0%");

  return (
    <div className="page-scroll analytics-page">
      {/* Header */}
      <div className="analytics-header">
        <div>
          <h2 className="analytics-title">Analytics &amp; Audit</h2>
          <div className="analytics-subtitle">
            Live workspace metrics, workload distribution, and change history
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="kpi-grid-4">
        <div className="kpi-card kpi-ring-card">
          <div>
            <div className="kpi-label">Completion</div>
            <div className="kpi-value mono">{pct.toFixed(0)}%</div>
            <div className="kpi-sub">
              {analytics.completed} of {total} done
            </div>
          </div>
          <svg width="52" height="52" viewBox="0 0 52 52" className="kpi-ring-svg">
            <circle
              cx="26"
              cy="26"
              r={ringRadius}
              fill="none"
              stroke="var(--border-hairline)"
              strokeWidth="4.5"
            />
            <circle
              cx="26"
              cy="26"
              r={ringRadius}
              fill="none"
              stroke="var(--status-completed)"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeDasharray={ringCirc}
              strokeDashoffset={ringOffset}
              transform="rotate(-90 26 26)"
            />
          </svg>
        </div>

        <div className="kpi-card">
          <div className="kpi-label-row">
            <span className="kpi-label">Total Tasks</span>
            <ListChecks size={14} style={{ color: "var(--text-faint)" }} />
          </div>
          <div className="kpi-value mono">{total}</div>
          <div className="kpi-sub">{total - analytics.completed} remaining</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label-row">
            <span className="kpi-label">Active</span>
            <Clock size={14} style={{ color: "var(--status-open)" }} />
          </div>
          <div className="kpi-value mono" style={{ color: "var(--status-open)" }}>
            {analytics.open + analytics.inProgress}
          </div>
          <div className="kpi-sub">
            {analytics.open} to do · {analytics.inProgress} in progress
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label-row">
            <span className="kpi-label">On Hold</span>
            <PauseCircle size={14} style={{ color: "var(--status-later)" }} />
          </div>
          <div className="kpi-value mono" style={{ color: "var(--status-later)" }}>
            {analytics.later}
          </div>
          <div className="kpi-sub">
            {analytics.unprioritized} unprioritized
          </div>
        </div>
      </div>

      {/* Status Distribution Stacked Bar */}
      <div className="panel-card">
        <div className="panel-head-row">
          <h3 className="panel-title">Status Distribution</h3>
          <span className="mono" style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
            {total} total
          </span>
        </div>

        {total === 0 ? (
          <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
            Create tasks to see status distribution.
          </div>
        ) : (
          <>
            <div className="stacked-bar">
              {analytics.byStatus.map((b) => (
                <div
                  key={b.label}
                  className="stacked-segment"
                  style={{
                    width: `${(b.count / total) * 100}%`,
                    background: STATUS_COLORS[b.label]?.color || "var(--text-muted)",
                  }}
                  title={`${b.label}: ${b.count}`}
                />
              ))}
            </div>
            <div className="stacked-legend">
              {analytics.byStatus.map((b) => (
                <button
                  key={b.label}
                  type="button"
                  className="legend-chip"
                  onClick={() => {
                    setViewMode("table");
                    void setFilter({ status: b.label });
                  }}
                >
                  <span
                    className="status-dot"
                    style={{ background: STATUS_COLORS[b.label]?.color || "var(--text-muted)" }}
                  />
                  <span>{b.label}</span>
                  <span className="mono legend-count">
                    {b.count} ({pctOf(b.count)})
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Priority & Module Breakdown */}
      <div className="panel-grid">
        <div className="panel-card">
          <div className="panel-head-row">
            <h3 className="panel-title">Priority Breakdown</h3>
            <CheckCircle2 size={13.5} style={{ color: "var(--text-faint)" }} />
          </div>
          {analytics.byPriority.length === 0 ? (
            <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>No tasks yet.</div>
          ) : (
            <div className="metric-list">
              {analytics.byPriority.map((b) => (
                <div className="metric-row" key={b.label}>
                  <span className="metric-label">
                    <span
                      className="status-dot"
                      style={{ background: PRIORITY_COLORS[b.label] || "var(--text-muted)" }}
                    />
                    {b.label}
                  </span>
                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{
                        width: `${(b.count / maxPri) * 100}%`,
                        background: PRIORITY_COLORS[b.label] || "var(--accent)",
                      }}
                    />
                  </div>
                  <span className="mono metric-val">
                    {b.count} <span className="metric-pct">{pctOf(b.count)}</span>
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="panel-card">
          <div className="panel-head-row">
            <h3 className="panel-title">Module Workload</h3>
            <Layers size={13.5} style={{ color: "var(--text-faint)" }} />
          </div>
          {analytics.byModule.length === 0 ? (
            <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>No modules yet.</div>
          ) : (
            <div className="metric-list">
              {analytics.byModule.map((b) => (
                <button
                  type="button"
                  className="metric-row metric-row-btn"
                  key={b.label}
                  onClick={() => {
                    setViewMode("table");
                    void setFilter({ module: b.label });
                  }}
                >
                  <span
                    className="metric-label"
                    style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                  >
                    {b.label}
                  </span>
                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{ width: `${(b.count / maxMod) * 100}%` }}
                    />
                  </div>
                  <span className="mono metric-val">
                    {b.count} <span className="metric-pct">{pctOf(b.count)}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Category Mix */}
      {analytics.byCategory.length > 0 && (
        <div className="panel-card">
          <div className="panel-head-row">
            <h3 className="panel-title">By Category</h3>
          </div>
          <div className="stacked-legend">
            {analytics.byCategory.map((b) => (
              <button
                key={b.label}
                type="button"
                className="legend-chip"
                onClick={() => {
                  setViewMode("table");
                  void setFilter({ category: b.label });
                }}
              >
                <span>{b.label}</span>
                <span className="mono legend-count">{b.count}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Audit Trail */}
      <div className="panel-card">
        <div className="panel-head-row" style={{ marginBottom: 12 }}>
          <h3 className="panel-title" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Activity size={13.5} /> Audit Trail
          </h3>
          <div className="search-box" style={{ width: 220, height: 28 }}>
            <Search size={12.5} style={{ color: "var(--text-muted)", flexShrink: 0 }} />
            <input
              type="text"
              placeholder="Filter activity..."
              value={auditQuery}
              onChange={(e) => setAuditQuery(e.target.value)}
            />
          </div>
        </div>

        {filteredActivity.length === 0 ? (
          <div style={{ color: "var(--text-muted)", fontSize: 12.5, padding: "8px 0" }}>
            {analytics.recentActivity.length === 0
              ? "Task creations and updates appear here automatically."
              : "No matching activity entries."}
          </div>
        ) : (
          <div className="audit-list">
            {filteredActivity.map((a) => (
              <button
                type="button"
                key={a.id}
                className="audit-row"
                onClick={() => void selectItem(a.itemId)}
              >
                <div className="audit-left">
                  <span className="mono audit-code">{a.itemCode}</span>
                  <span className="audit-badge">{a.action}</span>
                  <span className="audit-desc">
                    <strong>{a.fieldName}</strong>
                    {a.oldValue ? (
                      <>
                        : <span className="audit-old">{a.oldValue}</span> →{" "}
                        <span className="audit-new">{a.newValue}</span>
                      </>
                    ) : (
                      <>: {a.newValue}</>
                    )}
                  </span>
                </div>
                <span className="mono audit-time">
                  {a.createdAt.slice(0, 16).replace("T", " ")}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
