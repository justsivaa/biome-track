import { invoke } from "@tauri-apps/api/core";
import { open, save } from "@tauri-apps/plugin-dialog";
import { openPath } from "@tauri-apps/plugin-opener";
import { SEED_ITEMS, SEED_PROJECTS, SEED_SAVED_VIEWS } from "../data/seedData";
import type {
  ActivityEntry,
  AnalyticsSummary,
  Attachment,
  Comment,
  CountBucket,
  ItemDetails,
  ItemFilter,
  Project,
  SavedView,
  Subtask,
  TrackerItem,
} from "../types/models";

export const isTauriRuntime = (): boolean =>
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

const LS_KEY = "biome_track_web_v1";

interface LocalDb {
  projects: Project[];
  items: TrackerItem[];
  subtasks: Subtask[];
  comments: Comment[];
  attachments: Attachment[];
  activity: ActivityEntry[];
  savedViews: SavedView[];
}

const BIN_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

function purgeExpiredBinLocal(db: LocalDb): boolean {
  const cutoff = Date.now() - BIN_RETENTION_MS;
  const expiredIds = new Set(
    db.items
      .filter((it) => it.deletedAt && new Date(it.deletedAt).getTime() <= cutoff)
      .map((it) => it.id)
  );
  if (expiredIds.size === 0) return false;
  db.items = db.items.filter((it) => !expiredIds.has(it.id));
  db.subtasks = db.subtasks.filter((s) => !expiredIds.has(s.itemId));
  db.comments = db.comments.filter((c) => !expiredIds.has(c.itemId));
  db.attachments = db.attachments.filter((a) => !expiredIds.has(a.itemId));
  db.activity = db.activity.filter((a) => !expiredIds.has(a.itemId));
  return true;
}

function loadLocalDb(): LocalDb {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const db = JSON.parse(raw) as LocalDb;
      if (purgeExpiredBinLocal(db)) saveLocalDb(db);
      return db;
    }
  } catch {
    // ignore
  }
  const initial: LocalDb = {
    projects: [...SEED_PROJECTS],
    items: [...SEED_ITEMS],
    subtasks: [],
    comments: [],
    attachments: [],
    activity: [],
    savedViews: [...SEED_SAVED_VIEWS],
  };
  saveLocalDb(initial);
  return initial;
}

function saveLocalDb(db: LocalDb): void {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(db));
  } catch {
    // ignore
  }
}

function uid(): string {
  return crypto.randomUUID ? crypto.randomUUID() : `id-${Date.now()}-${Math.random()}`;
}

