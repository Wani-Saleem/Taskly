import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useToast } from "../../../../components/Toast/ToastProvider";
import { useFirebaseAuth } from "../context/firebaseAuthContext";
import {
  getFirebaseAuthErrorMessage,
  updateUserRoleByEmail,
} from "../services/authServices";
import type { UserRole } from "../services/authServices";
import {
  DEFAULT_ISSUE_META,
  loadAllIssueMeta,
  loadBoardViewSettings,
  saveAllIssueMeta,
  saveBoardViewSettings,
} from "../services/jiraMetaStorage";
import type {
  BoardViewSettings,
  IssueJiraMeta,
} from "../services/jiraMetaStorage";
import {
  createTask,
  deleteTask,
  getRoleLabel,
  getTaskMembers,
  subscribeToTasks,
  updateTask,
} from "../services/taskServices";
import type {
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
import { IssueDetailsPanel } from "./workspace/IssueDetailsPanel";
import { IssueRowsTable } from "./workspace/IssueRowsTable";
import {
  DEFAULT_VIEW,
  EMPTY_GROUP,
  EMPTY_PROJECT,
  EMPTY_TASK,
  getErrorMessage,
  HEADINGS,
  initialsFor,
  isWorkspaceView,
  STATUS_LABELS,
  VIEW_ACCESS,
  VIEW_ICONS,
  VIEW_LABELS,
} from "./workspace/workspaceConstants";
import type { WorkspaceView } from "./workspace/workspaceConstants";
import "./TasklyWorkspace.css";

const KanbanBoard = lazy(() =>
  import("./workspace/KanbanBoard").then((m) => ({ default: m.KanbanBoard })),
);
const UsersView = lazy(() =>
  import("./workspace/AdminViews").then((m) => ({ default: m.UsersView })),
);
const GroupsView = lazy(() =>
  import("./workspace/AdminViews").then((m) => ({ default: m.GroupsView })),
);
const PermissionsView = lazy(() =>
  import("./workspace/AdminViews").then((m) => ({ default: m.PermissionsView })),
);
const AuditView = lazy(() =>
  import("./workspace/AdminViews").then((m) => ({ default: m.AuditView })),
);
const ProjectsView = lazy(() =>
  import("./workspace/PlanningViews").then((m) => ({ default: m.ProjectsView })),
);
const TimelineView = lazy(() =>
  import("./workspace/PlanningViews").then((m) => ({ default: m.TimelineView })),
);
const BacklogView = lazy(() =>
  import("./workspace/PlanningViews").then((m) => ({ default: m.BacklogView })),
);
const ReportsView = lazy(() =>
  import("./workspace/PlanningViews").then((m) => ({ default: m.ReportsView })),
);
const AccessView = lazy(() =>
  import("./workspace/PlanningViews").then((m) => ({ default: m.AccessView })),
);
const FiltersView = lazy(() =>
  import("./workspace/PersonalViews").then((m) => ({ default: m.FiltersView })),
);
const NotificationsView = lazy(() =>
  import("./workspace/PersonalViews").then((m) => ({
    default: m.NotificationsView,
  })),
);
const ProfileView = lazy(() =>
  import("./workspace/PersonalViews").then((m) => ({ default: m.ProfileView })),
);
const SecurityView = lazy(() =>
  import("./workspace/PersonalViews").then((m) => ({ default: m.SecurityView })),
);
const TaskDialog = lazy(() =>
  import("./workspace/WorkspaceModals").then((m) => ({ default: m.TaskDialog })),
);
const ProjectDialog = lazy(() =>
  import("./workspace/WorkspaceModals").then((m) => ({
    default: m.ProjectDialog,
  })),
);
const GroupDialog = lazy(() =>
  import("./workspace/WorkspaceModals").then((m) => ({ default: m.GroupDialog })),
);
const SprintDialog = lazy(() =>
  import("./workspace/WorkspaceModals").then((m) => ({
    default: m.SprintDialog,
  })),
);

const TasklyWorkspace = () => {
  const { user, profile, role, logOut, resetPassword } = useFirebaseAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [members, setMembers] = useState<TaskMember[]>([]);
  const [groups, setGroups] = useState<GroupRecord[]>([]);
  const [auditEntries, setAuditEntries] = useState<AuditLogEntry[]>([]);
  const [notifications, setNotifications] = useState<WorkspaceNotification[]>(
    [],
  );
  const [sprints, setSprints] = useState<SprintRecord[]>([]);
  const [commentState, setCommentState] = useState<{
    issueId: string;
    comments: IssueComment[];
  } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [taskDraft, setTaskDraft] = useState<TaskDraft>(EMPTY_TASK);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [projectDraft, setProjectDraft] = useState<ProjectDraft>(EMPTY_PROJECT);
  const [groupDraft, setGroupDraft] = useState<GroupDraft>(EMPTY_GROUP);
  const [groupMemberUids, setGroupMemberUids] = useState<string[]>([]);
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);
  const [drawerIssueId, setDrawerIssueId] = useState<string | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    searchParams.get("project"),
  );
  const [issueSearch, setIssueSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterType, setFilterType] = useState("all");
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [issueMetaMap, setIssueMetaMap] = useState<
    Record<string, IssueJiraMeta>
  >(() => loadAllIssueMeta());
  const [viewSettings, setViewSettings] = useState<BoardViewSettings>(() =>
    loadBoardViewSettings(),
  );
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

  const setErrorMessage = (message: string) => {
    if (message) {
      showToast({ title: message, variant: "error" });
    }
  };

  const setSuccessMessage = (message: string) => {
    if (message) {
      showToast({ title: message, variant: "success" });
    }
  };

  const getIssueMeta = (taskId: string): IssueJiraMeta =>
    issueMetaMap[taskId] ?? DEFAULT_ISSUE_META;

  const updateIssueMeta = (
    taskId: string,
    updater: (current: IssueJiraMeta) => IssueJiraMeta,
    toastTitle?: string,
  ) => {
    setIssueMetaMap((prev) => {
      const current = prev[taskId] ?? DEFAULT_ISSUE_META;
      const nextMap = { ...prev, [taskId]: updater(current) };
      saveAllIssueMeta(nextMap);
      return nextMap;
    });
    if (toastTitle) {
      showToast({ title: toastTitle, variant: "success", durationMs: 2500 });
    }
  };

  const updateViewSettings = (
    updater: (current: BoardViewSettings) => BoardViewSettings,
  ) => {
    setViewSettings((prev) => {
      const next = updater(prev);
      saveBoardViewSettings(next);
      return next;
    });
  };

  useEffect(() => {
    if (!activeRole || !user) {
      return;
    }

    let active = true;
    const handleError = (error: Error) => {
      if (active) {
        showToast({
          title: getErrorMessage(error, "Unable to load workspace data."),
          variant: "error",
        });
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
      getTaskMembers()
        .then((nextMembers) => {
          if (active) {
            setMembers(nextMembers);
          }
        })
        .catch(handleError);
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
  }, [activeRole, user, showToast]);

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
  }, [activeProject, filterStatus, filterType, issueSearch, tasks, view]);

  const assignedTasks = filteredTasks.filter(
    (task) => task.assigneeUid === user?.uid,
  );
  const recentTasks = [...filteredTasks].sort(
    (left, right) =>
      (right.updatedAt?.toMillis() ?? 0) - (left.updatedAt?.toMillis() ?? 0),
  );
  const detailTasks = view === "assigned" ? assignedTasks : recentTasks;
  const drawerIssue = tasks.find((task) => task.id === drawerIssueId) ?? null;
  const currentIssue =
    drawerIssue ??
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
      (error) =>
        showToast({
          title: getErrorMessage(error, "Unable to load comments."),
          variant: "error",
        }),
    );
  }, [currentIssueId, showToast]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDrawerIssueId(null);
        setIsTaskDialogOpen(false);
        setIsProjectDialogOpen(false);
        setIsGroupDialogOpen(false);
        setIsSprintDialogOpen(false);
        setIsNotificationOpen(false);
        return;
      }
      const target = event.target as HTMLElement | null;
      const isTyping =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;
      if (
        !isTyping &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        event.key.toLowerCase() === "c"
      ) {
        event.preventDefault();
        setEditingTaskId(null);
        setTaskDraft({ ...EMPTY_TASK, projectId: activeProject?.id ?? null });
        setIsTaskDialogOpen(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeProject?.id]);

  if (!activeRole || !user || isLoading) {
    return (
      <main className="workspace-loading" role="status">
        Loading your Taskly workspace…
      </main>
    );
  }

  const displayName = profile?.name || user.email || "Team member";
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

  const issueKeyFor = (task: TaskRecord) => {
    const project =
      projects.find((item) => item.id === task.projectId) ?? activeProject;
    return `${project?.key ?? "TM"}-${task.id.slice(0, 4).toUpperCase()}`;
  };

  const openIssueDrawer = (taskId: string) => {
    setSelectedIssueId(taskId);
    setDrawerIssueId(taskId);
  };

  const handleLogout = async () => {
    try {
      await logOut();
      navigate("/firebase/login", { replace: true });
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Unable to sign out."));
    }
  };

  const openNewIssue = () => {
    setEditingTaskId(null);
    setTaskDraft({ ...EMPTY_TASK, projectId: activeProject?.id ?? null });
    setIsTaskDialogOpen(true);
  };

  const openEditIssue = (task: TaskRecord) => {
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
          canManageWorkspace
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
    if (task.status === status) {
      return;
    }
    const previousStatus = task.status;
    try {
      await updateTask(task.id, { status });
      const key = issueKeyFor(task);
      showToast({
        title: `${key} moved to ${STATUS_LABELS[status]}`,
        description: task.title,
        variant: status === "done" ? "success" : "info",
        actionLabel: "Undo",
        onAction: async () => {
          await updateTask(task.id, { status: previousStatus });
          showToast({
            title: `Reverted ${key} to ${STATUS_LABELS[previousStatus]}`,
            variant: "info",
          });
        },
      });
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Unable to update issue status."));
    }
  };

  const handleQuickCreateIssue = async (title: string, status: TaskStatus) => {
    setIsSaving(true);
    try {
      await createTask(
        {
          ...EMPTY_TASK,
          title,
          status,
          projectId: activeProject?.id ?? null,
          sprintId: activeSprint?.id ?? null,
        },
        user.uid,
      );
      await logAction("Created issue", title);
      showToast({
        title: "Issue created",
        description: `${title} added to ${STATUS_LABELS[status]}.`,
        variant: "success",
      });
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Unable to create this issue."));
    } finally {
      setIsSaving(false);
    }
  };

  const handleQuickCreateEpic = async (title: string) => {
    setIsSaving(true);
    try {
      await createTask(
        {
          ...EMPTY_TASK,
          title,
          issueType: "epic",
          status: "todo",
          projectId: activeProject?.id ?? null,
        },
        user.uid,
      );
      showToast({
        title: "Epic created",
        description: title,
        variant: "success",
      });
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Unable to create epic."));
    } finally {
      setIsSaving(false);
    }
  };

  const handleInlineTaskUpdate = async (
    task: TaskRecord,
    changes: Partial<TaskDraft>,
    label: string,
  ) => {
    try {
      await updateTask(task.id, changes);
      showToast({
        title: `${issueKeyFor(task)} updated`,
        description: label,
        variant: "success",
      });
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Unable to update this issue."));
    }
  };

  const handleDeleteTask = async (task: TaskRecord) => {
    if (
      activeRole !== "admin" ||
      !window.confirm(`Permanently delete "${task.title}"?`)
    ) {
      return;
    }
    try {
      await deleteTask(task.id);
      await logAction("Deleted issue", task.title);
      setSelectedIssueId(null);
      setDrawerIssueId(null);
      setSuccessMessage("Issue deleted.");
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Unable to delete the issue."));
    }
  };

  const handleAddComment = async (task: TaskRecord, body: string) => {
    setIsSaving(true);
    try {
      await createIssueComment(task.id, body, user.uid, displayName);
      showToast({
        title: "Comment added",
        description: issueKeyFor(task),
        variant: "success",
      });
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Unable to add your comment."));
    } finally {
      setIsSaving(false);
    }
  };

  const handleProjectSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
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
    try {
      await deleteGroup(group.id);
      await logAction("Deleted group", group.name);
      setSuccessMessage("Group deleted.");
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Unable to delete the group."));
    }
  };

  const handleRoleChange = async (member: TaskMember, nextRole: UserRole) => {
    if (activeRole !== "admin" || member.uid === user.uid) {
      return;
    }
    setIsSaving(true);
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
    setIsSaving(true);
    try {
      await updateProjectMembers(
        project.id,
        memberUids,
        project.leadUid,
        lead?.name ?? project.leadName,
      );
      await logAction("Updated project access", project.name);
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
    try {
      await completeSprint(sprint.id);
      await logAction("Completed sprint", sprint.name);
      setSuccessMessage(`${sprint.name} completed.`);
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Unable to complete the sprint."));
    }
  };

  const handleSaveProfile = async (name: string, username: string) => {
    try {
      await saveProfileDetails(user, name, username);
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

  const renderView = () => {
    switch (view) {
      case "users":
        return (
          <UsersView
            members={members}
            groups={groups}
            currentUserId={user.uid}
            issueSearch={issueSearch}
            filterType={filterType}
            isSaving={isSaving}
            onSearchChange={setIssueSearch}
            onFilterTypeChange={setFilterType}
            onRoleChange={handleRoleChange}
          />
        );
      case "groups":
        return (
          <GroupsView
            groups={groups}
            onOpenCreateGroup={() => setIsGroupDialogOpen(true)}
            onDeleteGroup={handleDeleteGroup}
          />
        );
      case "permissions":
        return <PermissionsView />;
      case "audit":
        return <AuditView auditEntries={auditEntries} />;
      case "projects":
        return (
          <ProjectsView
            activeRole={activeRole}
            canManageWorkspace={canManageWorkspace}
            projects={projects}
            tasks={tasks}
            onOpenCreateProject={() => setIsProjectDialogOpen(true)}
            onSelectProject={selectProject}
            onDeleteProject={handleDeleteProject}
          />
        );
      case "timeline":
        return (
          <TimelineView
            activeProject={activeProject}
            activeSprint={activeSprint}
            filteredTasks={filteredTasks}
            onOpenStartSprint={() => setIsSprintDialogOpen(true)}
            onCompleteSprint={handleCompleteSprint}
          />
        );
      case "backlog":
        return (
          <BacklogView
            activeProject={activeProject}
            activeSprint={activeSprint}
            canManageWorkspace={canManageWorkspace}
            filteredTasks={filteredTasks}
            selectedIssueId={selectedIssueId}
            issueKeyFor={issueKeyFor}
            onOpenStartSprint={() => setIsSprintDialogOpen(true)}
            onCompleteSprint={handleCompleteSprint}
            onOpenIssueDrawer={openIssueDrawer}
          />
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
            <KanbanBoard
              items={filteredTasks}
              allTasks={tasks}
              projects={projects}
              activeProject={activeProject}
              members={members}
              activeRole={activeRole}
              currentUserId={user.uid}
              canManageWorkspace={canManageWorkspace}
              isSaving={isSaving}
              drawerIssueId={drawerIssueId}
              issueSearch={issueSearch}
              filterType={filterType}
              viewSettings={viewSettings}
              getIssueMeta={getIssueMeta}
              issueKeyFor={issueKeyFor}
              onSelectProjectId={(projectId) => {
                setSelectedProjectId(projectId);
                const nextParams = new URLSearchParams(searchParams);
                if (projectId) {
                  nextParams.set("project", projectId);
                } else {
                  nextParams.delete("project");
                }
                setSearchParams(nextParams);
              }}
              onIssueSearchChange={setIssueSearch}
              onFilterTypeChange={setFilterType}
              onUpdateViewSettings={updateViewSettings}
              onOpenIssueDrawer={openIssueDrawer}
              onStatusChange={handleTaskStatusChange}
              onQuickCreateIssue={handleQuickCreateIssue}
              onQuickCreateEpic={handleQuickCreateEpic}
            />
          </section>
        );
      case "reports":
        return (
          <ReportsView
            filteredTasks={filteredTasks}
            members={members}
            activeSprint={activeSprint}
            onCompleteSprint={handleCompleteSprint}
          />
        );
      case "assigned":
        return (
          <div className="workspace-split-view">
            <section className="workspace-panel workspace-issue-list-panel">
              <div className="workspace-section-heading">
                <div>
                  <p className="workspace-eyebrow">YOUR WORK</p>
                  <h2>Assigned to me</h2>
                </div>
                <span className="workspace-muted">
                  {assignedTasks.length} issues
                </span>
              </div>
              <IssueRowsTable
                items={assignedTasks}
                selectedIssueId={currentIssue?.id ?? null}
                issueKeyFor={issueKeyFor}
                onSelectIssue={setSelectedIssueId}
              />
            </section>
            <IssueDetailsPanel
              task={currentIssue}
              allTasks={tasks}
              members={members}
              sprints={sprints}
              comments={comments}
              activeRole={activeRole}
              currentUserId={user.uid}
              canManageWorkspace={canManageWorkspace}
              getIssueMeta={getIssueMeta}
              updateIssueMeta={updateIssueMeta}
              issueKeyFor={issueKeyFor}
              onEditIssue={openEditIssue}
              onDeleteTask={handleDeleteTask}
              onStatusChange={handleTaskStatusChange}
              onInlineTaskUpdate={handleInlineTaskUpdate}
              onAddComment={handleAddComment}
            />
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
            <IssueRowsTable
              items={recentTasks}
              selectedIssueId={selectedIssueId}
              issueKeyFor={issueKeyFor}
              onSelectIssue={openIssueDrawer}
            />
          </section>
        );
      case "filters":
        return (
          <FiltersView
            filteredTasks={filteredTasks}
            issueSearch={issueSearch}
            filterStatus={filterStatus}
            filterType={filterType}
            selectedIssueId={selectedIssueId}
            issueKeyFor={issueKeyFor}
            onSearchChange={setIssueSearch}
            onStatusChange={setFilterStatus}
            onTypeChange={setFilterType}
            onOpenIssueDrawer={openIssueDrawer}
          />
        );
      case "access":
        return (
          <AccessView
            activeProject={activeProject}
            members={members}
            isSaving={isSaving}
            onSaveAccess={handleProjectAccessSave}
          />
        );
      case "notifications":
        return (
          <NotificationsView
            notifications={notifications}
            unreadCount={unreadNotifications.length}
            onMarkRead={handleNotificationRead}
            onMarkAllRead={handleMarkAllNotificationsRead}
          />
        );
      case "profile":
        return (
          <ProfileView
            email={user.email ?? ""}
            initialName={profile?.name ?? ""}
            initialUsername={profile?.username ?? ""}
            activeRole={activeRole}
            onSaveProfile={handleSaveProfile}
          />
        );
      case "security":
        return <SecurityView onPasswordReset={handlePasswordReset} />;
    }
  };

  const sideGroups =
    activeRole === "admin"
      ? [
          {
            label: "Administration",
            items: [
              "users",
              "groups",
              "permissions",
              "projects",
              "audit",
            ] as WorkspaceView[],
          },
          {
            label: "Planning",
            items: ["backlog", "board", "reports"] as WorkspaceView[],
          },
          {
            label: "Personal settings",
            items: ["profile", "notifications", "security"] as WorkspaceView[],
          },
        ]
      : activeRole === "manager"
        ? [
            { label: "Projects", items: ["projects"] as WorkspaceView[] },
            {
              label: "Planning",
              items: [
                "timeline",
                "backlog",
                "board",
                "reports",
                "access",
              ] as WorkspaceView[],
            },
            {
              label: "Your work",
              items: ["assigned", "filters", "notifications"] as WorkspaceView[],
            },
            {
              label: "Personal settings",
              items: ["profile", "security"] as WorkspaceView[],
            },
          ]
        : [
            {
              label: "Your work",
              items: ["assigned", "recent", "boards"] as WorkspaceView[],
            },
            { label: "Filters", items: ["filters"] as WorkspaceView[] },
            {
              label: "Personal settings",
              items: ["profile", "notifications", "security"] as WorkspaceView[],
            },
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
          <span className="workspace-brand-mark" aria-hidden="true">
            T
          </span>
          <span>Taskly</span>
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
        <div className="workspace-bell-wrap">
          <button
            className="workspace-bell-button"
            type="button"
            aria-label="Notifications"
            aria-expanded={isNotificationOpen}
            onClick={() => setIsNotificationOpen((open) => !open)}
          >
            🔔
            {unreadNotifications.length > 0 && (
              <span className="workspace-bell-badge">
                {unreadNotifications.length}
              </span>
            )}
          </button>
          {isNotificationOpen && (
            <div
              className="workspace-bell-popover"
              role="dialog"
              aria-label="Notifications"
            >
              <div className="workspace-bell-popover-head">
                <strong>Notifications</strong>
                <button
                  type="button"
                  disabled={unreadNotifications.length === 0}
                  onClick={() => void handleMarkAllNotificationsRead()}
                >
                  Mark all read
                </button>
              </div>
              <div className="workspace-bell-popover-list">
                {notifications.slice(0, 8).map((notification) => (
                  <button
                    key={notification.id}
                    type="button"
                    className={`workspace-bell-item ${
                      notification.read ? "" : "is-unread"
                    }`}
                    onClick={() => {
                      void handleNotificationRead(notification);
                      setIsNotificationOpen(false);
                      if (notification.taskId) {
                        openIssueDrawer(notification.taskId);
                      } else {
                        changeView("notifications");
                      }
                    }}
                  >
                    <span>{notification.message}</span>
                    <small>
                      {notification.createdAt
                        ? notification.createdAt.toDate().toLocaleDateString()
                        : "Just now"}
                    </small>
                  </button>
                ))}
                {notifications.length === 0 && (
                  <p className="workspace-bell-empty">You’re all caught up.</p>
                )}
              </div>
            </div>
          )}
        </div>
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

      <div
        className={`workspace-layout ${
          isSidebarCollapsed ? "is-sidebar-collapsed" : ""
        }`}
      >
        <aside className="workspace-sidebar">
          <div className="workspace-sidebar-header">
            <div className="workspace-sidebar-project">
              <span className="workspace-project-avatar">
                {(activeProject?.key ?? "TM").slice(0, 2)}
              </span>
              <div className="workspace-sidebar-project-meta">
                <strong>{activeProject?.name ?? "Taskly Space"}</strong>
                <small>{activeProject?.type ?? "Software project"}</small>
              </div>
            </div>
            <button
              type="button"
              className="workspace-sidebar-collapse"
              aria-label={
                isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"
              }
              title={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              onClick={() => setIsSidebarCollapsed((prev) => !prev)}
            >
              {isSidebarCollapsed ? "»" : "«"}
            </button>
          </div>
          {sideGroups.map((group) => (
            <section key={group.label}>
              <h2>{group.label}</h2>
              {group.items.map((item) => {
                const iconMeta = VIEW_ICONS[item];
                return (
                  <button
                    className={`workspace-nav-item ${
                      view === item ? "is-active" : ""
                    }`}
                    key={item}
                    type="button"
                    title={isSidebarCollapsed ? VIEW_LABELS[item] : undefined}
                    onClick={() => {
                      changeView(item);
                      document.body.classList.remove("workspace-menu-open");
                    }}
                  >
                    <span
                      className="workspace-nav-icon"
                      style={{ background: iconMeta.bg, color: iconMeta.color }}
                      aria-hidden="true"
                    >
                      {iconMeta.icon}
                    </span>
                    <span className="workspace-nav-label">
                      {VIEW_LABELS[item]}
                    </span>
                    {item === "notifications" &&
                      unreadNotifications.length > 0 && (
                        <span className="workspace-nav-count">
                          {unreadNotifications.length}
                        </span>
                      )}
                  </button>
                );
              })}
            </section>
          ))}
        </aside>

        <section className="workspace-main">
          <div className="workspace-breadcrumb">
            <span>{HEADINGS[view]}</span>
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

          <Suspense
            fallback={
              <div className="workspace-empty" role="status">
                Loading view…
              </div>
            }
          >
            {renderView()}
          </Suspense>

          <footer className="workspace-footer">
            <span>Signed in as {profile?.email || user.email}</span>
            <span>Press C to create issue · Esc to close</span>
          </footer>
        </section>
      </div>

      {drawerIssue && (
        <div
          className="workspace-drawer-backdrop"
          role="presentation"
          onClick={() => setDrawerIssueId(null)}
        >
          <aside
            className="workspace-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={`Issue ${issueKeyFor(drawerIssue)}`}
            onClick={(event) => event.stopPropagation()}
          >
            <IssueDetailsPanel
              task={drawerIssue}
              allTasks={tasks}
              members={members}
              sprints={sprints}
              comments={comments}
              activeRole={activeRole}
              currentUserId={user.uid}
              canManageWorkspace={canManageWorkspace}
              inDrawer
              getIssueMeta={getIssueMeta}
              updateIssueMeta={updateIssueMeta}
              issueKeyFor={issueKeyFor}
              onCloseDrawer={() => setDrawerIssueId(null)}
              onEditIssue={openEditIssue}
              onDeleteTask={handleDeleteTask}
              onStatusChange={handleTaskStatusChange}
              onInlineTaskUpdate={handleInlineTaskUpdate}
              onAddComment={handleAddComment}
            />
          </aside>
        </div>
      )}

      <Suspense fallback={null}>
        {isTaskDialogOpen && (
          <TaskDialog
            editingTaskId={editingTaskId}
            taskDraft={taskDraft}
            members={members}
            projects={projects}
            isSaving={isSaving}
            onChangeDraft={setTaskDraft}
            onClose={() => setIsTaskDialogOpen(false)}
            onSubmit={handleTaskSubmit}
          />
        )}

        {isProjectDialogOpen && (
          <ProjectDialog
            projectDraft={projectDraft}
            members={members}
            isSaving={isSaving}
            onChangeDraft={setProjectDraft}
            onClose={() => setIsProjectDialogOpen(false)}
            onSubmit={handleProjectSubmit}
          />
        )}

        {isGroupDialogOpen && (
          <GroupDialog
            groupDraft={groupDraft}
            groupMemberUids={groupMemberUids}
            members={members}
            isSaving={isSaving}
            onChangeDraft={setGroupDraft}
            onChangeMemberUids={setGroupMemberUids}
            onClose={() => setIsGroupDialogOpen(false)}
            onSubmit={handleGroupSubmit}
          />
        )}

        {isSprintDialogOpen && (
          <SprintDialog
            sprintName={sprintName}
            sprintGoal={sprintGoal}
            sprintStartDate={sprintStartDate}
            sprintEndDate={sprintEndDate}
            isSaving={isSaving}
            onChangeName={setSprintName}
            onChangeGoal={setSprintGoal}
            onChangeStartDate={setSprintStartDate}
            onChangeEndDate={setSprintEndDate}
            onClose={() => setIsSprintDialogOpen(false)}
            onSubmit={handleSprintSubmit}
          />
        )}
      </Suspense>
    </main>
  );
};

export default TasklyWorkspace;
