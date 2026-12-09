import { useEffect, useMemo, useState } from "react";
import type { ChangeEvent, FormEvent, ReactNode } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useFirebaseAuth } from "../context/firebaseAuthContext";
import {
  getFirebaseAuthErrorMessage,
  updateUserRoleByEmail,
} from "../services/authServices";
import type { UserRole } from "../services/authServices";
import {
  createTask,
  deleteTask,
  getRoleLabel,
  getTaskMembers,
  ISSUE_TYPES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  subscribeToTasks,
  updateTask,
} from "../services/taskServices";
import type {
  IssueType,
  TaskDraft,
  TaskMember,
  TaskRecord,
  TaskStatus,
} from "../services/taskServices";
import {
  completeSprint,
  createGroup,
  createIssueComment,
  createProject,
  createSprint,
  createWorkspaceNotification,
  deleteGroup,
  deleteProject,
  markAllNotificationsRead,
  markNotificationRead,
  saveProfileDetails,
  subscribeToAuditLog,
  subscribeToGroups,
  subscribeToIssueComments,
  subscribeToNotifications,
  subscribeToProjects,
  subscribeToSprints,
  updateProjectMembers,
  writeAuditLog,
} from "../services/workspaceServices";
import type {
  AuditLogEntry,
  GroupDraft,
  GroupRecord,
  IssueComment,
  ProjectDraft,
  ProjectRecord,
  SprintRecord,
  WorkspaceNotification,
} from "../services/workspaceServices";
import "./TasklyWorkspace.css";

type WorkspaceView =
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

const VIEW_LABELS: Record<WorkspaceView, string> = {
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

const DEFAULT_VIEW: Record<UserRole, WorkspaceView> = {
  admin: "users",
  manager: "projects",
  user: "assigned",
};

const VIEW_ACCESS: Record<UserRole, WorkspaceView[]> = {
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

const EMPTY_TASK: TaskDraft = {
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

const EMPTY_PROJECT: ProjectDraft = {
  name: "",
  key: "",
  type: "Software",
  leadUid: null,
  leadName: "",
  memberUids: [],
};

const EMPTY_GROUP: GroupDraft = {
  name: "",
  defaultRole: "user",
  memberUids: [],
};

const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: "To do",
  "in-progress": "In progress",
  "in-review": "In review",
  done: "Done",
};

const ISSUE_TYPE_LABELS: Record<IssueType, string> = {
  task: "Task",
  story: "Story",
  bug: "Bug",
  epic: "Epic",
};

const ALL_VIEWS = Object.keys(VIEW_LABELS) as WorkspaceView[];

const getErrorMessage = (error: unknown, fallback: string) => {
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

const initialsFor = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

const dateLabel = (timestamp: TaskRecord["createdAt"]) =>
  timestamp ? timestamp.toDate().toLocaleDateString() : "Just now";

const isWorkspaceView = (value: string | null): value is WorkspaceView =>
  value !== null && ALL_VIEWS.includes(value as WorkspaceView);

const DataTable = ({ children }: { children: ReactNode }) => (
  <div className="workspace-table-scroll">
    <table className="workspace-table">{children}</table>
  </div>
);

type TaskEditorProps = {
  draft: TaskDraft;
  members: TaskMember[];
  projects: ProjectRecord[];
  onChange: (draft: TaskDraft) => void;
};

const TaskEditor = ({
  draft,
  members,
  projects,
  onChange,
}: TaskEditorProps) => {
  const update = <K extends keyof TaskDraft>(key: K, value: TaskDraft[K]) =>
    onChange({ ...draft, [key]: value });

  const handleAssigneeChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const member = members.find(
      (candidate) => candidate.uid === event.target.value,
    );
    onChange({
      ...draft,
      assigneeUid: member?.uid ?? null,
      assigneeEmail: member?.email ?? null,
    });
  };

  return (
    <div className="workspace-form-grid">
      <label className="workspace-field workspace-field-wide">
        <span>Summary</span>
        <input
          autoFocus
          maxLength={120}
          value={draft.title}
          onChange={(event) => update("title", event.target.value)}
          placeholder="What needs to be done?"
          required
        />
      </label>
      <label className="workspace-field workspace-field-wide">
        <span>Description</span>
        <textarea
          maxLength={1000}
          rows={4}
          value={draft.description}
          onChange={(event) => update("description", event.target.value)}
          placeholder="Add helpful context for the team"
        />
      </label>
      <label className="workspace-field">
        <span>Project</span>
        <select
          value={draft.projectId ?? ""}
          onChange={(event) => update("projectId", event.target.value || null)}
        >
          <option value="">No project</option>
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name} ({project.key})
            </option>
          ))}
        </select>
      </label>
      <label className="workspace-field">
        <span>Issue type</span>
        <select
          value={draft.issueType}
          onChange={(event) =>
            update("issueType", event.target.value as IssueType)
          }
        >
          {ISSUE_TYPES.map((issueType) => (
            <option key={issueType} value={issueType}>
              {ISSUE_TYPE_LABELS[issueType]}
            </option>
          ))}
        </select>
      </label>
      <label className="workspace-field">
        <span>Status</span>
        <select
          value={draft.status}
          onChange={(event) => update("status", event.target.value as TaskStatus)}
        >
          {TASK_STATUSES.map((status) => (
            <option key={status} value={status}>
              {STATUS_LABELS[status]}
            </option>
          ))}
        </select>
      </label>
      <label className="workspace-field">
        <span>Priority</span>
        <select
          value={draft.priority}
          onChange={(event) =>
            update(
              "priority",
              event.target.value as TaskDraft["priority"],
            )
          }
        >
          {TASK_PRIORITIES.map((priority) => (
            <option key={priority} value={priority}>
              {priority.charAt(0).toUpperCase() + priority.slice(1)}
            </option>
          ))}
        </select>
      </label>
      <label className="workspace-field">
        <span>Assignee</span>
        <select
          value={draft.assigneeUid ?? ""}
          onChange={handleAssigneeChange}
        >
          <option value="">Unassigned</option>
          {members.map((member) => (
            <option key={member.uid} value={member.uid}>
              {member.name || member.email}
            </option>
          ))}
        </select>
      </label>
      <label className="workspace-field">
        <span>Due date</span>
        <input
          type="date"
          value={draft.dueDate ?? ""}
          onChange={(event) => update("dueDate", event.target.value || null)}
        />
      </label>
    </div>
  );
};

