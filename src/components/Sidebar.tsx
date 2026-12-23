import React, { useState } from "react";
import {
  BarChart3,
  Check,
  Download,
  FolderPlus,
  GripVertical,
  Layers,
  ListTodo,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  Settings,
  Trash2,
  X,
} from "lucide-react";
import { api, isTauriRuntime } from "../services/api";
import { useTrackerStore } from "../store/useTrackerStore";
import { BrandLogo } from "./BrandLogo";
import { Dropdown } from "./Dropdown";

export const Sidebar: React.FC = () => {
  const {
    projects,
    activeProjectId,
    setActiveProject,
    createProject,
    renameProject,
    deleteProject,
    viewMode,
    setViewMode,
    sidebarCollapsed,
    toggleSidebar,
    analytics,
    binItems,
    modules,
    addModule,
    renameModule,
    removeModule,
    reorderModules,
    filters,
    setFilter,
    resetFilters,
    setShowSettingsModal,
    askConfirm,
    notify,
  } = useTrackerStore();

  const [creatingProj, setCreatingProj] = useState(false);
  const [projName, setProjName] = useState("");
  const [projKey, setProjKey] = useState("");

  const [editingProj, setEditingProj] = useState(false);
  const [editProjName, setEditProjName] = useState("");
  const [editProjKey, setEditProjKey] = useState("");

  const [creatingMod, setCreatingMod] = useState(false);
  const [modName, setModName] = useState("");
  const [renamingMod, setRenamingMod] = useState<string | null>(null);
  const [modRenameText, setModRenameText] = useState("");

  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  const activeProject = projects.find((p) => p.id === activeProjectId);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projName.trim()) return;
    await createProject(projName, projKey || "TSK", "", "");
    setProjName("");
    setProjKey("");
    setCreatingProj(false);
  };

  const handleStartEditProj = () => {
    if (!activeProject) return;
    setCreatingProj(false);
    setEditProjName(activeProject.name);
    setEditProjKey(activeProject.key);
    setEditingProj((v) => !v);
  };

  const handleSaveEditProj = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject || !editProjName.trim()) return;
    const cleanKey =
      editProjKey
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "")
        .slice(0, 6) || activeProject.key;
    await renameProject(activeProject.id, editProjName.trim(), cleanKey);
    setEditingProj(false);
  };

  const handleDeleteProject = () => {
    if (!activeProject || projects.length <= 1) return;
    askConfirm({
      title: "Delete Workspace",
      message: `Permanently delete "${activeProject.name}" and all of its tasks? This cannot be undone.`,
      confirmLabel: "Delete Workspace",
      onConfirm: () => deleteProject(activeProject.id),
    });
  };

  const handleCreateModule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modName.trim()) return;
    addModule(modName);
    setModName("");
    setCreatingMod(false);
  };

  const handleRenameModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingMod || !modRenameText.trim()) return;
    await renameModule(renamingMod, modRenameText.trim());
    setRenamingMod(null);
    setModRenameText("");
  };

  const handleQuickExport = async () => {
    try {
      const path = isTauriRuntime()
        ? await api.exportXlsxDialog(activeProjectId)
        : await api.exportCsvDialog(activeProjectId);
      if (path) notify("Exported successfully");
    } catch (err) {
      notify(String(err));
    }
  };

  const moduleCount = (name: string) =>
    analytics?.byModule.find((b) => b.label === name)?.count ?? 0;

  const total = analytics?.total ?? 0;
  const completed = analytics?.completed ?? 0;
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

  if (sidebarCollapsed) {
    return (
      <aside className="sidebar collapsed">
        <div className="sidebar-header" style={{ justifyContent: "center" }} data-tauri-drag-region>
          <button
            className="btn btn-ghost btn-icon"
            onClick={toggleSidebar}
            title="Expand sidebar"
          >
            <PanelLeftOpen size={15} />
          </button>
        </div>
        <div className="sidebar-scroll" style={{ alignItems: "center" }}>
          <button
            className={`btn btn-ghost btn-icon ${viewMode === "table" ? "active" : ""}`}
            onClick={() => setViewMode("table")}
            title="All Tasks"
          >
            <ListTodo size={15} />
          </button>
          <button
            className={`btn btn-ghost btn-icon ${viewMode === "analytics" ? "active" : ""}`}
            onClick={() => setViewMode("analytics")}
            title="Analytics & Audit"
          >
            <BarChart3 size={15} />
          </button>
        </div>
        <div className="sidebar-footer" style={{ alignItems: "center" }}>
          <button
            className={`btn btn-ghost btn-icon ${viewMode === "bin" ? "active" : ""}`}
            onClick={() => setViewMode("bin")}
            title="Bin"
          >
            <Trash2 size={15} />
          </button>
          <button className="btn btn-ghost btn-icon" onClick={handleQuickExport} title="Export">
            <Download size={15} />
          </button>
          <button
            className="btn btn-ghost btn-icon"
            onClick={() => setShowSettingsModal(true)}
            title="Settings"
          >
            <Settings size={15} />
          </button>
        </div>
      </aside>
    );
  }

  return (
    <aside className="sidebar">
      <div className="sidebar-header" data-tauri-drag-region>
        <div className="brand-mark" data-tauri-drag-region>
          <BrandLogo size={24} />
          <span>Biome Track</span>
        </div>
        <button
          className="btn btn-ghost btn-icon"
          onClick={toggleSidebar}
          title="Collapse sidebar"
        >
          <PanelLeftClose size={15} />
        </button>
      </div>

      <div className="sidebar-scroll">
        {/* Workspace Switcher */}
        <div>
          <div className="sidebar-section-label">
            <span>Workspace</span>
            <div style={{ display: "flex", alignItems: "center", gap: 2 }}>
              <button
                className="btn btn-ghost btn-icon"
                style={{ width: 22, height: 22 }}
                onClick={handleStartEditProj}
                title="Edit workspace & prefix"
              >
                <Pencil size={12} />
              </button>
              {projects.length > 1 && (
                <button
                  className="btn btn-ghost btn-icon"
                  style={{ width: 22, height: 22 }}
                  onClick={handleDeleteProject}
                  title="Delete workspace"
                >
                  <Trash2 size={12} />
                </button>
              )}
              <button
                className="btn btn-ghost btn-icon"
                style={{ width: 22, height: 22 }}
                onClick={() => {
                  setEditingProj(false);
                  setCreatingProj((v) => !v);
                }}
                title="New workspace"
              >
                <FolderPlus size={13} />
              </button>
            </div>
          </div>

          <Dropdown
            fullWidth
            size="md"
            value={activeProjectId}
            options={projects.map((p) => ({
              value: p.id,
              label: p.name,
              sublabel: p.key,
            }))}
            onChange={(id) => {
              setEditingProj(false);
              setRenamingMod(null);
              void setActiveProject(id);
            }}
          />

          {editingProj && (
            <form
              onSubmit={handleSaveEditProj}
              style={{
                marginTop: 8,
                padding: 10,
                borderRadius: 7,
                border: "1px solid var(--border-hairline)",
                background: "var(--bg-canvas)",
                display: "flex",
                flexDirection: "column",
                gap: 7,
              }}
            >
              <input
                className="input-field input-compact"
                autoFocus
                placeholder="Workspace name"
                value={editProjName}
                onChange={(e) => setEditProjName(e.target.value)}
                required
              />
              <input
                className="input-field input-compact mono"
                placeholder="Prefix (e.g. TSK, OPS)"
                value={editProjKey}
                onChange={(e) => setEditProjKey(e.target.value.toUpperCase())}
                maxLength={6}
                required
              />
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ height: 26 }}
                  onClick={() => setEditingProj(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" style={{ height: 26 }}>
                  Save
                </button>
              </div>
            </form>
          )}

          {creatingProj && (
            <form
              onSubmit={handleCreateProject}
              style={{
                marginTop: 8,
                padding: 10,
                borderRadius: 7,
                border: "1px solid var(--border-hairline)",
                background: "var(--bg-canvas)",
                display: "flex",
                flexDirection: "column",
                gap: 7,
              }}
            >
              <input
                className="input-field input-compact"
                autoFocus
                placeholder="Workspace name"
                value={projName}
                onChange={(e) => setProjName(e.target.value)}
                required
              />
              <input
                className="input-field input-compact mono"
                placeholder="Prefix (e.g. TSK, OPS)"
                value={projKey}
                onChange={(e) => setProjKey(e.target.value.toUpperCase())}
                maxLength={6}
              />
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ height: 26 }}
                  onClick={() => setCreatingProj(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" style={{ height: 26 }}>
                  Create
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Navigation */}
        <div>
          <div className="sidebar-section-label">Views</div>
          <button
            className={`nav-item ${viewMode === "table" && filters.status === "All" && filters.module === "All" ? "active" : ""}`}
            onClick={() => {
              setViewMode("table");
              void resetFilters();
            }}
          >
            <span className="nav-item-left">
              <ListTodo size={14} /> All Tasks
            </span>
            <span className="nav-count">{total}</span>
          </button>
          <button
            className={`nav-item ${viewMode === "analytics" ? "active" : ""}`}
            onClick={() => setViewMode("analytics")}
          >
            <span className="nav-item-left">
              <BarChart3 size={14} /> Analytics &amp; Audit
            </span>
          </button>
        </div>

        {/* Modules (Draggable + Editable) */}
        <div>
          <div className="sidebar-section-label">
            <span>Modules</span>
            <button
              className="btn btn-ghost btn-icon"
              style={{ width: 22, height: 22 }}
              onClick={() => setCreatingMod((v) => !v)}
              title="Add module"
            >
              <Plus size={13} />
            </button>
          </div>

          {creatingMod && (
            <form
              onSubmit={handleCreateModule}
              style={{
                marginBottom: 6,
                display: "flex",
                gap: 5,
              }}
            >
              <input
                className="input-field input-compact"
                autoFocus
                placeholder="Module name..."
                value={modName}
                onChange={(e) => setModName(e.target.value)}
              />
              <button type="submit" className="btn btn-primary" style={{ height: 30, padding: "0 9px" }}>
                Add
              </button>
            </form>
          )}

          {modules.map((m, idx) =>
            renamingMod === m ? (
              <form
                key={m}
                onSubmit={handleRenameModule}
                style={{ display: "flex", alignItems: "center", gap: 4, marginBottom: 4 }}
              >
                <input
                  className="input-field input-compact"
                  style={{ height: 28, fontSize: 12 }}
                  autoFocus
                  value={modRenameText}
                  onChange={(e) => setModRenameText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setRenamingMod(null);
                  }}
                />
                <button
                  type="submit"
                  className="btn btn-primary btn-icon"
                  style={{ width: 26, height: 26 }}
                  title="Save"
                >
                  <Check size={12} />
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  style={{ width: 24, height: 26 }}
                  onClick={() => setRenamingMod(null)}
                  title="Cancel"
                >
                  <X size={12} />
                </button>
              </form>
            ) : (
              <div
                key={m}
                className={`nav-row module-drag-row ${
                  dragOverIdx === idx && dragIdx !== idx ? "is-drag-over" : ""
                } ${dragIdx === idx ? "is-dragging" : ""}`}
                draggable
                onDragStart={(e) => {
                  setDragIdx(idx);
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", String(idx));
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  if (dragOverIdx !== idx) setDragOverIdx(idx);
                }}
                onDragLeave={() => {
                  if (dragOverIdx === idx) setDragOverIdx(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragIdx !== null && dragIdx !== idx) {
                    reorderModules(dragIdx, idx);
                  }
                  setDragIdx(null);
                  setDragOverIdx(null);
                }}
                onDragEnd={() => {
                  setDragIdx(null);
                  setDragOverIdx(null);
                }}
              >
                <button
                  className={`nav-item ${viewMode === "table" && filters.module === m ? "active" : ""}`}
                  onClick={() => {
                    setViewMode("table");
                    void setFilter({
                      module: filters.module === m ? "All" : m,
                    });
                  }}
                  onDoubleClick={() => {
                    setRenamingMod(m);
                    setModRenameText(m);
                  }}
                >
                  <span className="nav-item-left">
                    <GripVertical size={11} className="module-drag-handle" />
                    <Layers size={13} />
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {m}
                    </span>
                  </span>
                  <span className="nav-count">{moduleCount(m)}</span>
                </button>
                <div className="nav-row-actions">
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    style={{ width: 22, height: 22 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setRenamingMod(m);
                      setModRenameText(m);
                    }}
                    title="Rename module"
                  >
                    <Pencil size={11} />
                  </button>
                  {modules.length > 1 && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      style={{ width: 22, height: 22 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        askConfirm({
                          title: "Remove Module",
                          message: `Remove module "${m}" from the sidebar list?`,
                          confirmLabel: "Remove",
                          onConfirm: () => removeModule(m),
                        });
                      }}
                      title="Remove module"
                    >
                      <Trash2 size={11} />
                    </button>
                  )}
                </div>
              </div>
            )
          )}
        </div>
      </div>

      {/* Bin pinned above Progress bar */}
      <div className="sidebar-bin-slot">
        <button
          className={`nav-item ${viewMode === "bin" ? "active" : ""}`}
          onClick={() => setViewMode("bin")}
        >
          <span className="nav-item-left">
            <Trash2 size={14} /> Bin
          </span>
          {binItems.length > 0 && <span className="nav-count">{binItems.length}</span>}
        </button>
      </div>

      {total > 0 && (
        <div className="sidebar-progress">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: 11,
              color: "var(--text-muted)",
              marginBottom: 6,
            }}
          >
            <span>Progress</span>
            <span className="mono">
              {completed}/{total} ({pct}%)
            </span>
          </div>
          <div className="bar-track">
            <div className="bar-fill" style={{ width: `${pct}%` }} />
          </div>
        </div>
      )}

      <div className="sidebar-footer">
        <button className="nav-item" onClick={handleQuickExport}>
          <span className="nav-item-left">
            <Download size={14} /> Export Tasks
          </span>
        </button>
        <button className="nav-item" onClick={() => setShowSettingsModal(true)}>
          <span className="nav-item-left">
            <Settings size={14} /> Settings
          </span>
        </button>
      </div>
    </aside>
  );
};
