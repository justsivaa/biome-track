export type ItemStatus =
  | "To Do"
  | "In Progress"
  | "In Review"
  | "On Hold"
  | "Done";

export type ItemCategory =
  | "Task"
  | "Feature"
  | "Bug"
  | "Improvement"
  | "Support";

export type ItemPriority =
  | "Urgent"
  | "High"
  | "Medium"
  | "Low"
  | "None";

export type ViewMode = "table" | "analytics" | "bin";
export type GroupByOption = "none" | "status" | "priority" | "module" | "category";
export type RowDensity = "comfortable" | "compact";

export const STATUSES: ItemStatus[] = [
  "To Do",
  "In Progress",
  "In Review",
  "On Hold",
  "Done",
];

export const CATEGORIES: ItemCategory[] = [
  "Task",
  "Feature",
  "Bug",
  "Improvement",
  "Support",
];

export const PRIORITIES: ItemPriority[] = [
  "Urgent",
  "High",
  "Medium",
  "Low",
  "None",
];

export const STATUS_COLORS: Record<string, { color: string; bg: string }> = {
  "To Do": { color: "var(--status-open)", bg: "var(--status-open-bg)" },
  "In Progress": { color: "var(--status-progress)", bg: "var(--status-progress-bg)" },
  "In Review": { color: "var(--status-review)", bg: "var(--status-review-bg)" },
  "On Hold": { color: "var(--status-later)", bg: "var(--status-later-bg)" },
  Done: { color: "var(--status-completed)", bg: "var(--status-completed-bg)" },
};

export const PRIORITY_COLORS: Record<string, string> = {
  Urgent: "var(--pri-critical)",
  High: "var(--pri-high)",
  Medium: "var(--pri-medium)",
  Low: "var(--pri-low)",
  None: "var(--pri-unassigned)",
};

export interface Project {
  id: string;
  name: string;
  key: string;
  clientName: string;
  description: string;
  createdAt: string;
}

export interface TrackerItem {
  id: string;
  projectId: string;
  seqNo: number;
  code: string;
  title: string;
  feedback: string;
  category: ItemCategory | string;
  priority: ItemPriority | string;
  status: ItemStatus | string;
  module: string;
  releaseId: string | null;
  assignee: string;
  reporter: string;
  dueDate: string | null;
  estimateHours: number | null;
  remarks: string;
  tags: string[];
  isArchived: boolean;
  subtaskCount: number;
  subtaskDone: number;
  commentCount: number;
  attachmentCount: number;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  deletedAt?: string | null;
}

export interface Subtask {
  id: string;
  itemId: string;
  title: string;
  completed: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface Comment {
  id: string;
  itemId: string;
  author: string;
  body: string;
  createdAt: string;
}

export interface Attachment {
  id: string;
  itemId: string;
  fileName: string;
  storedPath: string;
  sizeBytes: number;
  sha256: string;
  createdAt: string;
}

export interface ActivityEntry {
  id: string;
  itemId: string;
  itemCode: string;
  action: string;
  fieldName: string;
  oldValue: string;
  newValue: string;
  createdAt: string;
}

export interface ItemDetails {
  item: TrackerItem;
  subtasks: Subtask[];
  comments: Comment[];
  attachments: Attachment[];
  activity: ActivityEntry[];
}

export interface SavedView {
  id: string;
  projectId: string;
  name: string;
  filterJson: string;
  createdAt: string;
}

export interface ItemFilter {
  projectId: string;
  search?: string;
  status?: string;
  category?: string;
  priority?: string;
  module?: string;
  includeArchived?: boolean;
}

export interface CountBucket {
  label: string;
  count: number;
}

export interface AnalyticsSummary {
  total: number;
  completed: number;
  open: number;
  inProgress: number;
  later: number;
  blocked: number;
  unprioritized: number;
  completionRate: number;
  byStatus: CountBucket[];
  byPriority: CountBucket[];
  byCategory: CountBucket[];
  byModule: CountBucket[];
  recentActivity: ActivityEntry[];
}
