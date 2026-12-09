import type { ReactNode } from "react";
import type { UserRole } from "../../services/authServices";
import type {
  IssueType,
  TaskDraft,
  TaskRecord,
  TaskStatus,
} from "../../services/taskServices";
import type { GroupDraft, ProjectDraft } from "../../services/workspaceServices";

export type WorkspaceView =
  | "assigned"
  | "recent"
  | "boards"
  | "filters"
  | "projects"
  | "timeline"
  | "backlog"
  | "board"
  | "reports"
  | "access"
  | "users"
  | "groups"
  | "permissions"
  | "audit"
  | "notifications"
  | "profile"
  | "security";

export const VIEW_LABELS: Record<WorkspaceView, string> = {
  assigned: "Assigned to me",
  recent: "Recent",
  boards: "Boards",
  filters: "All issues",
  projects: "Projects",
  timeline: "Timeline",
  backlog: "Backlog",
  board: "Board",
  reports: "Reports",
  access: "Access",
  users: "User management",
  groups: "Groups",
  permissions: "Roles and permissions",
  audit: "Audit log",
  notifications: "Notifications",
  profile: "Profile",
  security: "Security",
};

export const DEFAULT_VIEW: Record<UserRole, WorkspaceView> = {
  admin: "users",
  manager: "projects",
  user: "assigned",
};

export const VIEW_ACCESS: Record<UserRole, WorkspaceView[]> = {
  admin: [
    "users",
    "groups",
    "permissions",
    "projects",
    "audit",
    "backlog",
    "board",
    "reports",
    "timeline",
    "access",
    "assigned",
    "recent",
    "boards",
    "filters",
    "notifications",
    "profile",
    "security",
  ],
  manager: [
    "projects",
    "timeline",
    "backlog",
    "board",
    "reports",
    "access",
    "assigned",
    "filters",
    "notifications",
    "profile",
    "security",
  ],
  user: [
    "assigned",
    "recent",
    "boards",
    "filters",
    "projects",
    "notifications",
    "profile",
    "security",
  ],
};

export const EMPTY_TASK: TaskDraft = {
  title: "",
  description: "",
  status: "todo",
  priority: "medium",
  issueType: "task",
  projectId: null,
  sprintId: null,
  dueDate: null,
  assigneeUid: null,
  assigneeEmail: null,
};

export const EMPTY_PROJECT: ProjectDraft = {
  name: "",
  key: "",
  type: "Software",
  leadUid: null,
  leadName: "",
  memberUids: [],
};

export const EMPTY_GROUP: GroupDraft = {
  name: "",
  defaultRole: "user",
  memberUids: [],
};

export const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: "To do",
  "in-progress": "In progress",
  "in-review": "In review",
  done: "Done",
};

export const ISSUE_TYPE_LABELS: Record<IssueType, string> = {
  task: "Task",
  story: "Story",
  bug: "Bug",
  epic: "Epic",
};

export const ISSUE_TYPE_SYMBOLS: Record<IssueType, string> = {
  task: "✓",
  story: "⚑",
  bug: "●",
  epic: "⚡",
};

export const PRIORITY_SYMBOLS: Record<TaskRecord["priority"], string> = {
  high: "↑",
  medium: "=",
  low: "↓",
};

export const VIEW_ICONS: Record<
  WorkspaceView,
  { icon: string; bg: string; color: string }
> = {
  assigned: { icon: "👤", bg: "#e9f2ff", color: "#0c66e4" },
  recent: { icon: "🕒", bg: "#f1f2f4", color: "#44546f" },
  boards: { icon: "▦", bg: "#e7f9ff", color: "#006644" },
  filters: { icon: "🔍", bg: "#fff7d6", color: "#7f5f01" },
  projects: { icon: "📁", bg: "#f3f0ff", color: "#5e4db2" },
  timeline: { icon: "📊", bg: "#dcfff1", color: "#216e4e" },
  backlog: { icon: "☰", bg: "#e9f2ff", color: "#0c66e4" },
  board: { icon: "▦", bg: "#e9f2ff", color: "#0c66e4" },
  reports: { icon: "📈", bg: "#dcfff1", color: "#216e4e" },
  access: { icon: "🔑", bg: "#fff7d6", color: "#7f5f01" },
  users: { icon: "👥", bg: "#f3f0ff", color: "#5e4db2" },
  groups: { icon: "🧩", bg: "#e7f9ff", color: "#1d7afc" },
  permissions: { icon: "🛡️", bg: "#ffeceb", color: "#ae2e24" },
  audit: { icon: "📜", bg: "#f1f2f4", color: "#44546f" },
  notifications: { icon: "🔔", bg: "#ffecf8", color: "#943d73" },
  profile: { icon: "☺", bg: "#e9f2ff", color: "#0c66e4" },
  security: { icon: "🔒", bg: "#dcfff1", color: "#216e4e" },
};

export const HEADINGS: Record<WorkspaceView, string> = {
  assigned: "Your work",
  recent: "Your work",
  boards: "Your work",
  filters: "Filters",
  projects: "Projects",
  timeline: "Timeline",
  backlog: "Backlog",
  board: "Board",
  reports: "Reports",
  access: "Project settings",
  users: "Administration",
  groups: "Administration",
  permissions: "Administration",
  audit: "Administration",
  notifications: "Your work",
  profile: "Personal settings",
  security: "Personal settings",
};

const ALL_VIEWS = Object.keys(VIEW_LABELS) as WorkspaceView[];

export const isWorkspaceView = (value: string | null): value is WorkspaceView =>
  value !== null && ALL_VIEWS.includes(value as WorkspaceView);

export const isTaskOverdue = (task: TaskRecord) => {
  if (!task.dueDate || task.status === "done") {
    return false;
  }
  const today = new Date().toISOString().slice(0, 10);
  return task.dueDate < today;
};

export const getErrorMessage = (error: unknown, fallback: string) => {
  const code =
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string"
      ? error.code
      : "";

  if (code === "permission-denied") {
    return "You don't have permission to do that. Check your workspace role and Firestore rules.";
  }
  if (code === "unavailable" || code === "network-request-failed") {
    return "The workspace service is unavailable. Check your connection and try again.";
  }
  return error instanceof Error ? error.message : fallback;
};

export const initialsFor = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

export const dateLabel = (timestamp: TaskRecord["createdAt"]) =>
  timestamp ? timestamp.toDate().toLocaleDateString() : "Just now";

export const DataTable = ({ children }: { children: ReactNode }) => (
  <div className="workspace-table-scroll">
    <table className="workspace-table">{children}</table>
  </div>
);
