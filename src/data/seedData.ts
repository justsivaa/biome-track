import type { Project, SavedView, TrackerItem } from "../types/models";

const NOW = new Date().toISOString();

export const SEED_PROJECTS: Project[] = [
  {
    id: "proj-default",
    name: "My Workspace",
    key: "TSK",
    clientName: "",
    description: "Daily task & work tracker.",
    createdAt: NOW,
  },
];

export const SEED_ITEMS: TrackerItem[] = [];

export const SEED_SAVED_VIEWS: SavedView[] = [
  {
    id: "view-todo",
    projectId: "proj-default",
    name: "To Do",
    filterJson: JSON.stringify({ status: "To Do" }),
    createdAt: NOW,
  },
  {
    id: "view-progress",
    projectId: "proj-default",
    name: "In Progress",
    filterJson: JSON.stringify({ status: "In Progress" }),
    createdAt: NOW,
  },
  {
    id: "view-hold",
    projectId: "proj-default",
    name: "On Hold",
    filterJson: JSON.stringify({ status: "On Hold" }),
    createdAt: NOW,
  },
  {
    id: "view-done",
    projectId: "proj-default",
    name: "Completed",
    filterJson: JSON.stringify({ status: "Done" }),
    createdAt: NOW,
  },
];