export const api = {
  async listProjects(): Promise<Project[]> {
    if (isTauriRuntime()) return invoke("list_projects");
    return loadLocalDb().projects;
  },

  async createProject(
    name: string,
    key: string,
    clientName: string,
    description: string
  ): Promise<Project> {
    if (isTauriRuntime()) {
      return invoke("create_project", { name, key, clientName, description });
    }
    const db = loadLocalDb();
    const proj: Project = {
      id: uid(),
      name: name.trim(),
      key: key.trim().toUpperCase() || "TSK",
      clientName: clientName.trim(),
      description: description.trim(),
      createdAt: new Date().toISOString(),
    };
    db.projects.push(proj);
    saveLocalDb(db);
    return proj;
  },


  async renameProject(projectId: string, name: string, key?: string): Promise<void> {
    const cleanName = name.trim();
    const cleanKey = key ? key.trim().toUpperCase() : undefined;
    if (isTauriRuntime()) {
      return invoke("rename_project", { projectId, name: cleanName, key: cleanKey });
    }
    const db = loadLocalDb();
    const proj = db.projects.find((p) => p.id === projectId);
    if (proj) {
      proj.name = cleanName;
      if (cleanKey && cleanKey !== proj.key) {
        proj.key = cleanKey;
        const codeMap = new Map<string, string>();
        for (const it of db.items) {
          if (it.projectId === projectId) {
            it.code = `${cleanKey}-${String(it.seqNo).padStart(3, "0")}`;
            codeMap.set(it.id, it.code);
          }
        }
        for (const act of db.activity) {
          const updated = codeMap.get(act.itemId);
          if (updated) act.itemCode = updated;
        }
      }
      saveLocalDb(db);
    }
  },

  async deleteProject(projectId: string): Promise<void> {
    if (isTauriRuntime()) return invoke("delete_project", { projectId });
    const db = loadLocalDb();
    if (db.projects.length <= 1) throw new Error("Cannot delete the only workspace");
    const removedItemIds = new Set(
      db.items.filter((i) => i.projectId === projectId).map((i) => i.id)
    );
    db.projects = db.projects.filter((p) => p.id !== projectId);
    db.items = db.items.filter((i) => i.projectId !== projectId);
    db.subtasks = db.subtasks.filter((s) => !removedItemIds.has(s.itemId));
    db.comments = db.comments.filter((c) => !removedItemIds.has(c.itemId));
    db.attachments = db.attachments.filter((a) => !removedItemIds.has(a.itemId));
    db.activity = db.activity.filter((a) => !removedItemIds.has(a.itemId));
    db.savedViews = db.savedViews.filter((v) => v.projectId !== projectId);
    saveLocalDb(db);
  },

  async listItems(filter: ItemFilter): Promise<TrackerItem[]> {
    if (isTauriRuntime()) return invoke("list_items", { filter });
    const db = loadLocalDb();
    const q = (filter.search || "").trim().toLowerCase();
    return db.items
      .filter((it) => it.projectId === filter.projectId && !it.deletedAt)
      .filter((it) => (filter.includeArchived ? true : !it.isArchived))
      .filter((it) => (!filter.status || filter.status === "All" ? true : it.status === filter.status))
      .filter((it) => (!filter.category || filter.category === "All" ? true : it.category === filter.category))
      .filter((it) => (!filter.priority || filter.priority === "All" ? true : it.priority === filter.priority))
      .filter((it) => (!filter.module || filter.module === "All" ? true : it.module === filter.module))
      .filter((it) => {
        if (!q) return true;
        return (
          it.code.toLowerCase().includes(q) ||
          it.title.toLowerCase().includes(q) ||
          it.feedback.toLowerCase().includes(q) ||
          it.remarks.toLowerCase().includes(q) ||
          it.module.toLowerCase().includes(q) ||
          it.assignee.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.seqNo - b.seqNo);
  },

  async createItem(payload: {
    projectId: string;
    title?: string;
    feedback: string;
    category: string;
    priority: string;
    status: string;
    module: string;
    assignee?: string;
    dueDate?: string | null;
    estimateHours?: number | null;
    remarks?: string;
    codePrefix?: string;
  }): Promise<TrackerItem> {
    if (isTauriRuntime()) return invoke("create_item", { payload });
    const db = loadLocalDb();
    const proj = db.projects.find((p) => p.id === payload.projectId);
    const maxSeq = db.items
      .filter((i) => i.projectId === payload.projectId)
      .reduce((m, i) => Math.max(m, i.seqNo), 0);
    const seqNo = maxSeq + 1;
    const now = new Date().toISOString();
    const cleanTitle =
      payload.title?.trim() ||
      payload.feedback.trim().split("\n")[0]?.slice(0, 84) ||
      "Untitled Task";
    const item: TrackerItem = {
      id: uid(),
      projectId: payload.projectId,
      seqNo,
      code: (() => {
        const pref = (payload.codePrefix?.trim().toUpperCase() || proj?.key || "TSK");
        const maxNum = db.items
          .filter((i) => i.projectId === payload.projectId && i.code.startsWith(`${pref}-`))
          .reduce((m, i) => {
            const n = parseInt(i.code.split("-").pop() || "0", 10);
            return Number.isNaN(n) ? m : Math.max(m, n);
          }, 0);
        return `${pref}-${String(maxNum + 1).padStart(3, "0")}`;
      })(),
      title: cleanTitle,
      feedback: payload.feedback.trim(),
      category: payload.category,
      priority: payload.priority,
      status: payload.status,
      module: payload.module.trim() || "General",
      releaseId: null,
      assignee: payload.assignee || "",
      reporter: "",
      dueDate: payload.dueDate ?? null,
      estimateHours: payload.estimateHours ?? null,
      remarks: payload.remarks || "",
      tags: [],
      isArchived: false,
      subtaskCount: 0,
      subtaskDone: 0,
      commentCount: 0,
      attachmentCount: 0,
      createdAt: now,
      updatedAt: now,
      completedAt: payload.status === "Done" ? now : null,
    };
    db.items.push(item);
    db.activity.unshift({
      id: uid(),
      itemId: item.id,
      itemCode: item.code,
      action: "Created",
      fieldName: "task",
      oldValue: "",
      newValue: item.title,
      createdAt: now,
    });
    saveLocalDb(db);
    return item;
  },

  async updateItem(
    itemId: string,
    payload: Partial<Omit<TrackerItem, "id" | "projectId" | "seqNo" | "code">>
  ): Promise<TrackerItem> {
    if (isTauriRuntime()) return invoke("update_item", { itemId, payload });
    const db = loadLocalDb();
    const idx = db.items.findIndex((i) => i.id === itemId);
    if (idx === -1) throw new Error("Task not found");
    const prev = db.items[idx];
    const now = new Date().toISOString();
    const updated: TrackerItem = {
      ...prev,
      ...payload,
      updatedAt: now,
      completedAt:
        payload.status === "Done"
          ? prev.completedAt || now
          : payload.status && payload.status !== "Done"
            ? null
            : prev.completedAt,
    };
    if (payload.status && payload.status !== prev.status) {
      db.activity.unshift({
        id: uid(),
        itemId,
        itemCode: prev.code,
        action: "Updated",
        fieldName: "Status",
        oldValue: prev.status,
        newValue: payload.status,
        createdAt: now,
      });
    }
    if (payload.priority && payload.priority !== prev.priority) {
      db.activity.unshift({
        id: uid(),
        itemId,
        itemCode: prev.code,
        action: "Updated",
        fieldName: "Priority",
        oldValue: prev.priority,
        newValue: payload.priority,
        createdAt: now,
      });
    }
    db.items[idx] = updated;
    saveLocalDb(db);
    return updated;
  },

  async deleteItem(itemId: string): Promise<void> {
    if (isTauriRuntime()) return invoke("delete_item", { itemId });
    const db = loadLocalDb();
    const it = db.items.find((i) => i.id === itemId);
    if (it) {
      const now = new Date().toISOString();
      it.deletedAt = now;
      it.updatedAt = now;
      saveLocalDb(db);
    }
  },

  async listBinItems(projectId: string): Promise<TrackerItem[]> {
    if (isTauriRuntime()) return invoke("list_bin_items", { projectId });
    const db = loadLocalDb();
    return db.items
      .filter((i) => i.projectId === projectId && Boolean(i.deletedAt))
      .sort((a, b) => (b.deletedAt || "").localeCompare(a.deletedAt || ""));
  },

  async restoreItem(itemId: string): Promise<void> {
    if (isTauriRuntime()) return invoke("restore_item", { itemId });
    const db = loadLocalDb();
    const it = db.items.find((i) => i.id === itemId);
    if (it) {
      it.deletedAt = null;
      it.updatedAt = new Date().toISOString();
      saveLocalDb(db);
    }
  },

  async purgeItem(itemId: string): Promise<void> {
    if (isTauriRuntime()) return invoke("purge_item", { itemId });
    const db = loadLocalDb();
    db.items = db.items.filter((i) => i.id !== itemId);
    db.subtasks = db.subtasks.filter((s) => s.itemId !== itemId);
    db.comments = db.comments.filter((c) => c.itemId !== itemId);
    db.attachments = db.attachments.filter((a) => a.itemId !== itemId);
    db.activity = db.activity.filter((a) => a.itemId !== itemId);
    saveLocalDb(db);
  },

  async emptyBin(projectId: string): Promise<void> {
    if (isTauriRuntime()) return invoke("empty_bin", { projectId });
    const db = loadLocalDb();
    const ids = new Set(
      db.items.filter((i) => i.projectId === projectId && Boolean(i.deletedAt)).map((i) => i.id)
    );
    db.items = db.items.filter((i) => !ids.has(i.id));
    db.subtasks = db.subtasks.filter((s) => !ids.has(s.itemId));
    db.comments = db.comments.filter((c) => !ids.has(c.itemId));
    db.attachments = db.attachments.filter((a) => !ids.has(a.itemId));
    db.activity = db.activity.filter((a) => !ids.has(a.itemId));
    saveLocalDb(db);
  },

  async renameModule(
    projectId: string,
    oldName: string,
    newName: string,
    codePrefix?: string
  ): Promise<void> {
    if (isTauriRuntime()) {
      return invoke("rename_module", {
        projectId,
        oldName,
        newName,
        codePrefix: codePrefix !== undefined ? codePrefix : null,
      });
    }
    const db = loadLocalDb();
    const proj = db.projects.find((p) => p.id === projectId);
    const now = new Date().toISOString();
    const matched = db.items
      .filter((i) => i.projectId === projectId && i.module === oldName)
      .sort((a, b) => a.seqNo - b.seqNo);
    const targetPrefix =
      codePrefix !== undefined
        ? codePrefix.trim().toUpperCase() || proj?.key || "TSK"
        : null;
    const codeMap = new Map<string, string>();
    matched.forEach((it, idx) => {
      it.module = newName.trim();
      it.updatedAt = now;
      if (targetPrefix) {
        it.code = `${targetPrefix}-${String(idx + 1).padStart(3, "0")}`;
        codeMap.set(it.id, it.code);
      }
    });
    if (codeMap.size > 0) {
      for (const act of db.activity) {
        const updated = codeMap.get(act.itemId);
        if (updated) act.itemCode = updated;
      }
    }
    saveLocalDb(db);
  },

  async bulkUpdateItems(payload: {
    itemIds: string[];
    status?: string;
    priority?: string;
    category?: string;
    module?: string;
    isArchived?: boolean;
  }): Promise<number> {
    if (isTauriRuntime()) return invoke("bulk_update_items", { payload });
    let count = 0;
    for (const id of payload.itemIds) {
      await api.updateItem(id, {
        ...(payload.status ? { status: payload.status } : {}),
        ...(payload.priority ? { priority: payload.priority } : {}),
        ...(payload.category ? { category: payload.category } : {}),
        ...(payload.module ? { module: payload.module } : {}),
        ...(payload.isArchived !== undefined ? { isArchived: payload.isArchived } : {}),
      });
      count++;
    }
    return count;
  },

  async getItemDetails(itemId: string): Promise<ItemDetails> {
    if (isTauriRuntime()) return invoke("get_item_details", { itemId });
    const db = loadLocalDb();
    const item = db.items.find((i) => i.id === itemId);
    if (!item) throw new Error("Task not found");
    return {
      item,
      subtasks: db.subtasks.filter((s) => s.itemId === itemId),
      comments: db.comments.filter((c) => c.itemId === itemId),
      attachments: db.attachments.filter((a) => a.itemId === itemId),
      activity: db.activity.filter((a) => a.itemId === itemId).slice(0, 50),
    };
  },

  async addSubtask(itemId: string, title: string): Promise<Subtask> {
    if (isTauriRuntime()) return invoke("add_subtask", { itemId, title });
    const db = loadLocalDb();
    const sub: Subtask = {
      id: uid(),
      itemId,
      title,
      completed: false,
      sortOrder: db.subtasks.filter((s) => s.itemId === itemId).length + 1,
      createdAt: new Date().toISOString(),
    };
    db.subtasks.push(sub);
    const it = db.items.find((i) => i.id === itemId);
    if (it) it.subtaskCount += 1;
    saveLocalDb(db);
    return sub;
  },

  async toggleSubtask(subtaskId: string, completed: boolean): Promise<void> {
    if (isTauriRuntime()) return invoke("toggle_subtask", { subtaskId, completed });
    const db = loadLocalDb();
    const sub = db.subtasks.find((s) => s.id === subtaskId);
    if (sub) {
      sub.completed = completed;
      const it = db.items.find((i) => i.id === sub.itemId);
      if (it) {
        it.subtaskDone = db.subtasks.filter((s) => s.itemId === sub.itemId && s.completed).length;
      }
      saveLocalDb(db);
    }
  },

  async deleteSubtask(subtaskId: string): Promise<void> {
    if (isTauriRuntime()) return invoke("delete_subtask", { subtaskId });
    const db = loadLocalDb();
    const sub = db.subtasks.find((s) => s.id === subtaskId);
    db.subtasks = db.subtasks.filter((s) => s.id !== subtaskId);
    if (sub) {
      const it = db.items.find((i) => i.id === sub.itemId);
      if (it) {
        it.subtaskCount = db.subtasks.filter((s) => s.itemId === sub.itemId).length;
        it.subtaskDone = db.subtasks.filter((s) => s.itemId === sub.itemId && s.completed).length;
      }
    }
    saveLocalDb(db);
  },

  async addComment(itemId: string, author: string, body: string): Promise<Comment> {
    if (isTauriRuntime()) return invoke("add_comment", { itemId, author, body });
    const db = loadLocalDb();
    const com: Comment = {
      id: uid(),
      itemId,
      author: author || "Team",
      body,
      createdAt: new Date().toISOString(),
    };
    db.comments.unshift(com);
    const it = db.items.find((i) => i.id === itemId);
    if (it) it.commentCount += 1;
    saveLocalDb(db);
    return com;
  },

  async pickAndAddAttachments(itemId: string): Promise<Attachment[]> {
    if (!isTauriRuntime()) {
      throw new Error("File attachments require the native desktop app.");
    }
    const selected = await open({ multiple: true });
    if (!selected) return [];
    const paths = Array.isArray(selected) ? selected : [selected];
    if (paths.length === 0) return [];
    return invoke("add_attachments", { itemId, sourcePaths: paths });
  },

  async pickAndAddFolder(itemId: string): Promise<Attachment[]> {
    if (!isTauriRuntime()) {
      throw new Error("Folder attachments require the native desktop app.");
    }
    const selected = await open({ directory: true, multiple: false });
    if (!selected || Array.isArray(selected)) return [];
    return invoke("add_folder_attachment", { itemId, folderPath: selected });
  },

  async revealAttachment(path: string): Promise<void> {
    if (isTauriRuntime()) {
      await invoke("reveal_in_explorer", { path });
    }
  },

  async openAttachment(path: string): Promise<void> {
    if (isTauriRuntime()) await openPath(path);
  },

  async deleteAttachment(attachmentId: string): Promise<void> {
    if (isTauriRuntime()) return invoke("delete_attachment", { attachmentId });
  },

  async listSavedViews(projectId: string): Promise<SavedView[]> {
    if (isTauriRuntime()) return invoke("list_saved_views", { projectId });
    return loadLocalDb().savedViews.filter((v) => v.projectId === projectId);
  },

  async createSavedView(projectId: string, name: string, filterJson: string): Promise<SavedView> {
    if (isTauriRuntime()) return invoke("create_saved_view", { projectId, name, filterJson });
    const db = loadLocalDb();
    const v: SavedView = {
      id: uid(),
      projectId,
      name,
      filterJson,
      createdAt: new Date().toISOString(),
    };
    db.savedViews.push(v);
    saveLocalDb(db);
    return v;
  },

  async deleteSavedView(viewId: string): Promise<void> {
    if (isTauriRuntime()) return invoke("delete_saved_view", { viewId });
    const db = loadLocalDb();
    db.savedViews = db.savedViews.filter((v) => v.id !== viewId);
    saveLocalDb(db);
  },

  async getAnalytics(projectId: string): Promise<AnalyticsSummary> {
    if (isTauriRuntime()) return invoke("get_analytics", { projectId });
    const db = loadLocalDb();
    const active = db.items.filter((i) => i.projectId === projectId && !i.isArchived && !i.deletedAt);
    const groupBy = (key: keyof TrackerItem): CountBucket[] => {
      const map = new Map<string, number>();
      for (const it of active) {
        const val = String(it[key] || "None");
        map.set(val, (map.get(val) || 0) + 1);
      }
      return Array.from(map.entries())
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count);
    };
    const total = active.length;
    const completed = active.filter((i) => i.status === "Done").length;
    return {
      total,
      completed,
      open: active.filter((i) => i.status === "To Do").length,
      inProgress: active.filter((i) => i.status === "In Progress").length,
      later: active.filter((i) => i.status === "On Hold").length,
      blocked: 0,
      unprioritized: active.filter((i) => i.priority === "None").length,
      completionRate: total > 0 ? (completed / total) * 100 : 0,
      byStatus: groupBy("status"),
      byPriority: groupBy("priority"),
      byCategory: groupBy("category"),
      byModule: groupBy("module"),
      recentActivity: db.activity.slice(0, 20),
    };
  },

  async exportXlsxDialog(projectId: string): Promise<string | null> {
    if (!isTauriRuntime()) {
      throw new Error("Styled .xlsx export runs in the native desktop app (use .csv in browser preview).");
    }
    const dest = await save({
      defaultPath: "BiomeTrack_Tasks.xlsx",
      filters: [{ name: "Excel Workbook", extensions: ["xlsx"] }],
    });
    if (!dest) return null;
    return invoke("export_xlsx", { projectId, destPath: dest });
  },

  async exportCsvDialog(projectId: string): Promise<string | null> {
    if (isTauriRuntime()) {
      const dest = await save({
        defaultPath: "BiomeTrack_Tasks.csv",
        filters: [{ name: "CSV File", extensions: ["csv"] }],
      });
      if (!dest) return null;
      return invoke("export_csv", { projectId, destPath: dest });
    }
    const items = await api.listItems({ projectId });
    const esc = (v: string) => `"${String(v).replace(/"/g, '""')}"`;
    const lines = [
      ["#", "ID", "Task", "Description", "Category", "Priority", "Status", "Area", "Assignee", "Completed Date", "Notes"].join(","),
      ...items.map((it) =>
        [
          it.seqNo,
          esc(it.code),
          esc(it.title),
          esc(it.feedback),
          esc(it.category),
          esc(it.priority),
          esc(it.status),
          esc(it.module),
          esc(it.assignee),
          esc(it.dueDate || ""),
          esc(it.remarks),
        ].join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "BiomeTrack_Tasks.csv";
    a.click();
    URL.revokeObjectURL(url);
    return "BiomeTrack_Tasks.csv";
  },

  async createBackupDialog(): Promise<string | null> {
    if (!isTauriRuntime()) {
      throw new Error("SQLite online backup runs in the native desktop app.");
    }
    const dest = await save({
      defaultPath: `biome-track-backup-${new Date().toISOString().slice(0, 10)}.sqlite3`,
      filters: [{ name: "SQLite Database", extensions: ["sqlite3", "db"] }],
    });
    if (!dest) return null;
    return invoke("create_db_backup", { destPath: dest });
  },

  clearBrowserData(): void {
    localStorage.removeItem(LS_KEY);
  },
};
