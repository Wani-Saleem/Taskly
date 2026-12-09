import type { TaskStatus } from "./taskServices";

export type SubtaskItem = {
  id: string;
  title: string;
  done: boolean;
};

export type IssueJiraMeta = {
  labels: string[];
  storyPoints: number | null;
  epicId: string | null;
  subtasks: SubtaskItem[];
};

export type BoardSwimlaneMode = "none" | "priority" | "assignee" | "issueType" | "epic";
export type CardColorMode = "priority" | "issueType" | "none";

export type BoardViewSettings = {
  showLabels: boolean;
  showStoryPoints: boolean;
  showSubtasks: boolean;
  showEpic: boolean;
  showDueDate: boolean;
  showDescription: boolean;
  cardColorMode: CardColorMode;
  swimlaneMode: BoardSwimlaneMode;
  wipLimits: Partial<Record<TaskStatus, number>>;
};

const ISSUE_META_KEY = "taskly_issue_jira_meta_v1";
const VIEW_SETTINGS_KEY = "taskly_board_view_settings_v1";

export const DEFAULT_ISSUE_META: IssueJiraMeta = {
  labels: [],
  storyPoints: null,
  epicId: null,
  subtasks: [],
};

export const DEFAULT_VIEW_SETTINGS: BoardViewSettings = {
  showLabels: true,
  showStoryPoints: true,
  showSubtasks: true,
  showEpic: true,
  showDueDate: true,
  showDescription: true,
  cardColorMode: "priority",
  swimlaneMode: "none",
  wipLimits: {
    "in-progress": 4,
    "in-review": 3,
  },
};

export const PRESET_LABELS = [
  "frontend",
  "backend",
  "ui-ux",
  "api",
  "urgent",
  "security",
  "design",
  "qa",
] as const;

export const STORY_POINT_OPTIONS = [1, 2, 3, 5, 8, 13, 21] as const;

export const LABEL_PALETTES = [
  { bg: "#e9f2ff", text: "#0c66e4", border: "#cce0ff" },
  { bg: "#f3f0ff", text: "#5e4db2", border: "#dfd8fd" },
  { bg: "#dcfff1", text: "#216e4e", border: "#baf3db" },
  { bg: "#fff7d6", text: "#7f5f01", border: "#f5cd47" },
  { bg: "#ffeceb", text: "#ae2e24", border: "#ffd5d2" },
  { bg: "#e7f9ff", text: "#1d7afc", border: "#c6edfb" },
  { bg: "#ffecf8", text: "#943d73", border: "#fdd0ec" },
] as const;

export const getLabelColor = (label: string) => {
  let hash = 0;
  for (let i = 0; i < label.length; i += 1) {
    hash = (hash * 31 + label.charCodeAt(i)) | 0;
  }
  return LABEL_PALETTES[Math.abs(hash) % LABEL_PALETTES.length];
};

export const loadAllIssueMeta = (): Record<string, IssueJiraMeta> => {
  try {
    const raw = window.localStorage.getItem(ISSUE_META_KEY);
    if (!raw) {
      return {};
    }
    const parsed = JSON.parse(raw) as Record<string, Partial<IssueJiraMeta>>;
    const normalized: Record<string, IssueJiraMeta> = {};
    Object.entries(parsed).forEach(([taskId, value]) => {
      normalized[taskId] = {
        labels: Array.isArray(value.labels) ? value.labels : [],
        storyPoints:
          typeof value.storyPoints === "number" ? value.storyPoints : null,
        epicId: typeof value.epicId === "string" ? value.epicId : null,
        subtasks: Array.isArray(value.subtasks) ? value.subtasks : [],
      };
    });
    return normalized;
  } catch {
    return {};
  }
};

export const saveAllIssueMeta = (metaMap: Record<string, IssueJiraMeta>) => {
  try {
    window.localStorage.setItem(ISSUE_META_KEY, JSON.stringify(metaMap));
  } catch {
    // Ignore storage quota errors
  }
};

export const loadBoardViewSettings = (): BoardViewSettings => {
  try {
    const raw = window.localStorage.getItem(VIEW_SETTINGS_KEY);
    if (!raw) {
      return DEFAULT_VIEW_SETTINGS;
    }
    const parsed = JSON.parse(raw) as Partial<BoardViewSettings>;
    return {
      ...DEFAULT_VIEW_SETTINGS,
      ...parsed,
      wipLimits: {
        ...DEFAULT_VIEW_SETTINGS.wipLimits,
        ...(parsed.wipLimits ?? {}),
      },
    };
  } catch {
    return DEFAULT_VIEW_SETTINGS;
  }
};

export const saveBoardViewSettings = (settings: BoardViewSettings) => {
  try {
    window.localStorage.setItem(VIEW_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
};