const TasklyWorkspace = () => {
  const { user, profile, role, logOut, resetPassword } = useFirebaseAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [members, setMembers] = useState<TaskMember[]>([]);
  const [groups, setGroups] = useState<GroupRecord[]>([]);
  const [auditEntries, setAuditEntries] = useState<AuditLogEntry[]>([]);
  const [notifications, setNotifications] = useState<WorkspaceNotification[]>([]);
  const [sprints, setSprints] = useState<SprintRecord[]>([]);
  const [commentState, setCommentState] = useState<{
    issueId: string;
    comments: IssueComment[];
  } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [taskDraft, setTaskDraft] = useState<TaskDraft>(EMPTY_TASK);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [projectDraft, setProjectDraft] = useState<ProjectDraft>(EMPTY_PROJECT);
  const [groupDraft, setGroupDraft] = useState<GroupDraft>(EMPTY_GROUP);
  const [groupMemberUids, setGroupMemberUids] = useState<string[]>([]);
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    searchParams.get("project"),
  );
  const [projectAccessSelection, setProjectAccessSelection] = useState<{
    projectId: string;
    memberUids: string[];
  } | null>(null);
  const [issueSearch, setIssueSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterType, setFilterType] = useState("all");
  const [commentDraft, setCommentDraft] = useState("");
  const [profileName, setProfileName] = useState<string | null>(null);
  const [profileUsername, setProfileUsername] = useState<string | null>(null);
  const [sprintName, setSprintName] = useState("");
  const [sprintGoal, setSprintGoal] = useState("");
  const [sprintStartDate, setSprintStartDate] = useState("");
  const [sprintEndDate, setSprintEndDate] = useState("");
  const [isTaskDialogOpen, setIsTaskDialogOpen] = useState(false);
  const [isProjectDialogOpen, setIsProjectDialogOpen] = useState(false);
  const [isGroupDialogOpen, setIsGroupDialogOpen] = useState(false);
  const [isSprintDialogOpen, setIsSprintDialogOpen] = useState(false);

  const activeRole = role;
  const viewParam = searchParams.get("view");
  const requestedView = isWorkspaceView(viewParam) ? viewParam : null;
  const view =
    activeRole && requestedView && VIEW_ACCESS[activeRole].includes(requestedView)
      ? requestedView
      : activeRole
        ? DEFAULT_VIEW[activeRole]
        : "assigned";
  const activeProject =
    projects.find((project) => project.id === selectedProjectId) ??
    projects[0] ??
    null;

  const changeView = (nextView: WorkspaceView) => {
    if (!activeRole || !VIEW_ACCESS[activeRole].includes(nextView)) {
      return;
    }
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("view", nextView);
    setSearchParams(nextParams);
  };

  const selectProject = (projectId: string) => {
    setSelectedProjectId(projectId);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("project", projectId);
    nextParams.set("view", activeRole === "user" ? "boards" : "board");
    setSearchParams(nextParams);
  };

  const clearFeedback = () => {
    setErrorMessage("");
    setSuccessMessage("");
  };

  useEffect(() => {
    if (!activeRole || !user) {
      return;
    }

    let active = true;
    const handleError = (error: Error) => {
      if (active) {
        setErrorMessage(getErrorMessage(error, "Unable to load workspace data."));
        setIsLoading(false);
      }
    };

    const unsubscribers = [
      subscribeToTasks(
        user.uid,
        activeRole,
        (nextTasks) => {
          if (active) {
            setTasks(nextTasks);
            setIsLoading(false);
          }
        },
        handleError,
      ),
      subscribeToProjects(user.uid, activeRole, setProjects, handleError),
      subscribeToSprints(setSprints, handleError),
      subscribeToNotifications(user.uid, setNotifications, handleError),
    ];

    if (activeRole === "admin" || activeRole === "manager") {
      void getTaskMembers()
        .then((teamMembers) => {
          if (active) {
            setMembers(teamMembers);
          }
        })
        .catch((error: unknown) =>
          handleError(
            error instanceof Error
              ? error
              : new Error("Unable to load workspace members."),
          ),
        );
    }

    if (activeRole === "admin") {
      unsubscribers.push(
        subscribeToGroups(setGroups, handleError),
        subscribeToAuditLog(setAuditEntries, handleError),
      );
    }

    return () => {
      active = false;
      unsubscribers.forEach((unsubscribe) => unsubscribe());
    };
  }, [activeRole, user]);

  const filteredTasks = useMemo(() => {
    const normalizedSearch = issueSearch.trim().toLowerCase();
    return tasks.filter((task) => {
      const matchesText =
        !normalizedSearch ||
        task.title.toLowerCase().includes(normalizedSearch) ||
        task.description.toLowerCase().includes(normalizedSearch) ||
        task.assigneeEmail?.toLowerCase().includes(normalizedSearch);
      const matchesStatus =
        filterStatus === "all" || task.status === filterStatus;
      const matchesType = filterType === "all" || task.issueType === filterType;
      const matchesProject =
        view !== "board" &&
        view !== "boards" &&
        view !== "backlog" &&
        view !== "timeline" &&
        view !== "reports"
          ? true
          : !activeProject || task.projectId === activeProject.id;
      return matchesText && matchesStatus && matchesType && matchesProject;
    });
  }, [
    activeProject,
    filterStatus,
    filterType,
    issueSearch,
    tasks,
    view,
  ]);

  const assignedTasks = filteredTasks.filter(
    (task) => task.assigneeUid === user?.uid,
  );
  const recentTasks = [...filteredTasks].sort(
    (left, right) =>
      (right.updatedAt?.toMillis() ?? 0) -
      (left.updatedAt?.toMillis() ?? 0),
  );
  const detailTasks = view === "assigned" ? assignedTasks : recentTasks;
  const currentIssue =
    detailTasks.find((task) => task.id === selectedIssueId) ??
    detailTasks[0] ??
    null;
  const currentIssueId = currentIssue?.id ?? null;
  const comments =
    commentState?.issueId === currentIssueId ? commentState.comments : [];

  useEffect(() => {
    if (!currentIssueId) {
      return;
    }
    return subscribeToIssueComments(
      currentIssueId,
      (nextComments) =>
        setCommentState({ issueId: currentIssueId, comments: nextComments }),
      (error) => setErrorMessage(getErrorMessage(error, "Unable to load comments.")),
    );
  }, [currentIssueId]);

  if (!activeRole || !user || isLoading) {
    return (
      <main className="workspace-loading" role="status">
        Loading your Taskly workspace…
      </main>
    );
  }

  const displayName = profile?.name || user.email || "Team member";
  const currentProfileName = profileName ?? profile?.name ?? "";
  const currentProfileUsername = profileUsername ?? profile?.username ?? "";
  const defaultProjectId = activeProject?.id ?? null;
  const unreadNotifications = notifications.filter(
    (notification) => !notification.read,
  );
  const activeSprint = sprints.find(
    (sprint) =>
      sprint.projectId === activeProject?.id && sprint.status === "active",
  );
  const canManageWorkspace = activeRole === "admin" || activeRole === "manager";

  const logAction = async (action: string, target: string) => {
    await writeAuditLog(user.uid, displayName, action, target);
  };

  const handleLogout = async () => {
    clearFeedback();
    try {
      await logOut();
      navigate("/firebase/login", { replace: true });
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Unable to sign out."));
    }
  };

  const openNewIssue = () => {
    clearFeedback();
    setEditingTaskId(null);
    setTaskDraft({ ...EMPTY_TASK, projectId: defaultProjectId });
    setIsTaskDialogOpen(true);
  };

  const openEditIssue = (task: TaskRecord) => {
    clearFeedback();
    setEditingTaskId(task.id);
    setTaskDraft({
      title: task.title,
      description: task.description,
      status: task.status,
      priority: task.priority,
      issueType: task.issueType,
      projectId: task.projectId,
      sprintId: task.sprintId,
      dueDate: task.dueDate,
      assigneeUid: task.assigneeUid,
      assigneeEmail: task.assigneeEmail,
    });
    setIsTaskDialogOpen(true);
  };

  const handleTaskSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearFeedback();
    setIsSaving(true);
    try {
      const normalizedDraft = {
        ...taskDraft,
        title: taskDraft.title.trim(),
        description: taskDraft.description.trim(),
      };
      if (editingTaskId) {
        await updateTask(editingTaskId, normalizedDraft);
        await logAction("Updated issue", normalizedDraft.title);
        setSuccessMessage("Issue updated.");
      } else {
        const createdTaskId = await createTask(normalizedDraft, user.uid);
        await logAction("Created issue", normalizedDraft.title);
        if (
          normalizedDraft.assigneeUid &&
          normalizedDraft.assigneeUid !== user.uid &&
          (activeRole === "admin" || activeRole === "manager")
        ) {
          await createWorkspaceNotification(
            normalizedDraft.assigneeUid,
            user.uid,
            `${displayName} assigned you ${normalizedDraft.title}.`,
            createdTaskId,
          );
        }
        setSuccessMessage("Issue created.");
      }
      setIsTaskDialogOpen(false);
      setTaskDraft(EMPTY_TASK);
      setEditingTaskId(null);
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Unable to save this issue."));
    } finally {
      setIsSaving(false);
    }
  };

  const handleTaskStatusChange = async (
    task: TaskRecord,
    status: TaskStatus,
  ) => {
    clearFeedback();
    try {
      await updateTask(task.id, { status });
      if (status === "done") {
        setSuccessMessage(`${task.title} marked as done.`);
      }
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Unable to update issue status."));
    }
  };

  const handleDeleteTask = async (task: TaskRecord) => {
    if (
      activeRole !== "admin" ||
      !window.confirm(`Permanently delete "${task.title}"?`)
    ) {
      return;
    }
    clearFeedback();
    try {
      await deleteTask(task.id);
      await logAction("Deleted issue", task.title);
      setSelectedIssueId(null);
      setSuccessMessage("Issue deleted.");
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Unable to delete the issue."));
    }
  };

  const handleCommentSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!currentIssue || !commentDraft.trim()) {
      return;
    }
    clearFeedback();
    setIsSaving(true);
    try {
      await createIssueComment(
        currentIssue.id,
        commentDraft,
        user.uid,
        displayName,
      );
      setCommentDraft("");
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Unable to add your comment."));
    }
  };

  const handleProjectSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearFeedback();
    setIsSaving(true);
    try {
      const normalizedKey = projectDraft.key.trim().toUpperCase();
      await createProject(
        {
          ...projectDraft,
          name: projectDraft.name.trim(),
          key: normalizedKey,
        },
        user.uid,
      );
      await logAction("Created project", projectDraft.name.trim());
      setProjectDraft(EMPTY_PROJECT);
      setIsProjectDialogOpen(false);
      setSuccessMessage("Project created.");
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Unable to create the project."));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteProject = async (project: ProjectRecord) => {
    if (
      activeRole !== "admin" ||
      !window.confirm(`Delete the ${project.name} project?`)
    ) {
      return;
    }
    clearFeedback();
    if (tasks.some((task) => task.projectId === project.id)) {
      setErrorMessage(
        "Move or delete this project’s issues before deleting the project.",
      );
      return;
    }
    try {
      await deleteProject(project.id);
      await logAction("Deleted project", project.name);
      setSuccessMessage("Project deleted.");
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Unable to delete the project."));
    }
  };

  const handleGroupSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearFeedback();
    setIsSaving(true);
    try {
      await createGroup({
        ...groupDraft,
        name: groupDraft.name.trim(),
        memberUids: groupMemberUids,
      });
      await logAction("Created group", groupDraft.name.trim());
      setGroupDraft(EMPTY_GROUP);
      setGroupMemberUids([]);
      setIsGroupDialogOpen(false);
      setSuccessMessage("Group created.");
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Unable to create the group."));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteGroup = async (group: GroupRecord) => {
    if (!window.confirm(`Delete the ${group.name} group?`)) {
      return;
    }
    clearFeedback();
    try {
      await deleteGroup(group.id);
      await logAction("Deleted group", group.name);
      setSuccessMessage("Group deleted.");
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Unable to delete the group."));
    }
  };

  const handleRoleChange = async (
    member: TaskMember,
    nextRole: UserRole,
  ) => {
    if (activeRole !== "admin" || member.uid === user.uid) {
      return;
    }
    clearFeedback();
    try {
      await updateUserRoleByEmail(member.email, nextRole);
      await logAction("Changed role", `${member.email} → ${nextRole}`);
      setSuccessMessage(`${member.email} is now ${getRoleLabel(nextRole)}.`);
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Unable to update this role."));
    } finally {
      setIsSaving(false);
    }
  };

  const handleProjectAccessSave = async (
    project: ProjectRecord,
    memberUids: string[],
  ) => {
    const lead = members.find((member) => member.uid === project.leadUid);
    clearFeedback();
    setIsSaving(true);
    try {
      await updateProjectMembers(
        project.id,
        memberUids,
        project.leadUid,
        lead?.name ?? project.leadName,
      );
      await logAction("Updated project access", project.name);
      setProjectAccessSelection(null);
      setSuccessMessage("Project access updated.");
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Unable to update project access."));
    } finally {
      setIsSaving(false);
    }
  };

  const handleSprintSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activeProject) {
      setErrorMessage("Create or select a project before starting a sprint.");
      return;
    }
    if (sprintEndDate < sprintStartDate) {
      setErrorMessage("The sprint end date must be on or after its start date.");
      return;
    }
    clearFeedback();
    setIsSaving(true);
    try {
      const backlogIssues = tasks.filter(
        (task) =>
          task.projectId === activeProject.id &&
          task.status !== "done" &&
          !task.sprintId,
      );
      await createSprint(
        activeProject.id,
        sprintName,
        sprintGoal,
        sprintStartDate,
        sprintEndDate,
        backlogIssues.map((task) => task.id),
      );
      await logAction("Started sprint", sprintName);
      setSprintName("");
      setSprintGoal("");
      setSprintStartDate("");
      setSprintEndDate("");
      setIsSprintDialogOpen(false);
      setSuccessMessage("Sprint started.");
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Unable to start the sprint."));
    } finally {
      setIsSaving(false);
    }
  };

  const handleCompleteSprint = async (sprint: SprintRecord) => {
    if (!window.confirm(`Complete ${sprint.name}?`)) {
      return;
    }
    clearFeedback();
    try {
      await completeSprint(sprint.id);
      await logAction("Completed sprint", sprint.name);
      setSuccessMessage(`${sprint.name} completed.`);
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Unable to complete the sprint."));
    }
  };

  const handleProfileSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearFeedback();
    try {
      await saveProfileDetails(
        user,
        currentProfileName,
        currentProfileUsername,
      );
      setSuccessMessage("Profile saved.");
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Unable to save your profile."));
    }
  };

  const handlePasswordReset = async () => {
    if (!user.email) {
      setErrorMessage("This Firebase account doesn't have an email address.");
      return;
    }
    clearFeedback();
    try {
      await resetPassword(user.email);
      setSuccessMessage("A password reset link has been sent to your email.");
    } catch (error) {
      setErrorMessage(getFirebaseAuthErrorMessage(error, "password-reset"));
    }
  };

  const handleNotificationRead = async (notification: WorkspaceNotification) => {
    if (notification.read) {
      return;
    }
    try {
      await markNotificationRead(notification.id);
    } catch (error) {
      setErrorMessage(
        getErrorMessage(error, "Unable to update this notification."),
      );
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    clearFeedback();
    try {
      await markAllNotificationsRead(
        unreadNotifications.map((notification) => notification.id),
      );
    } catch (error) {
      setErrorMessage(
        getErrorMessage(error, "Unable to mark notifications as read."),
      );
    }
  };

  const renderIssueRows = (items: TaskRecord[]) => (
    <DataTable>
      <thead>
        <tr>
          <th>Key</th>
          <th>Summary</th>
          <th>Assignee</th>
          <th>Status</th>
          <th>Priority</th>
        </tr>
      </thead>
      <tbody>
        {items.map((task) => (
          <tr
            className={currentIssue?.id === task.id ? "is-selected" : ""}
            key={task.id}
            onClick={() => setSelectedIssueId(task.id)}
          >
            <td className="workspace-issue-key">
              {activeProject?.key ?? "TM"}-{task.id.slice(0, 4).toUpperCase()}
            </td>
            <td>
              <button
                className="workspace-table-link"
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  setSelectedIssueId(task.id);
                }}
              >
                {task.title}
              </button>
            </td>
            <td>{task.assigneeEmail ?? "Unassigned"}</td>
            <td>
              <span className={`workspace-status status-${task.status}`}>
                {STATUS_LABELS[task.status]}
              </span>
            </td>
            <td>
              <span className={`workspace-priority priority-${task.priority}`}>
                {task.priority}
              </span>
            </td>
          </tr>
        ))}
        {items.length === 0 && (
          <tr>
            <td colSpan={5} className="workspace-table-empty">
              No issues match this view yet.
            </td>
          </tr>
        )}
      </tbody>
    </DataTable>
  );

  const renderBoard = (items: TaskRecord[]) => (
    <div className="workspace-board">
      {TASK_STATUSES.map((status) => {
        const statusTasks = items.filter((task) => task.status === status);
        return (
          <section className="workspace-board-column" key={status}>
            <header>
              <span className={`workspace-status-dot dot-${status}`} />
              <h2>{STATUS_LABELS[status]}</h2>
              <span className="workspace-count">{statusTasks.length}</span>
            </header>
            {statusTasks.length ? (
              statusTasks.map((task) => (
                <article className="workspace-issue-card" key={task.id}>
                  <div className="workspace-issue-card-top">
                    <span className="workspace-issue-key">
                      {activeProject?.key ?? "TM"}-
                      {task.id.slice(0, 4).toUpperCase()}
                    </span>
                    <span className={`workspace-priority priority-${task.priority}`}>
                      {task.priority}
                    </span>
                  </div>
                  <button
                    className="workspace-card-title"
                    type="button"
                    onClick={() => setSelectedIssueId(task.id)}
                  >
                    {task.title}
                  </button>
                  {task.description && (
                    <p className="workspace-card-description">
                      {task.description}
                    </p>
                  )}
                  <footer>
                    <span>{task.assigneeEmail ?? "Unassigned"}</span>
                    <select
                      aria-label={`Change status for ${task.title}`}
                      value={task.status}
                      disabled={
                        activeRole === "user" &&
                        task.assigneeUid !== user.uid
                      }
                      onChange={(event) =>
                        void handleTaskStatusChange(
                          task,
                          event.target.value as TaskStatus,
                        )
                      }
                    >
                      {TASK_STATUSES.map((availableStatus) => (
                        <option key={availableStatus} value={availableStatus}>
                          {STATUS_LABELS[availableStatus]}
                        </option>
                      ))}
                    </select>
                  </footer>
                </article>
              ))
            ) : (
              <p className="workspace-board-empty">No issues</p>
            )}
          </section>
        );
      })}
    </div>
  );

  const renderIssueDetails = (task: TaskRecord | null) => {
    if (!task) {
      return (
        <div className="workspace-empty">
          Select an issue to see its details and comments.
        </div>
      );
    }
    const canUpdateStatus =
      activeRole !== "user" || task.assigneeUid === user.uid;
    return (
      <section className="workspace-detail-panel">
        <header className="workspace-detail-header">
          <div>
            <span className="workspace-issue-key">
              {activeProject?.key ?? "TM"}-{task.id.slice(0, 4).toUpperCase()}
            </span>
            <h2>{task.title}</h2>
          </div>
          {canManageWorkspace && (
            <button
              className="workspace-button workspace-button-secondary"
              type="button"
              onClick={() => openEditIssue(task)}
            >
              Edit issue
            </button>
          )}
        </header>
        <p className="workspace-detail-description">
          {task.description || "No description has been added."}
        </p>
        <dl className="workspace-detail-facts">
          <div>
            <dt>Status</dt>
            <dd>
              {canUpdateStatus ? (
                <select
                  value={task.status}
                  onChange={(event) =>
                    void handleTaskStatusChange(
                      task,
                      event.target.value as TaskStatus,
                    )
                  }
                >
                  {TASK_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {STATUS_LABELS[status]}
                    </option>
                  ))}
                </select>
              ) : (
                STATUS_LABELS[task.status]
              )}
            </dd>
          </div>
          <div>
            <dt>Assignee</dt>
            <dd>{task.assigneeEmail ?? "Unassigned"}</dd>
          </div>
          <div>
            <dt>Priority</dt>
            <dd>{task.priority}</dd>
          </div>
          <div>
            <dt>Type</dt>
            <dd>{ISSUE_TYPE_LABELS[task.issueType]}</dd>
          </div>
          <div>
            <dt>Reported</dt>
            <dd>{dateLabel(task.createdAt)}</dd>
          </div>
          {task.dueDate && (
            <div>
              <dt>Due date</dt>
              <dd>{task.dueDate}</dd>
            </div>
          )}
        </dl>
        <section className="workspace-comments">
          <h3>Activity and comments</h3>
          {comments.length ? (
            comments.map((comment) => (
              <article className="workspace-comment" key={comment.id}>
                <span className="workspace-avatar">
                  {initialsFor(comment.authorName)}
                </span>
                <div>
                  <strong>{comment.authorName}</strong>
                  <p>{comment.body}</p>
                  <small>
                    {comment.createdAt
                      ? comment.createdAt.toDate().toLocaleString()
                      : "Just now"}
                  </small>
                </div>
              </article>
            ))
          ) : (
            <p className="workspace-muted">No comments yet.</p>
          )}
          <form className="workspace-comment-form" onSubmit={handleCommentSubmit}>
            <input
              aria-label="Add a comment"
              value={commentDraft}
              onChange={(event) => setCommentDraft(event.target.value)}
              placeholder="Add a comment"
              maxLength={1000}
              required
            />
            <button
              className="workspace-button workspace-button-primary"
              type="submit"
            >
              Comment
            </button>
          </form>
          {activeRole === "admin" && (
            <button
              className="workspace-delete-link"
              type="button"
              onClick={() => void handleDeleteTask(task)}
            >
              Delete issue
            </button>
          )}
        </section>
      </section>
    );
  };

  const renderProjects = () => (
    <section className="workspace-panel">
      <div className="workspace-section-heading">
        <div>
          <p className="workspace-eyebrow">PROJECTS</p>
          <h2>{activeRole === "admin" ? "All projects" : "Projects"}</h2>
        </div>
        {canManageWorkspace && (
          <button
            className="workspace-button workspace-button-primary"
            type="button"
            onClick={() => setIsProjectDialogOpen(true)}
          >
            Create project
          </button>
        )}
      </div>
      <DataTable>
        <thead>
          <tr>
            <th>Name</th>
            <th>Key</th>
            <th>Type</th>
            <th>Lead</th>
            <th>Issues</th>
            {activeRole === "admin" && <th />}
          </tr>
        </thead>
        <tbody>
          {projects.map((project) => (
            <tr key={project.id}>
              <td>
                <button
                  className="workspace-table-link"
                  type="button"
                  onClick={() => selectProject(project.id)}
                >
                  {project.name}
                </button>
              </td>
              <td>{project.key}</td>
              <td>{project.type}</td>
              <td>{project.leadName || "No lead"}</td>
              <td>
                {tasks.filter((task) => task.projectId === project.id).length}
              </td>
              {activeRole === "admin" && (
                <td>
                  <button
                    className="workspace-delete-link"
                    type="button"
                    onClick={() => void handleDeleteProject(project)}
                  >
                    Delete
                  </button>
                </td>
              )}
            </tr>
          ))}
          {projects.length === 0 && (
            <tr>
              <td colSpan={activeRole === "admin" ? 6 : 5}>
                <div className="workspace-table-empty">
                  No projects yet. Create a project to organize your issues.
                </div>
              </td>
            </tr>
          )}
        </tbody>
      </DataTable>
    </section>
  );

  const renderUsers = () => (
    <section className="workspace-panel">
      <div className="workspace-section-heading">
        <div>
          <p className="workspace-eyebrow">ADMINISTRATION / USER MANAGEMENT</p>
          <h2>Users</h2>
        </div>
        <button
          className="workspace-button workspace-button-primary"
          type="button"
          onClick={() =>
            void navigator.clipboard
              .writeText(`${window.location.origin}/firebase/signup`)
              .then(() => setSuccessMessage("Signup link copied."))
              .catch((error: unknown) =>
                setErrorMessage(
                  getErrorMessage(error, "Unable to copy the signup link."),
                ),
              )
          }
        >
          Copy signup link
        </button>
      </div>
      <div className="workspace-toolbar">
        <input
          aria-label="Filter users"
          placeholder="Filter by name or email"
          value={issueSearch}
          onChange={(event) => setIssueSearch(event.target.value)}
        />
        <select
          aria-label="Filter users by role"
          value={filterType}
          onChange={(event) => setFilterType(event.target.value)}
        >
          <option value="all">All roles</option>
          <option value="admin">Admin</option>
          <option value="manager">Manager</option>
          <option value="user">User</option>
        </select>
      </div>
      <DataTable>
        <thead>
          <tr>
            <th>User</th>
            <th>Group</th>
            <th>Role</th>
            <th>Account</th>
          </tr>
        </thead>
        <tbody>
          {members
            .filter((member) => {
              const matchesSearch = `${member.name} ${member.email}`
                .toLowerCase()
                .includes(issueSearch.toLowerCase());
              return (
                matchesSearch &&
                (filterType === "all" || member.role === filterType)
              );
            })
            .map((member) => (
              <tr key={member.uid}>
                <td>
                  <span className="workspace-person">
                    <span className="workspace-avatar">
                      {initialsFor(member.name || member.email)}
                    </span>
                    <span>
                      <strong>{member.name || "Unnamed user"}</strong>
                      <small>{member.email}</small>
                    </span>
                  </span>
                </td>
                <td>
                  {groups.find((group) => group.memberUids.includes(member.uid))
                    ?.name ?? "—"}
                </td>
                <td>
                  <select
                    aria-label={`Role for ${member.email}`}
                    value={member.role}
                    disabled={member.uid === user.uid || isSaving}
                    onChange={(event) => {
                      const nextRole = event.target.value as UserRole;
                      void handleRoleChange(member, nextRole);
                    }}
                  >
                    {(["admin", "manager", "user"] as const).map((nextRole) => (
                      <option key={nextRole} value={nextRole}>
                        {getRoleLabel(nextRole)}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  <span className="workspace-account-state">Active</span>
                </td>
              </tr>
            ))}
          {members.length === 0 && (
            <tr>
              <td colSpan={4} className="workspace-table-empty">
                No registered users are available.
              </td>
            </tr>
          )}
        </tbody>
      </DataTable>
    </section>
  );

  const renderGroups = () => (
    <section className="workspace-panel">
      <div className="workspace-section-heading">
        <div>
          <p className="workspace-eyebrow">ADMINISTRATION</p>
          <h2>Groups</h2>
        </div>
        <button
          className="workspace-button workspace-button-primary"
          type="button"
          onClick={() => setIsGroupDialogOpen(true)}
        >
          Create group
        </button>
      </div>
      <DataTable>
        <thead>
          <tr>
            <th>Name</th>
            <th>Members</th>
            <th>Default role</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {groups.map((group) => (
            <tr key={group.id}>
              <td>{group.name}</td>
              <td>{group.memberUids.length}</td>
              <td>{getRoleLabel(group.defaultRole)}</td>
              <td>
                <button
                  className="workspace-delete-link"
                  type="button"
                  onClick={() => void handleDeleteGroup(group)}
                >
                  Delete
                </button>
              </td>
            </tr>
          ))}
          {groups.length === 0 && (
            <tr>
              <td colSpan={4} className="workspace-table-empty">
                No groups yet. Create groups to organize your workspace.
              </td>
            </tr>
          )}
        </tbody>
      </DataTable>
    </section>
  );

  const renderPermissions = () => {
    const permissionRows = [
      ["Manage users and roles", true, false, false],
      ["Create and delete projects", true, true, false],
      ["Assign issues to others", true, true, false],
      ["Edit any issue", true, true, false],
      ["Create and comment on issues", true, true, true],
      ["View sprint reports", true, true, false],
    ] as const;
    return (
      <section className="workspace-panel">
        <div className="workspace-section-heading">
          <div>
            <p className="workspace-eyebrow">ADMINISTRATION</p>
            <h2>Roles and permissions</h2>
          </div>
          <span className="workspace-badge workspace-badge-admin">
            Admin only
          </span>
        </div>
        <DataTable>
          <thead>
            <tr>
              <th>Permission</th>
              <th>Admin</th>
              <th>Manager</th>
              <th>User</th>
            </tr>
          </thead>
          <tbody>
            {permissionRows.map(([name, admin, manager, member]) => (
              <tr key={name}>
                <td>{name}</td>
                {[admin, manager, member].map((allowed, index) => (
                  <td key={`${name}-${index}`}>
                    <span
                      className={
                        allowed
                          ? "workspace-permission-yes"
                          : "workspace-permission-no"
                      }
                      aria-label={allowed ? "Allowed" : "Not allowed"}
                    >
                      {allowed ? "✓" : "—"}
                    </span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </DataTable>
        <p className="workspace-help">
          Role permissions are enforced by Firestore security rules. To change
          access, update a user’s role or deploy revised rules.
        </p>
      </section>
    );
  };

  const renderAudit = () => (
    <section className="workspace-panel">
      <div className="workspace-section-heading">
        <div>
          <p className="workspace-eyebrow">ADMINISTRATION / AUDIT LOG</p>
          <h2>Audit log</h2>
        </div>
      </div>
      <DataTable>
        <thead>
          <tr>
            <th>Time</th>
            <th>User</th>
            <th>Action</th>
            <th>Target</th>
          </tr>
        </thead>
        <tbody>
          {auditEntries.map((entry) => (
            <tr key={entry.id}>
              <td>
                {entry.createdAt
                  ? entry.createdAt.toDate().toLocaleString()
                  : "Just now"}
              </td>
              <td>{entry.actorName}</td>
              <td>{entry.action}</td>
              <td>{entry.target}</td>
            </tr>
          ))}
          {auditEntries.length === 0 && (
            <tr>
              <td colSpan={4} className="workspace-table-empty">
                No activity has been recorded yet.
              </td>
            </tr>
          )}
        </tbody>
      </DataTable>
    </section>
  );

  const renderFilters = () => (
    <section className="workspace-panel">
      <div className="workspace-section-heading">
        <div>
          <p className="workspace-eyebrow">FILTERS</p>
          <h2>Search issues</h2>
        </div>
        <span className="workspace-muted">{filteredTasks.length} results</span>
      </div>
      <div className="workspace-filter-controls">
        <input
          aria-label="Search issues"
          placeholder='project = "TM" AND status != Done'
          value={issueSearch}
          onChange={(event) => setIssueSearch(event.target.value)}
        />
        <select
          aria-label="Filter issues by status"
          value={filterStatus}
          onChange={(event) => setFilterStatus(event.target.value)}
        >
          <option value="all">All statuses</option>
          {TASK_STATUSES.map((status) => (
            <option value={status} key={status}>
              {STATUS_LABELS[status]}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter issues by type"
          value={filterType}
          onChange={(event) => setFilterType(event.target.value)}
        >
          <option value="all">All types</option>
          {ISSUE_TYPES.map((issueType) => (
            <option value={issueType} key={issueType}>
              {ISSUE_TYPE_LABELS[issueType]}
            </option>
          ))}
        </select>
      </div>
      {renderIssueRows(filteredTasks)}
    </section>
  );

  const renderNotifications = () => (
    <section className="workspace-panel">
      <div className="workspace-section-heading">
        <div>
          <p className="workspace-eyebrow">YOUR WORK</p>
          <h2>Notifications</h2>
        </div>
        <button
          className="workspace-button workspace-button-secondary"
          type="button"
          disabled={unreadNotifications.length === 0}
          onClick={() => void handleMarkAllNotificationsRead()}
        >
          Mark all as read
        </button>
      </div>
      <div className="workspace-notification-list">
        {notifications.map((notification) => (
          <button
            className={`workspace-notification ${notification.read ? "" : "is-unread"}`}
            type="button"
            key={notification.id}
            onClick={() => void handleNotificationRead(notification)}
          >
            <span className="workspace-avatar">
              {initialsFor(notification.message)}
            </span>
            <span>{notification.message}</span>
            <small>
              {notification.createdAt
                ? notification.createdAt.toDate().toLocaleString()
                : "Just now"}
            </small>
          </button>
        ))}
        {notifications.length === 0 && (
          <div className="workspace-empty">You’re all caught up.</div>
        )}
      </div>
    </section>
  );

  const renderProfile = () => (
    <section className="workspace-panel workspace-settings-panel">
      <div className="workspace-section-heading">
        <div>
          <p className="workspace-eyebrow">PERSONAL SETTINGS</p>
          <h2>Profile and settings</h2>
        </div>
      </div>
      <form className="workspace-settings-form" onSubmit={handleProfileSubmit}>
        <label className="workspace-field">
          <span>Full name</span>
          <input
            value={currentProfileName}
            onChange={(event) => setProfileName(event.target.value)}
            required
            maxLength={80}
          />
        </label>
        <label className="workspace-field">
          <span>Email</span>
          <input value={user.email ?? ""} readOnly />
        </label>
        <label className="workspace-field">
          <span>Username</span>
          <input
            value={currentProfileUsername}
            onChange={(event) => setProfileUsername(event.target.value)}
            required
            maxLength={40}
          />
        </label>
        <label className="workspace-field">
          <span>Role</span>
          <input value={getRoleLabel(activeRole)} readOnly />
        </label>
        <button
          className="workspace-button workspace-button-primary"
          type="submit"
        >
          Save profile
        </button>
      </form>
      <div className="workspace-settings-options">
        <h3>Email notifications</h3>
        <label>
          <input type="checkbox" defaultChecked /> I’m assigned an issue
        </label>
        <label>
          <input type="checkbox" defaultChecked /> Someone comments on my issue
        </label>
        <label>
          <input type="checkbox" /> A sprint starts
        </label>
      </div>
    </section>
  );

  const renderSecurity = () => (
    <section className="workspace-panel workspace-settings-panel">
      <div className="workspace-section-heading">
        <div>
          <p className="workspace-eyebrow">PERSONAL SETTINGS</p>
          <h2>Security</h2>
        </div>
      </div>
      <p className="workspace-help">
        Reset the password for your Firebase account using the email address on
        your profile.
      </p>
      <button
        className="workspace-button workspace-button-primary"
        type="button"
        onClick={() => void handlePasswordReset()}
      >
        Send password reset link
      </button>
    </section>
  );

  const renderTimeline = () => (
    <section className="workspace-panel">
      <div className="workspace-section-heading">
        <div>
          <p className="workspace-eyebrow">PROJECTS / TIMELINE</p>
          <h2>{activeProject?.name ?? "Project timeline"}</h2>
        </div>
        <button
          className="workspace-button workspace-button-primary"
          type="button"
          disabled={!activeProject || Boolean(activeSprint)}
          onClick={() => setIsSprintDialogOpen(true)}
        >
          {activeSprint ? "Sprint active" : "Start sprint"}
        </button>
      </div>
      <div className="workspace-timeline">
        {filteredTasks.map((task) => (
          <div className="workspace-timeline-row" key={task.id}>
            <span>{task.title}</span>
            <div className="workspace-timeline-track">
              <span
                className={`workspace-timeline-bar status-${task.status}`}
                style={{
                  width: task.dueDate ? "72%" : "42%",
                }}
              >
                {task.dueDate ?? STATUS_LABELS[task.status]}
              </span>
            </div>
          </div>
        ))}
        {filteredTasks.length === 0 && (
          <div className="workspace-empty">
            Add project issues to see them on the timeline.
          </div>
        )}
      </div>
      {activeSprint && (
        <div className="workspace-sprint-banner">
          <div>
            <strong>{activeSprint.name}</strong>
            <span>{activeSprint.goal || "Active sprint"}</span>
          </div>
          <button
            className="workspace-button workspace-button-secondary"
            type="button"
            onClick={() => void handleCompleteSprint(activeSprint)}
          >
            Complete sprint
          </button>
        </div>
      )}
    </section>
  );

  const renderAccess = () => {
    if (!activeProject) {
      return (
        <section className="workspace-panel">
          <h2>Project access</h2>
          <p className="workspace-empty">Create a project to manage access.</p>
        </section>
      );
    }
    const memberUids =
      projectAccessSelection?.projectId === activeProject.id
        ? projectAccessSelection.memberUids
        : activeProject.memberUids;
    const included = new Set([
      ...memberUids,
      ...(activeProject.leadUid ? [activeProject.leadUid] : []),
    ]);
    return (
      <section className="workspace-panel">
        <div className="workspace-section-heading">
          <div>
            <p className="workspace-eyebrow">PROJECT SETTINGS / ACCESS</p>
            <h2>{activeProject.name} access</h2>
          </div>
          <button
            className="workspace-button workspace-button-primary"
            type="button"
            disabled={isSaving}
            onClick={() => void handleProjectAccessSave(activeProject, memberUids)}
          >
            Save access
          </button>
        </div>
        <p className="workspace-help">
          Select teammates who can work on this project. Project data is still
          protected by the global role rules.
        </p>
        <div className="workspace-member-list">
          {members.map((member) => (
            <label key={member.uid}>
              <input
                type="checkbox"
                checked={included.has(member.uid)}
                disabled={member.uid === activeProject.leadUid}
                onChange={(event) => {
                  const nextMembers = new Set(included);
                  if (event.target.checked) {
                    nextMembers.add(member.uid);
                  } else if (member.uid !== activeProject.leadUid) {
                    nextMembers.delete(member.uid);
                  }
                  setProjectAccessSelection({
                    projectId: activeProject.id,
                    memberUids: [...nextMembers],
                  });
                }}
              />
              <span>{member.name || member.email}</span>
              <span className={`workspace-badge workspace-badge-${member.role}`}>
                {getRoleLabel(member.role)}
              </span>
            </label>
          ))}
        </div>
      </section>
    );
  };

  const renderView = () => {
    switch (view) {
      case "users":
        return renderUsers();
      case "groups":
        return renderGroups();
      case "permissions":
        return renderPermissions();
      case "audit":
        return renderAudit();
      case "projects":
        return renderProjects();
      case "timeline":
        return renderTimeline();
      case "backlog":
        return (
          <section className="workspace-panel">
            <div className="workspace-section-heading">
              <div>
                <p className="workspace-eyebrow">PLANNING</p>
                <h2>Backlog</h2>
              </div>
              {canManageWorkspace && (
                <button
                  className="workspace-button workspace-button-primary"
                  type="button"
                  disabled={!activeProject || Boolean(activeSprint)}
                  onClick={() => setIsSprintDialogOpen(true)}
                >
                  Start sprint
                </button>
              )}
            </div>
            <p className="workspace-help">
              {activeProject?.name ?? "Select a project"} ·{" "}
              {filteredTasks.filter((task) => !task.sprintId).length} issues
            </p>
            {renderIssueRows(filteredTasks.filter((task) => !task.sprintId))}
          </section>
        );
      case "board":
      case "boards":
        return (
          <section className="workspace-board-wrap">
            <div className="workspace-section-heading">
              <div>
                <p className="workspace-eyebrow">PROJECT BOARD</p>
                <h2>{activeProject?.name ?? "All issues"}</h2>
              </div>
              {activeSprint && (
                <span className="workspace-sprint-label">
                  {activeSprint.name}
                </span>
              )}
            </div>
            {renderBoard(filteredTasks)}
          </section>
        );
      case "reports": {
        const total = filteredTasks.length;
        const done = filteredTasks.filter((task) => task.status === "done").length;
        const inProgress = filteredTasks.filter(
          (task) => task.status === "in-progress",
        ).length;
        const statusCounts = TASK_STATUSES.map((status) => ({
          status,
          count: filteredTasks.filter((task) => task.status === status).length,
        }));
        const assignees = members.map((member) => ({
          member,
          count: filteredTasks.filter(
            (task) => task.assigneeUid === member.uid,
          ).length,
        }));
        return (
          <section className="workspace-panel">
            <div className="workspace-section-heading">
              <div>
                <p className="workspace-eyebrow">REPORTS</p>
                <h2>Sprint report</h2>
              </div>
              {activeSprint && (
                <button
                  className="workspace-button workspace-button-secondary"
                  type="button"
                  onClick={() => void handleCompleteSprint(activeSprint)}
                >
                  Complete sprint
                </button>
              )}
            </div>
            <div className="workspace-report-metrics">
              <div><span>Total issues</span><strong>{total}</strong></div>
              <div><span>Completed</span><strong>{done}</strong></div>
              <div><span>In progress</span><strong>{inProgress}</strong></div>
            </div>
            <div className="workspace-report-grid">
              <div className="workspace-report-card">
                <h3>Issues by status</h3>
                {statusCounts.map(({ status, count }) => (
                  <div className="workspace-bar-row" key={status}>
                    <span>{STATUS_LABELS[status]}</span>
                    <div className="workspace-bar-track">
                      <span style={{ width: `${total ? (count / total) * 100 : 0}%` }} />
                    </div>
                    <strong>{count}</strong>
                  </div>
                ))}
              </div>
              <div className="workspace-report-card">
                <h3>Points by assignee</h3>
                {assignees.map(({ member, count }) => (
                  <div className="workspace-bar-row" key={member.uid}>
                    <span>{member.name || member.email}</span>
                    <div className="workspace-bar-track">
                      <span style={{ width: `${total ? (count / total) * 100 : 0}%` }} />
                    </div>
                    <strong>{count}</strong>
                  </div>
                ))}
                {assignees.length === 0 && (
                  <p className="workspace-muted">No team members to report.</p>
                )}
              </div>
            </div>
          </section>
        );
      }
      case "assigned":
        return (
          <div className="workspace-split-view">
            <section className="workspace-panel workspace-issue-list-panel">
              <div className="workspace-section-heading">
                <div>
                  <p className="workspace-eyebrow">YOUR WORK</p>
                  <h2>Assigned to me</h2>
                </div>
                <span className="workspace-muted">{assignedTasks.length} issues</span>
              </div>
              {renderIssueRows(assignedTasks)}
            </section>
            {renderIssueDetails(currentIssue)}
          </div>
        );
      case "recent":
        return (
          <section className="workspace-panel">
            <div className="workspace-section-heading">
              <div>
                <p className="workspace-eyebrow">YOUR WORK</p>
                <h2>Recent issues</h2>
              </div>
            </div>
            {renderIssueRows(recentTasks)}
          </section>
        );
      case "filters":
        return renderFilters();
      case "access":
        return renderAccess();
      case "notifications":
        return renderNotifications();
      case "profile":
        return renderProfile();
      case "security":
        return renderSecurity();
    }
  };

  const headings: Record<WorkspaceView, string> = {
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

  const sideGroups =
    activeRole === "admin"
      ? [
          { label: "Administration", items: ["users", "groups", "permissions", "projects", "audit"] as WorkspaceView[] },
          { label: "Planning", items: ["backlog", "board", "reports"] as WorkspaceView[] },
          { label: "Personal settings", items: ["profile", "notifications", "security"] as WorkspaceView[] },
        ]
      : activeRole === "manager"
        ? [
            { label: "Projects", items: ["projects"] as WorkspaceView[] },
            { label: "Planning", items: ["timeline", "backlog", "board", "reports", "access"] as WorkspaceView[] },
            { label: "Your work", items: ["assigned", "filters", "notifications"] as WorkspaceView[] },
            { label: "Personal settings", items: ["profile", "security"] as WorkspaceView[] },
          ]
        : [
            { label: "Your work", items: ["assigned", "recent", "boards"] as WorkspaceView[] },
            { label: "Filters", items: ["filters"] as WorkspaceView[] },
            { label: "Personal settings", items: ["profile", "notifications", "security"] as WorkspaceView[] },
          ];

  return (
    <main className="workspace-app">
      <header className="workspace-topbar">
        <button
          className="workspace-mobile-menu"
          type="button"
          aria-label="Open workspace navigation"
          onClick={() => document.body.classList.toggle("workspace-menu-open")}
        >
          ☰
        </button>
        <button
          className="workspace-brand"
          type="button"
          onClick={() => changeView(DEFAULT_VIEW[activeRole])}
        >
          Taskly
        </button>
        <nav className="workspace-global-nav" aria-label="Main navigation">
          {([
            ["Your work", "assigned"],
            ["Projects", "projects"],
            ["Filters", "filters"],
            ["Dashboards", "reports"],
          ] as const).map(([label, target]) => (
            <button
              className={view === target ? "is-active" : ""}
              key={target}
              type="button"
              onClick={() => changeView(target)}
            >
              {label}
            </button>
          ))}
        </nav>
        <button
          className="workspace-button workspace-button-primary workspace-create-button"
          type="button"
          onClick={openNewIssue}
        >
          Create
        </button>
        <form
          className="workspace-global-search"
          onSubmit={(event) => {
            event.preventDefault();
            changeView("filters");
          }}
        >
          <input
            aria-label="Search Taskly"
            placeholder="Search"
            value={issueSearch}
            onChange={(event) => setIssueSearch(event.target.value)}
          />
        </form>
        <span className={`workspace-badge workspace-badge-${activeRole}`}>
          {getRoleLabel(activeRole)}
        </span>
        <button
          className="workspace-account-button"
          type="button"
          onClick={() => changeView("profile")}
          aria-label={`Profile for ${displayName}`}
        >
          <span className="workspace-avatar">{initialsFor(displayName)}</span>
          <span>{displayName}</span>
        </button>
        <button
          className="workspace-signout"
          type="button"
          onClick={() => void handleLogout()}
        >
          Sign out
        </button>
      </header>

      <div className="workspace-layout">
        <aside className="workspace-sidebar">
          {sideGroups.map((group) => (
            <section key={group.label}>
              <h2>{group.label}</h2>
              {group.items.map((item) => (
                <button
                  className={view === item ? "is-active" : ""}
                  key={item}
                  type="button"
                  onClick={() => {
                    changeView(item);
                    document.body.classList.remove("workspace-menu-open");
                  }}
                >
                  {VIEW_LABELS[item]}
                  {item === "notifications" && unreadNotifications.length > 0 && (
                    <span className="workspace-nav-count">
                      {unreadNotifications.length}
                    </span>
                  )}
                </button>
              ))}
            </section>
          ))}
        </aside>

        <section className="workspace-main">
          <div className="workspace-breadcrumb">
            <span>{headings[view]}</span>
            {activeProject && view !== "projects" && (
              <>
                <span aria-hidden="true">/</span>
                <strong>{activeProject.name}</strong>
              </>
            )}
          </div>
          <header className="workspace-page-heading">
            <div>
              <p className="workspace-eyebrow">
                {activeRole === "admin" ? "ADMINISTRATION" : "TASKLY WORKSPACE"}
              </p>
              <h1>
                {(view === "board" || view === "boards") && activeProject
                  ? activeProject.name
                  : VIEW_LABELS[view]}
              </h1>
              {(view === "board" || view === "boards") && (
                <p className="workspace-page-subtitle">
                  Keep work visible, move issues forward, and stay in sync.
                </p>
              )}
            </div>
            {view !== "users" && view !== "groups" && (
              <div className="workspace-total-card">
                <strong>{filteredTasks.length}</strong>
                <span>issues in workspace</span>
              </div>
            )}
          </header>

          {errorMessage && (
            <p className="workspace-feedback workspace-feedback-error" role="alert">
              {errorMessage}
            </p>
          )}
          {successMessage && (
            <p className="workspace-feedback workspace-feedback-success" role="status">
              {successMessage}
            </p>
          )}
          {renderView()}
          <footer className="workspace-footer">
            <span>Signed in as {profile?.email || user.email}</span>
            <span>Access is enforced by Firebase security rules</span>
          </footer>
        </section>
      </div>

      {isTaskDialogOpen && (
        <div className="workspace-modal-backdrop" role="presentation">
          <section
            className="workspace-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="task-dialog-heading"
          >
            <header className="workspace-modal-header">
              <div>
                <p className="workspace-eyebrow">ISSUE</p>
                <h2 id="task-dialog-heading">
                  {editingTaskId ? "Edit issue" : "Create issue"}
                </h2>
              </div>
              <button
                className="workspace-close-button"
                type="button"
                aria-label="Close dialog"
                onClick={() => setIsTaskDialogOpen(false)}
              >
                ×
              </button>
            </header>
            <form onSubmit={handleTaskSubmit}>
              <TaskEditor
                draft={taskDraft}
                members={members}
                projects={projects}
                onChange={setTaskDraft}
              />
              <div className="workspace-modal-actions">
                <button
                  className="workspace-button workspace-button-secondary"
                  type="button"
                  onClick={() => setIsTaskDialogOpen(false)}
                >
                  Cancel
                </button>
                <button
                  className="workspace-button workspace-button-primary"
                  type="submit"
                  disabled={isSaving}
                >
                  {isSaving
                    ? "Saving..."
                    : editingTaskId
                      ? "Save changes"
                      : "Create"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {isProjectDialogOpen && (
        <div className="workspace-modal-backdrop" role="presentation">
          <section
            className="workspace-modal workspace-modal-small"
            role="dialog"
            aria-modal="true"
            aria-labelledby="project-dialog-heading"
          >
            <header className="workspace-modal-header">
              <h2 id="project-dialog-heading">Create project</h2>
              <button
                className="workspace-close-button"
                type="button"
                aria-label="Close dialog"
                onClick={() => setIsProjectDialogOpen(false)}
              >
                ×
              </button>
            </header>
            <form className="workspace-modal-form" onSubmit={handleProjectSubmit}>
              <label className="workspace-field">
                <span>Name</span>
                <input
                  value={projectDraft.name}
                  onChange={(event) => {
                    const name = event.target.value;
                    setProjectDraft((draft) => ({
                      ...draft,
                      name,
                      key:
                        draft.key ||
                        name
                          .split(/\s+/)
                          .map((part) => part[0])
                          .join("")
                          .slice(0, 5)
                          .toUpperCase(),
                    }));
                  }}
                  required
                />
              </label>
              <label className="workspace-field">
                <span>Key</span>
                <input
                  value={projectDraft.key}
                  onChange={(event) =>
                    setProjectDraft((draft) => ({
                      ...draft,
                      key: event.target.value.toUpperCase(),
                    }))
                  }
                  maxLength={8}
                  required
                />
              </label>
              <label className="workspace-field">
                <span>Project type</span>
                <select
                  value={projectDraft.type}
                  onChange={(event) =>
                    setProjectDraft((draft) => ({
                      ...draft,
                      type: event.target.value,
                    }))
                  }
                >
                  <option>Software</option>
                  <option>Business</option>
                  <option>Operations</option>
                </select>
              </label>
              <label className="workspace-field">
                <span>Project lead</span>
                <select
                  value={projectDraft.leadUid ?? ""}
                  required
                  onChange={(event) => {
                    const lead = members.find(
                      (member) => member.uid === event.target.value,
                    );
                    setProjectDraft((draft) => ({
                      ...draft,
                      leadUid: lead?.uid ?? null,
                      leadName: lead?.name ?? "",
                      memberUids: lead
                        ? [...new Set([...draft.memberUids, lead.uid])]
                        : draft.memberUids,
                    }));
                  }}
                >
                  <option value="">Select a lead</option>
                  {members.map((member) => (
                    <option key={member.uid} value={member.uid}>
                      {member.name || member.email}
                    </option>
                  ))}
                </select>
              </label>
              <div className="workspace-modal-actions">
                <button
                  className="workspace-button workspace-button-secondary"
                  type="button"
                  onClick={() => setIsProjectDialogOpen(false)}
                >
                  Cancel
                </button>
                <button
                  className="workspace-button workspace-button-primary"
                  type="submit"
                  disabled={isSaving}
                >
                  {isSaving ? "Creating..." : "Create"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {isGroupDialogOpen && (
        <div className="workspace-modal-backdrop" role="presentation">
          <section
            className="workspace-modal workspace-modal-small"
            role="dialog"
            aria-modal="true"
            aria-labelledby="group-dialog-heading"
          >
            <header className="workspace-modal-header">
              <h2 id="group-dialog-heading">Create group</h2>
              <button
                className="workspace-close-button"
                type="button"
                aria-label="Close dialog"
                onClick={() => setIsGroupDialogOpen(false)}
              >
                ×
              </button>
            </header>
            <form className="workspace-modal-form" onSubmit={handleGroupSubmit}>
              <label className="workspace-field">
                <span>Group name</span>
                <input
                  value={groupDraft.name}
                  onChange={(event) =>
                    setGroupDraft((draft) => ({
                      ...draft,
                      name: event.target.value,
                    }))
                  }
                  required
                />
              </label>
              <label className="workspace-field">
                <span>Default role</span>
                <select
                  value={groupDraft.defaultRole}
                  onChange={(event) =>
                    setGroupDraft((draft) => ({
                      ...draft,
                      defaultRole: event.target.value as UserRole,
                    }))
                  }
                >
                  {(["admin", "manager", "user"] as const).map((item) => (
                    <option key={item} value={item}>
                      {getRoleLabel(item)}
                    </option>
                  ))}
                </select>
              </label>
              <fieldset className="workspace-group-members">
                <legend>Members</legend>
                {members.map((member) => (
                  <label key={member.uid}>
                    <input
                      type="checkbox"
                      checked={groupMemberUids.includes(member.uid)}
                      onChange={(event) =>
                        setGroupMemberUids((current) =>
                          event.target.checked
                            ? [...new Set([...current, member.uid])]
                            : current.filter((uid) => uid !== member.uid),
                        )
                      }
                    />
                    {member.name || member.email}
                  </label>
                ))}
              </fieldset>
              <div className="workspace-modal-actions">
                <button
                  className="workspace-button workspace-button-secondary"
                  type="button"
                  onClick={() => setIsGroupDialogOpen(false)}
                >
                  Cancel
                </button>
                <button
                  className="workspace-button workspace-button-primary"
                  type="submit"
                  disabled={isSaving}
                >
                  {isSaving ? "Creating..." : "Create"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {isSprintDialogOpen && (
        <div className="workspace-modal-backdrop" role="presentation">
          <section
            className="workspace-modal workspace-modal-small"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sprint-dialog-heading"
          >
            <header className="workspace-modal-header">
              <div>
                <p className="workspace-eyebrow">SPRINT</p>
                <h2 id="sprint-dialog-heading">Start a sprint</h2>
              </div>
              <button
                className="workspace-close-button"
                type="button"
                aria-label="Close dialog"
                onClick={() => setIsSprintDialogOpen(false)}
              >
                ×
              </button>
            </header>
            <form className="workspace-modal-form" onSubmit={handleSprintSubmit}>
              <label className="workspace-field">
                <span>Sprint name</span>
                <input
                  value={sprintName}
                  onChange={(event) => setSprintName(event.target.value)}
                  placeholder="Sprint 1"
                  required
                />
              </label>
              <label className="workspace-field">
                <span>Goal</span>
                <textarea
                  value={sprintGoal}
                  onChange={(event) => setSprintGoal(event.target.value)}
                  rows={3}
                />
              </label>
              <div className="workspace-form-grid">
                <label className="workspace-field">
                  <span>Start date</span>
                  <input
                    type="date"
                    value={sprintStartDate}
                    onChange={(event) => setSprintStartDate(event.target.value)}
                    required
                  />
                </label>
                <label className="workspace-field">
                  <span>End date</span>
                  <input
                    type="date"
                    value={sprintEndDate}
                    onChange={(event) => setSprintEndDate(event.target.value)}
                    required
                  />
                </label>
              </div>
              <div className="workspace-modal-actions">
                <button
                  className="workspace-button workspace-button-secondary"
                  type="button"
                  onClick={() => setIsSprintDialogOpen(false)}
                >
                  Cancel
                </button>
                <button
                  className="workspace-button workspace-button-primary"
                  type="submit"
                  disabled={isSaving}
                >
                  {isSaving ? "Starting..." : "Start sprint"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
};

export default TasklyWorkspace;
