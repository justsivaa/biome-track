import { create } from "zustand";
import { api } from "../services/api";
import { CATEGORIES, PRIORITIES, STATUSES } from "../types/models";
import type {
  AnalyticsSummary,
  GroupByOption,
  ItemDetails,
  Project,
  RowDensity,
  SavedView,
  TrackerItem,
  ViewMode,
} from "../types/models";

export type FontOption = "Inter" | "Plus Jakarta Sans" | "IBM Plex Sans" | "System" | "JetBrains Mono";
export type ScaleOption = "sm" | "md" | "lg" | "xl";

const FONT_MAP: Record<FontOption, string> = {
  Inter: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  "Plus Jakarta Sans": '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif',
  "IBM Plex Sans": '"IBM Plex Sans", -apple-system, BlinkMacSystemFont, sans-serif',
  System: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  "JetBrains Mono": '"JetBrains Mono", Consolas, monospace',
};

const SCALE_MAP: Record<ScaleOption, string> = {
  sm: "0.92",
  md: "1",
  lg: "1.08",
  xl: "1.15",
};

function todayIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function applyAppearance(prefs: AppPreferences) {
  const root = document.documentElement;
  root.style.setProperty("--font-sans", FONT_MAP[prefs.fontFamily] || FONT_MAP.Inter);
  root.style.setProperty("--app-scale", SCALE_MAP[prefs.appScale] || "1");
  root.setAttribute("data-scale", prefs.appScale || "md");
}

interface FilterState {
  search: string;
  status: string;
  category: string;
  priority: string;
  module: string;
  includeArchived: boolean;
}

interface AppPreferences {
  defaultStatus: string;
  defaultPriority: string;
  defaultCategory: string;
  density: RowDensity;
  fontFamily: FontOption;
  appScale: ScaleOption;
}

export interface ConfirmDialogState {
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void | Promise<void>;
}

interface TrackerStore {
  projects: Project[];
  activeProjectId: string;
  items: TrackerItem[];
  binItems: TrackerItem[];
  savedViews: SavedView[];
  modules: string[];
  modulePrefixes: Record<string, string>;
  statuses: string[];
  priorities: string[];
  categories: string[];
  analytics: AnalyticsSummary | null;

  viewMode: ViewMode;
  groupBy: GroupByOption;
  sidebarCollapsed: boolean;
  theme: "light" | "dark";
  prefs: AppPreferences;

  filters: FilterState;
  selectedItemId: string | null;
  selectedDetails: ItemDetails | null;
  checkedIds: string[];

  showNewModal: boolean;
  showSettingsModal: boolean;
  confirmDialog: ConfirmDialogState | null;
  toastMessage: string | null;

  init: () => Promise<void>;
  setActiveProject: (projectId: string) => Promise<void>;
  refreshItems: () => Promise<void>;
  refreshAnalytics: () => Promise<void>;
  refreshBin: () => Promise<void>;
  selectItem: (itemId: string | null) => Promise<void>;

  setViewMode: (mode: ViewMode) => void;
  setGroupBy: (groupBy: GroupByOption) => void;
  toggleSidebar: () => void;
  setTheme: (theme: "light" | "dark") => void;
  setPrefs: (patch: Partial<AppPreferences>) => void;

  addModule: (name: string, prefix?: string) => void;
  renameModule: (oldName: string, newName: string, prefix?: string) => Promise<void>;
  removeModule: (name: string) => void;
  reorderModules: (fromIndex: number, toIndex: number) => void;

  addStatus: (name: string) => void;
  removeStatus: (name: string) => void;
  addPriority: (name: string) => void;
  removePriority: (name: string) => void;
  addCategory: (name: string) => void;
  removeCategory: (name: string) => void;

  setFilter: (patch: Partial<FilterState>) => Promise<void>;
  resetFilters: () => Promise<void>;
  applySavedView: (view: SavedView) => Promise<void>;
  saveCurrentView: (name: string) => Promise<void>;
  deleteSavedView: (viewId: string) => Promise<void>;

  toggleChecked: (itemId: string) => void;
  toggleCheckAll: () => void;
  clearChecked: () => void;

  createItem: (payload: {
    feedback: string;
    category: string;
    priority: string;
    status: string;
    module: string;
    dueDate?: string | null;
    remarks?: string;
  }) => Promise<void>;
  updateItem: (
    itemId: string,
    patch: Partial<Omit<TrackerItem, "id" | "projectId" | "seqNo" | "code">>
  ) => Promise<void>;
  deleteItem: (itemId: string) => Promise<void>;
  restoreItem: (itemId: string) => Promise<void>;
  purgeItem: (itemId: string) => Promise<void>;
  emptyBin: () => Promise<void>;
  bulkUpdate: (patch: {
    status?: string;
    priority?: string;
    category?: string;
    module?: string;
    isArchived?: boolean;
  }) => Promise<void>;
  bulkDelete: () => Promise<void>;

  createProject: (name: string, key: string, clientName: string, description: string) => Promise<void>;
  renameProject: (projectId: string, name: string, key?: string) => Promise<void>;
  deleteProject: (projectId: string) => Promise<void>;

  setShowNewModal: (open: boolean) => void;
  setShowSettingsModal: (open: boolean) => void;
  askConfirm: (dialog: ConfirmDialogState) => void;
  closeConfirm: () => void;
  notify: (msg: string) => void;
}

const DEFAULT_FILTERS: FilterState = {
  search: "",
  status: "All",
  category: "All",
  priority: "All",
  module: "All",
  includeArchived: false,
};

const MODULES_KEY = (projectId: string) => `biometrack_modules_${projectId}`;
const MODULE_PREFIXES_KEY = (projectId: string) => `biometrack_module_prefixes_${projectId}`;

function loadModulePrefixes(projectId: string): Record<string, string> {
  try {
    const raw = localStorage.getItem(MODULE_PREFIXES_KEY(projectId));
    if (raw) return JSON.parse(raw) as Record<string, string>;
  } catch {
    // ignore
  }
  return {};
}

function saveModulePrefixes(projectId: string, prefixes: Record<string, string>): void {
  try {
    localStorage.setItem(MODULE_PREFIXES_KEY(projectId), JSON.stringify(prefixes));
  } catch {
    // ignore
  }
}

function loadModules(projectId: string): string[] {
  try {
    const raw = localStorage.getItem(MODULES_KEY(projectId));
    if (raw) {
      const parsed = JSON.parse(raw) as string[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return ["General"];
}

function saveModules(projectId: string, modules: string[]): void {
  try {
    localStorage.setItem(MODULES_KEY(projectId), JSON.stringify(modules));
  } catch {
    // ignore
  }
}

const loadPrefs = (): AppPreferences => {
  const defaults: AppPreferences = {
    defaultStatus: "To Do",
    defaultPriority: "Medium",
    defaultCategory: "Task",
    density: "comfortable",
    fontFamily: "Inter",
    appScale: "md",
  };
  try {
    const raw = localStorage.getItem("biometrack_prefs_v1");
    if (raw) return { ...defaults, ...(JSON.parse(raw) as Partial<AppPreferences>) };
  } catch {
    // ignore
  }
  return defaults;
};

const TAXONOMIES_KEY = "biometrack_taxonomies_v1";

interface Taxonomies {
  statuses: string[];
  priorities: string[];
  categories: string[];
}

function loadTaxonomies(): Taxonomies {
  const defaults: Taxonomies = {
    statuses: [...STATUSES],
    priorities: [...PRIORITIES],
    categories: [...CATEGORIES],
  };
  try {
    const raw = localStorage.getItem(TAXONOMIES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Taxonomies>;
      return {
        statuses: Array.isArray(parsed.statuses) && parsed.statuses.length ? parsed.statuses : defaults.statuses,
        priorities: Array.isArray(parsed.priorities) && parsed.priorities.length ? parsed.priorities : defaults.priorities,
        categories: Array.isArray(parsed.categories) && parsed.categories.length ? parsed.categories : defaults.categories,
      };
    }
  } catch {
    // ignore
  }
  return defaults;
}

function saveTaxonomies(tax: Taxonomies): void {
  try {
    localStorage.setItem(TAXONOMIES_KEY, JSON.stringify(tax));
  } catch {
    // ignore
  }
}

const initialTax = loadTaxonomies();

let toastTimer: ReturnType<typeof setTimeout> | null = null;

export const useTrackerStore = create<TrackerStore>((set, get) => ({
  projects: [],
  activeProjectId: "",
  items: [],
  binItems: [],
  savedViews: [],
  modules: ["General"],
  modulePrefixes: {},
  statuses: initialTax.statuses,
  priorities: initialTax.priorities,
  categories: initialTax.categories,
  analytics: null,

  viewMode: "table",
  groupBy: "none",
  sidebarCollapsed: false,
  theme: (localStorage.getItem("biometrack_theme") as "light" | "dark") || "dark",
  prefs: loadPrefs(),

  filters: { ...DEFAULT_FILTERS },
  selectedItemId: null,
  selectedDetails: null,
  checkedIds: [],

  showNewModal: false,
  showSettingsModal: false,
  confirmDialog: null,
  toastMessage: null,

  init: async () => {
    const { theme, prefs } = get();
    document.documentElement.setAttribute("data-theme", theme);
    applyAppearance(prefs);
    const projects = await api.listProjects();
    if (projects.length === 0) return;
    const activeProjectId = projects[0].id;
    set({ projects, activeProjectId });
    await get().setActiveProject(activeProjectId);
  },

  setActiveProject: async (projectId: string) => {
    set({
      activeProjectId: projectId,
      selectedItemId: null,
      selectedDetails: null,
      checkedIds: [],
      modules: loadModules(projectId),
      modulePrefixes: loadModulePrefixes(projectId),
      filters: { ...DEFAULT_FILTERS },
    });
    const savedViews = await api.listSavedViews(projectId);
    set({ savedViews });
    await get().refreshItems();
    await get().refreshAnalytics();
    await get().refreshBin();
  },

  refreshItems: async () => {
    const { activeProjectId, filters } = get();
    if (!activeProjectId) return;
    const items = await api.listItems({
      projectId: activeProjectId,
      ...filters,
    });
    set({ items });
  },

  refreshAnalytics: async () => {
    const { activeProjectId, modules } = get();
    if (!activeProjectId) return;
    const analytics = await api.getAnalytics(activeProjectId);
    const merged = Array.from(
      new Set([
        ...modules,
        ...(analytics.byModule ?? []).map((b) => b.label).filter(Boolean),
      ])
    );
    if (merged.length !== modules.length) {
      saveModules(activeProjectId, merged);
      set({ analytics, modules: merged });
    } else {
      set({ analytics });
    }
  },

  refreshBin: async () => {
    const { activeProjectId } = get();
    if (!activeProjectId) return;
    const binItems = await api.listBinItems(activeProjectId);
    set({ binItems });
  },

  selectItem: async (itemId: string | null) => {
    if (!itemId) {
      set({ selectedItemId: null, selectedDetails: null });
      return;
    }
    set({ selectedItemId: itemId });
    const details = await api.getItemDetails(itemId);
    set({ selectedDetails: details });
  },

  setViewMode: (viewMode) => {
    if (viewMode === "analytics" || viewMode === "bin") {
      set({ viewMode, selectedItemId: null, selectedDetails: null });
    } else {
      set({ viewMode });
    }
    if (viewMode === "analytics") {
      void get().refreshAnalytics();
    } else if (viewMode === "bin") {
      void get().refreshBin();
    }
  },

  setGroupBy: (groupBy) => set({ groupBy }),

  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),

  setTheme: (theme) => {
    const root = document.documentElement;
    root.classList.add("theme-switching");
    localStorage.setItem("biometrack_theme", theme);
    root.setAttribute("data-theme", theme);
    void root.offsetHeight;
    set({ theme });
    requestAnimationFrame(() => {
      root.classList.remove("theme-switching");
    });
  },

  setPrefs: (patch) => {
    const next = { ...get().prefs, ...patch };
    localStorage.setItem("biometrack_prefs_v1", JSON.stringify(next));
    applyAppearance(next);
    set({ prefs: next });
  },

  addModule: (name, prefix) => {
    const clean = name.trim();
    if (!clean) return;
    const { activeProjectId, modules, modulePrefixes } = get();
    if (modules.some((m) => m.toLowerCase() === clean.toLowerCase())) {
      return;
    }
    const next = [...modules, clean];
    saveModules(activeProjectId, next);
    const nextPrefixes = { ...modulePrefixes };
    const cleanPrefix = prefix?.trim().toUpperCase();
    if (cleanPrefix) {
      nextPrefixes[clean] = cleanPrefix;
      saveModulePrefixes(activeProjectId, nextPrefixes);
    }
    set({ modules: next, modulePrefixes: nextPrefixes });
    get().notify(`Added module "${clean}"`);
  },

  renameModule: async (oldName, newName, prefix) => {
    const clean = newName.trim();
    if (!clean) return;
    const { activeProjectId, modules, modulePrefixes, filters } = get();
    const cleanPrefix = prefix !== undefined ? prefix.trim().toUpperCase() : undefined;
    const prevPrefix = modulePrefixes[oldName] || "";
    const prefixChanged = cleanPrefix !== undefined && cleanPrefix !== prevPrefix;
    if (oldName === clean && !prefixChanged) return;

    const next = Array.from(new Set(modules.map((m) => (m === oldName ? clean : m))));
    saveModules(activeProjectId, next);

    const nextPrefixes = { ...modulePrefixes };
    if (oldName !== clean) {
      delete nextPrefixes[oldName];
    }
    if (cleanPrefix !== undefined) {
      if (cleanPrefix) nextPrefixes[clean] = cleanPrefix;
      else delete nextPrefixes[clean];
    } else if (prevPrefix) {
      nextPrefixes[clean] = prevPrefix;
    }
    saveModulePrefixes(activeProjectId, nextPrefixes);
    set({ modules: next, modulePrefixes: nextPrefixes });

    await api.renameModule(
      activeProjectId,
      oldName,
      clean,
      prefixChanged ? cleanPrefix : undefined
    );
    if (filters.module === oldName) {
      set((s) => ({ filters: { ...s.filters, module: clean } }));
    }
    await get().refreshItems();
    await get().refreshAnalytics();
    await get().refreshBin();
    const selId = get().selectedItemId;
    if (selId) {
      const details = await api.getItemDetails(selId);
      set({ selectedDetails: details });
    }
    get().notify(`Updated module "${clean}"`);
  },

  removeModule: (name) => {
    const { activeProjectId, modules, filters } = get();
    if (modules.length <= 1) return;
    const next = modules.filter((m) => m !== name);
    saveModules(activeProjectId, next);
    set({ modules: next });
    if (filters.module === name) {
      void get().setFilter({ module: "All" });
    }
    get().notify(`Removed module "${name}"`);
  },

  reorderModules: (fromIndex, toIndex) => {
    const { activeProjectId, modules } = get();
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= modules.length ||
      toIndex >= modules.length
    ) {
      return;
    }
    const next = [...modules];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    saveModules(activeProjectId, next);
    set({ modules: next });
  },


  addStatus: (name) => {
    const clean = name.trim();
    if (!clean) return;
    const { statuses, priorities, categories } = get();
    if (statuses.some((s) => s.toLowerCase() === clean.toLowerCase())) return;
    const next = [...statuses, clean];
    saveTaxonomies({ statuses: next, priorities, categories });
    set({ statuses: next });
    get().notify(`Added status "${clean}"`);
  },

  removeStatus: (name) => {
    if (name === "Done") return;
    const { statuses, priorities, categories, prefs, filters } = get();
    if (statuses.length <= 1) return;
    const next = statuses.filter((s) => s !== name);
    saveTaxonomies({ statuses: next, priorities, categories });
    set({ statuses: next });
    if (prefs.defaultStatus === name) get().setPrefs({ defaultStatus: next[0] });
    if (filters.status === name) void get().setFilter({ status: "All" });
  },

  addPriority: (name) => {
    const clean = name.trim();
    if (!clean) return;
    const { statuses, priorities, categories } = get();
    if (priorities.some((p) => p.toLowerCase() === clean.toLowerCase())) return;
    const next = [...priorities, clean];
    saveTaxonomies({ statuses, priorities: next, categories });
    set({ priorities: next });
    get().notify(`Added priority "${clean}"`);
  },

  removePriority: (name) => {
    const { statuses, priorities, categories, prefs, filters } = get();
    if (priorities.length <= 1) return;
    const next = priorities.filter((p) => p !== name);
    saveTaxonomies({ statuses, priorities: next, categories });
    set({ priorities: next });
    if (prefs.defaultPriority === name) get().setPrefs({ defaultPriority: next[0] });
    if (filters.priority === name) void get().setFilter({ priority: "All" });
  },

  addCategory: (name) => {
    const clean = name.trim();
    if (!clean) return;
    const { statuses, priorities, categories } = get();
    if (categories.some((c) => c.toLowerCase() === clean.toLowerCase())) return;
    const next = [...categories, clean];
    saveTaxonomies({ statuses, priorities, categories: next });
    set({ categories: next });
    get().notify(`Added category "${clean}"`);
  },

  removeCategory: (name) => {
    const { statuses, priorities, categories, prefs, filters } = get();
    if (categories.length <= 1) return;
    const next = categories.filter((c) => c !== name);
    saveTaxonomies({ statuses, priorities, categories: next });
    set({ categories: next });
    if (prefs.defaultCategory === name) get().setPrefs({ defaultCategory: next[0] });
    if (filters.category === name) void get().setFilter({ category: "All" });
  },

  setFilter: async (patch) => {
    set((s) => ({ filters: { ...s.filters, ...patch } }));
    await get().refreshItems();
  },

  resetFilters: async () => {
    set({ filters: { ...DEFAULT_FILTERS } });
    await get().refreshItems();
  },

  applySavedView: async (view) => {
    try {
      const parsed = JSON.parse(view.filterJson) as Partial<FilterState>;
      set({
        viewMode: "table",
        filters: { ...DEFAULT_FILTERS, ...parsed },
      });
      await get().refreshItems();
    } catch {
      get().notify("Could not apply saved view");
    }
  },

  saveCurrentView: async (name) => {
    const { activeProjectId, filters } = get();
    const created = await api.createSavedView(activeProjectId, name, JSON.stringify(filters));
    set((s) => ({ savedViews: [...s.savedViews, created] }));
    get().notify(`Saved view "${name}"`);
  },

  deleteSavedView: async (viewId) => {
    await api.deleteSavedView(viewId);
    set((s) => ({ savedViews: s.savedViews.filter((v) => v.id !== viewId) }));
    get().notify("Saved view deleted");
  },

  toggleChecked: (itemId) =>
    set((s) => ({
      checkedIds: s.checkedIds.includes(itemId)
        ? s.checkedIds.filter((id) => id !== itemId)
        : [...s.checkedIds, itemId],
    })),

  toggleCheckAll: () =>
    set((s) => ({
      checkedIds: s.checkedIds.length === s.items.length ? [] : s.items.map((i) => i.id),
    })),

  clearChecked: () => set({ checkedIds: [] }),

  createItem: async (payload) => {
    const { activeProjectId } = get();
    const firstLine =
      payload.feedback
        .split("\n")
        .find((l) => l.trim().length > 0)
        ?.trim()
        .slice(0, 84) || "Untitled Task";
    const resolvedDate =
      payload.dueDate !== undefined
        ? payload.dueDate
        : payload.status === "Done"
          ? todayIsoDate()
          : null;
    const modPrefix = get().modulePrefixes[payload.module];
    const created = await api.createItem({
      projectId: activeProjectId,
      title: firstLine,
      ...payload,
      dueDate: resolvedDate,
      codePrefix: modPrefix || undefined,
    });
    await get().refreshItems();
    await get().refreshAnalytics();
    await get().selectItem(created.id);
    get().notify(`Created ${created.code}`);
  },

  updateItem: async (itemId, patch) => {
    const nextPatch = { ...patch };
    if (nextPatch.status !== undefined && nextPatch.dueDate === undefined) {
      if (nextPatch.status === "Done") {
        nextPatch.dueDate = todayIsoDate();
      } else {
        const existing = get().items.find((i) => i.id === itemId);
        if (existing?.status === "Done") {
          nextPatch.dueDate = null;
        }
      }
    }
    await api.updateItem(itemId, nextPatch);
    await get().refreshItems();
    await get().refreshAnalytics();
    if (get().selectedItemId === itemId) {
      const details = await api.getItemDetails(itemId);
      set({ selectedDetails: details });
    }
  },

  deleteItem: async (itemId) => {
    await api.deleteItem(itemId);
    if (get().selectedItemId === itemId) {
      set({ selectedItemId: null, selectedDetails: null });
    }
    set((s) => ({ checkedIds: s.checkedIds.filter((id) => id !== itemId) }));
    await get().refreshItems();
    await get().refreshAnalytics();
    await get().refreshBin();
    get().notify("Moved task to Bin (deletes in 30 days)");
  },

  restoreItem: async (itemId) => {
    await api.restoreItem(itemId);
    await get().refreshItems();
    await get().refreshAnalytics();
    await get().refreshBin();
    get().notify("Task restored");
  },

  purgeItem: async (itemId) => {
    await api.purgeItem(itemId);
    await get().refreshBin();
    get().notify("Task permanently deleted");
  },

  emptyBin: async () => {
    const { activeProjectId } = get();
    if (!activeProjectId) return;
    await api.emptyBin(activeProjectId);
    await get().refreshBin();
    get().notify("Bin emptied");
  },

  bulkUpdate: async (patch) => {
    const { checkedIds } = get();
    if (checkedIds.length === 0) return;
    let n = checkedIds.length;
    if (patch.status !== undefined) {
      const dateVal = patch.status === "Done" ? todayIsoDate() : null;
      for (const id of checkedIds) {
        await api.updateItem(id, { ...patch, dueDate: dateVal });
      }
    } else {
      n = await api.bulkUpdateItems({ itemIds: checkedIds, ...patch });
    }
    set({ checkedIds: [] });
    await get().refreshItems();
    await get().refreshAnalytics();
    get().notify(`Updated ${n} task${n === 1 ? "" : "s"}`);
  },

  bulkDelete: async () => {
    const { checkedIds, selectedItemId } = get();
    if (checkedIds.length === 0) return;
    const count = checkedIds.length;
    for (const id of checkedIds) {
      await api.deleteItem(id);
    }
    if (selectedItemId && checkedIds.includes(selectedItemId)) {
      set({ selectedItemId: null, selectedDetails: null });
    }
    set({ checkedIds: [] });
    await get().refreshItems();
    await get().refreshAnalytics();
    await get().refreshBin();
    get().notify(`Moved ${count} task${count === 1 ? "" : "s"} to Bin (deletes in 30 days)`);
  },

  createProject: async (name, key, clientName, description) => {
    const proj = await api.createProject(name, key, clientName, description);
    set((s) => ({ projects: [...s.projects, proj] }));
    await get().setActiveProject(proj.id);
    get().notify(`Created workspace "${proj.name}"`);
  },

  renameProject: async (projectId, name, key) => {
    const clean = name.trim();
    if (!clean) return;
    const cleanKey = key ? key.trim().toUpperCase() : undefined;
    await api.renameProject(projectId, clean, cleanKey);
    set((s) => ({
      projects: s.projects.map((p) =>
        p.id === projectId ? { ...p, name: clean, key: cleanKey || p.key } : p
      ),
    }));
    await get().refreshItems();
    await get().refreshAnalytics();
    await get().refreshBin();
    const selId = get().selectedItemId;
    if (selId) {
      const details = await api.getItemDetails(selId);
      set({ selectedDetails: details });
    }
    get().notify(`Updated workspace "${clean}"`);
  },

  deleteProject: async (projectId) => {
    const { projects } = get();
    if (projects.length <= 1) {
      get().notify("Cannot delete the only workspace");
      return;
    }
    await api.deleteProject(projectId);
    const remaining = projects.filter((p) => p.id !== projectId);
    set({ projects: remaining });
    await get().setActiveProject(remaining[0].id);
    get().notify("Workspace deleted");
  },

  setShowNewModal: (showNewModal) => set({ showNewModal }),
  setShowSettingsModal: (showSettingsModal) => set({ showSettingsModal }),
  askConfirm: (confirmDialog) => set({ confirmDialog }),
  closeConfirm: () => set({ confirmDialog: null }),

  notify: (msg) => {
    if (toastTimer) clearTimeout(toastTimer);
    set({ toastMessage: msg });
    toastTimer = setTimeout(() => set({ toastMessage: null }), 3000);
  },
}));
