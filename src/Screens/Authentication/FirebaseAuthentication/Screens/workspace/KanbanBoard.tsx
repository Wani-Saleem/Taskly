import { useState } from "react";
import type { DragEvent, FormEvent } from "react";
import { useToast } from "../../../../../components/Toast/ToastProvider";
import type { UserRole } from "../../services/authServices";
import { getLabelColor } from "../../services/jiraMetaStorage";
import type {
  BoardSwimlaneMode,
  BoardViewSettings,
  CardColorMode,
  IssueJiraMeta,
} from "../../services/jiraMetaStorage";
import { ISSUE_TYPES, TASK_STATUSES } from "../../services/taskServices";
import type {
  TaskMember,
  TaskRecord,
  TaskStatus,
} from "../../services/taskServices";
import type { ProjectRecord } from "../../services/workspaceServices";
import {
  initialsFor,
  ISSUE_TYPE_LABELS,
  ISSUE_TYPE_SYMBOLS,
  isTaskOverdue,
  PRIORITY_SYMBOLS,
  STATUS_LABELS,
} from "./workspaceConstants";

type KanbanBoardProps = {
  items: TaskRecord[];
  allTasks: TaskRecord[];
  projects: ProjectRecord[];
  activeProject: ProjectRecord | null;
  members: TaskMember[];
  activeRole: UserRole;
  currentUserId: string;
  canManageWorkspace: boolean;
  isSaving: boolean;
  drawerIssueId: string | null;
  issueSearch: string;
  filterType: string;
  viewSettings: BoardViewSettings;
  getIssueMeta: (taskId: string) => IssueJiraMeta;
  issueKeyFor: (task: TaskRecord) => string;
  onSelectProjectId: (projectId: string | null) => void;
  onIssueSearchChange: (value: string) => void;
  onFilterTypeChange: (value: string) => void;
  onUpdateViewSettings: (
    updater: (current: BoardViewSettings) => BoardViewSettings,
  ) => void;
  onOpenIssueDrawer: (taskId: string) => void;
  onStatusChange: (task: TaskRecord, status: TaskStatus) => Promise<void>;
  onQuickCreateIssue: (title: string, status: TaskStatus) => Promise<void>;
  onQuickCreateEpic: (title: string) => Promise<void>;
};

export const KanbanBoard = ({
  items,
  allTasks,
  projects,
  activeProject,
  members,
  activeRole,
  currentUserId,
  canManageWorkspace,
  isSaving,
  drawerIssueId,
  issueSearch,
  filterType,
  viewSettings,
  getIssueMeta,
  issueKeyFor,
  onSelectProjectId,
  onIssueSearchChange,
  onFilterTypeChange,
  onUpdateViewSettings,
  onOpenIssueDrawer,
  onStatusChange,
  onQuickCreateIssue,
  onQuickCreateEpic,
}: KanbanBoardProps) => {
  const { showToast } = useToast();
  const [boardOnlyMine, setBoardOnlyMine] = useState(false);
  const [boardHighPriority, setBoardHighPriority] = useState(false);
  const [boardAssigneeUid, setBoardAssigneeUid] = useState<string | null>(null);
  const [boardCompact, setBoardCompact] = useState(false);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<TaskStatus | null>(null);
  const [quickCreateStatus, setQuickCreateStatus] = useState<TaskStatus | null>(
    null,
  );
  const [quickCreateTitle, setQuickCreateTitle] = useState("");
  const [showEpicPanel, setShowEpicPanel] = useState(false);
  const [selectedEpicId, setSelectedEpicId] = useState<string | null>(null);
  const [quickEpicTitle, setQuickEpicTitle] = useState("");
  const [isViewSettingsOpen, setIsViewSettingsOpen] = useState(false);
  const [wipMenuStatus, setWipMenuStatus] = useState<TaskStatus | null>(null);
  const [collapsedSwimlanes, setCollapsedSwimlanes] = useState<
    Record<string, boolean>
  >({});

  const projectEpics = allTasks.filter(
    (task) =>
      task.issueType === "epic" &&
      (!activeProject || task.projectId === activeProject.id),
  );

  const boardItems = items.filter((task) => {
    if (boardOnlyMine && task.assigneeUid !== currentUserId) {
      return false;
    }
    if (boardHighPriority && task.priority !== "high") {
      return false;
    }
    if (boardAssigneeUid === "unassigned" && task.assigneeUid !== null) {
      return false;
    }
    if (
      boardAssigneeUid &&
      boardAssigneeUid !== "unassigned" &&
      task.assigneeUid !== boardAssigneeUid
    ) {
      return false;
    }
    if (selectedEpicId) {
      const meta = getIssueMeta(task.id);
      if (meta.epicId !== selectedEpicId && task.id !== selectedEpicId) {
        return false;
      }
    }
    return true;
  });

  const hasActiveBoardFilter =
    Boolean(issueSearch.trim()) ||
    filterType !== "all" ||
    boardOnlyMine ||
    boardHighPriority ||
    boardAssigneeUid !== null ||
    selectedEpicId !== null;

  const handleCardDragStart = (
    event: DragEvent<HTMLElement>,
    task: TaskRecord,
  ) => {
    event.dataTransfer.setData("text/plain", task.id);
    event.dataTransfer.effectAllowed = "move";
    setDraggedTaskId(task.id);
  };

  const handleColumnDrop = (
    event: DragEvent<HTMLElement>,
    targetStatus: TaskStatus,
  ) => {
    event.preventDefault();
    const droppedId = event.dataTransfer.getData("text/plain") || draggedTaskId;
    setDragOverStatus(null);
    setDraggedTaskId(null);
    if (!droppedId) {
      return;
    }
    const droppedTask = allTasks.find((item) => item.id === droppedId);
    if (!droppedTask) {
      return;
    }
    const canMove =
      activeRole !== "user" || droppedTask.assigneeUid === currentUserId;
    if (!canMove) {
      showToast({
        title: "Permission required",
        description: "Users can only move issues assigned to them.",
        variant: "warning",
      });
      return;
    }
    void onStatusChange(droppedTask, targetStatus);
  };

  const handleQuickCreateSubmit = async (
    event: FormEvent<HTMLFormElement>,
    status: TaskStatus,
  ) => {
    event.preventDefault();
    const title = quickCreateTitle.trim();
    if (!title) {
      return;
    }
    await onQuickCreateIssue(title, status);
    setQuickCreateTitle("");
    setQuickCreateStatus(null);
  };

  const handleEpicSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const title = quickEpicTitle.trim();
    if (!title) {
      return;
    }
    await onQuickCreateEpic(title);
    setQuickEpicTitle("");
  };

  const renderColumns = (laneTasks: TaskRecord[], laneKey: string) => (
    <div className="workspace-board">
      {TASK_STATUSES.map((status) => {
        const statusTasks = laneTasks.filter((task) => task.status === status);
        const isDropTarget = dragOverStatus === status;
        const wipLimit = viewSettings.wipLimits[status];
        const isWipExceeded =
          typeof wipLimit === "number" &&
          wipLimit > 0 &&
          statusTasks.length > wipLimit;
        return (
          <section
            className={`workspace-board-column col-${status} ${
              isDropTarget ? "is-drag-over" : ""
            }`}
            key={`${laneKey}-${status}`}
            onDragOver={(event) => {
              event.preventDefault();
              event.dataTransfer.dropEffect = "move";
              if (dragOverStatus !== status) {
                setDragOverStatus(status);
              }
            }}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node)) {
                setDragOverStatus(null);
              }
            }}
            onDrop={(event) => handleColumnDrop(event, status)}
          >
            <header>
              <span className={`workspace-status-dot dot-${status}`} />
              <h2>{STATUS_LABELS[status]}</h2>
              <div className="workspace-column-header-actions">
                <span
                  className={`workspace-count ${
                    isWipExceeded ? "is-wip-warning" : ""
                  }`}
                  title={
                    wipLimit
                      ? `${statusTasks.length} of max ${wipLimit} WIP`
                      : undefined
                  }
                >
                  {statusTasks.length}
                  {wipLimit ? ` / ${wipLimit}` : ""}
                </span>
                {laneKey === "main" && (
                  <>
                    <button
                      type="button"
                      className="workspace-wip-btn"
                      title="Configure WIP limit"
                      onClick={() =>
                        setWipMenuStatus(wipMenuStatus === status ? null : status)
                      }
                    >
                      •••
                    </button>
                    {wipMenuStatus === status && (
                      <div className="workspace-wip-popover">
                        <strong>WIP limit ({STATUS_LABELS[status]})</strong>
                        <input
                          type="number"
                          min={0}
                          max={50}
                          placeholder="No limit (0)"
                          value={wipLimit ?? 0}
                          onChange={(event) => {
                            const nextLimit = Number(event.target.value);
                            onUpdateViewSettings((prev) => ({
                              ...prev,
                              wipLimits: {
                                ...prev.wipLimits,
                                [status]: nextLimit > 0 ? nextLimit : undefined,
                              },
                            }));
                          }}
                        />
                        <button
                          type="button"
                          className="workspace-button workspace-button-secondary"
                          onClick={() => setWipMenuStatus(null)}
                        >
                          Done
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </header>
            {statusTasks.length ? (
              statusTasks.map((task) => {
                const canMoveTask =
                  activeRole !== "user" || task.assigneeUid === currentUserId;
                const overdue = isTaskOverdue(task);
                const assigneeMember = members.find(
                  (member) => member.uid === task.assigneeUid,
                );
                const assigneeLabel =
                  assigneeMember?.name || task.assigneeEmail || "Unassigned";
                const meta = getIssueMeta(task.id);
                const linkedEpic = meta.epicId
                  ? allTasks.find((item) => item.id === meta.epicId)
                  : null;
                const doneSubtasks = meta.subtasks.filter(
                  (sub) => sub.done,
                ).length;
                const stripeClass =
                  viewSettings.cardColorMode === "priority"
                    ? `stripe-${task.priority}`
                    : viewSettings.cardColorMode === "issueType"
                      ? `stripe-${task.issueType}`
                      : "";
                return (
                  <article
                    className={`workspace-issue-card ${stripeClass} ${
                      draggedTaskId === task.id ? "is-dragging" : ""
                    } ${boardCompact ? "is-compact" : ""} ${
                      drawerIssueId === task.id ? "is-active-card" : ""
                    }`}
                    key={task.id}
                    draggable={canMoveTask}
                    onDragStart={(event) => handleCardDragStart(event, task)}
                    onDragEnd={() => {
                      setDraggedTaskId(null);
                      setDragOverStatus(null);
                    }}
                    onClick={() => onOpenIssueDrawer(task.id)}
                  >
                    <div className="workspace-issue-card-top">
                      <span className="workspace-issue-key-wrap">
                        <span
                          className={`workspace-type-icon type-${task.issueType}`}
                          title={ISSUE_TYPE_LABELS[task.issueType]}
                        >
                          {ISSUE_TYPE_SYMBOLS[task.issueType]}
                        </span>
                        <span className="workspace-issue-key">
                          {issueKeyFor(task)}
                        </span>
                      </span>
                      <span
                        className={`workspace-priority priority-${task.priority}`}
                      >
                        {PRIORITY_SYMBOLS[task.priority]} {task.priority}
                      </span>
                    </div>
                    <button
                      className="workspace-card-title"
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        onOpenIssueDrawer(task.id);
                      }}
                    >
                      {task.title}
                    </button>
                    {!boardCompact &&
                      viewSettings.showDescription &&
                      task.description && (
                        <p className="workspace-card-description">
                          {task.description}
                        </p>
                      )}
                    {((viewSettings.showEpic && linkedEpic) ||
                      (viewSettings.showLabels && meta.labels.length > 0)) && (
                      <div
                        className="workspace-card-tags"
                        onClick={(event) => event.stopPropagation()}
                      >
                        {viewSettings.showEpic && linkedEpic && (
                          <button
                            type="button"
                            className="workspace-epic-tag"
                            title={`Filter by epic: ${linkedEpic.title}`}
                            onClick={() =>
                              setSelectedEpicId(
                                selectedEpicId === linkedEpic.id
                                  ? null
                                  : linkedEpic.id,
                              )
                            }
                          >
                            ⚡ {linkedEpic.title}
                          </button>
                        )}
                        {viewSettings.showLabels &&
                          meta.labels.map((label) => {
                            const palette = getLabelColor(label);
                            return (
                              <span
                                key={label}
                                className="workspace-label-pill"
                                style={{
                                  background: palette.bg,
                                  color: palette.text,
                                  borderColor: palette.border,
                                }}
                              >
                                {label}
                              </span>
                            );
                          })}
                      </div>
                    )}
                    {viewSettings.showDueDate && task.dueDate && (
                      <div className="workspace-card-meta">
                        <span
                          className={`workspace-due-chip ${
                            overdue ? "is-overdue" : ""
                          }`}
                        >
                          {overdue ? "Overdue · " : "Due "}
                          {task.dueDate}
                        </span>
                      </div>
                    )}
                    <footer onClick={(event) => event.stopPropagation()}>
                      <span
                        className="workspace-card-assignee"
                        title={assigneeLabel}
                      >
                        <span className="workspace-avatar workspace-avatar-xs">
                          {task.assigneeUid ? initialsFor(assigneeLabel) : "?"}
                        </span>
                        <span className="workspace-card-assignee-name">
                          {assigneeLabel}
                        </span>
                      </span>
                      <div className="workspace-card-footer-right">
                        {viewSettings.showSubtasks &&
                          meta.subtasks.length > 0 && (
                            <span
                              className={`workspace-subtask-chip ${
                                doneSubtasks === meta.subtasks.length
                                  ? "is-all-done"
                                  : ""
                              }`}
                              title="Subtasks completed"
                            >
                              ☑ {doneSubtasks}/{meta.subtasks.length}
                            </span>
                          )}
                        {viewSettings.showStoryPoints &&
                          meta.storyPoints !== null && (
                            <span
                              className="workspace-points-badge"
                              title="Story points"
                            >
                              {meta.storyPoints}
                            </span>
                          )}
                        <select
                          aria-label={`Change status for ${task.title}`}
                          value={task.status}
                          disabled={!canMoveTask}
                          onChange={(event) =>
                            void onStatusChange(
                              task,
                              event.target.value as TaskStatus,
                            )
                          }
                        >
                          {TASK_STATUSES.map((availableStatus) => (
                            <option
                              key={availableStatus}
                              value={availableStatus}
                            >
                              {STATUS_LABELS[availableStatus]}
                            </option>
                          ))}
                        </select>
                      </div>
                    </footer>
                  </article>
                );
              })
            ) : (
              <p className="workspace-board-empty">
                {isDropTarget ? "Drop issue here" : "No issues"}
              </p>
            )}
            {laneKey === "main" &&
              (quickCreateStatus === status ? (
                <form
                  className="workspace-quick-create-form"
                  onSubmit={(event) => void handleQuickCreateSubmit(event, status)}
                >
                  <input
                    autoFocus
                    placeholder={`Add to ${STATUS_LABELS[status]}...`}
                    value={quickCreateTitle}
                    onChange={(event) => setQuickCreateTitle(event.target.value)}
                    maxLength={120}
                    required
                  />
                  <div className="workspace-quick-create-actions">
                    <button
                      className="workspace-button workspace-button-primary"
                      type="submit"
                      disabled={isSaving || !quickCreateTitle.trim()}
                    >
                      Add
                    </button>
                    <button
                      className="workspace-button workspace-button-secondary"
                      type="button"
                      onClick={() => {
                        setQuickCreateStatus(null);
                        setQuickCreateTitle("");
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  className="workspace-column-add"
                  type="button"
                  onClick={() => {
                    setQuickCreateStatus(status);
                    setQuickCreateTitle("");
                  }}
                >
                  + Create issue
                </button>
              ))}
          </section>
        );
      })}
    </div>
  );

  const buildSwimlanes = (): {
    key: string;
    label: string;
    tasks: TaskRecord[];
  }[] => {
    if (viewSettings.swimlaneMode === "priority") {
      return (["high", "medium", "low"] as const).map((priority) => ({
        key: priority,
        label: `${PRIORITY_SYMBOLS[priority]} ${priority.toUpperCase()} PRIORITY`,
        tasks: boardItems.filter((task) => task.priority === priority),
      }));
    }
    if (viewSettings.swimlaneMode === "issueType") {
      return ISSUE_TYPES.map((type) => ({
        key: type,
        label: `${ISSUE_TYPE_SYMBOLS[type]} ${ISSUE_TYPE_LABELS[type]}`,
        tasks: boardItems.filter((task) => task.issueType === type),
      }));
    }
    if (viewSettings.swimlaneMode === "assignee") {
      const lanes = members.map((member) => ({
        key: member.uid,
        label: `👤 ${member.name || member.email}`,
        tasks: boardItems.filter((task) => task.assigneeUid === member.uid),
      }));
      lanes.push({
        key: "unassigned",
        label: "Unassigned",
        tasks: boardItems.filter((task) => !task.assigneeUid),
      });
      return lanes.filter((lane) => lane.tasks.length > 0);
    }
    if (viewSettings.swimlaneMode === "epic") {
      const lanes = projectEpics.map((epic) => ({
        key: epic.id,
        label: `⚡ ${epic.title}`,
        tasks: boardItems.filter(
          (task) => getIssueMeta(task.id).epicId === epic.id,
        ),
      }));
      lanes.push({
        key: "no-epic",
        label: "Issues without epic",
        tasks: boardItems.filter((task) => !getIssueMeta(task.id).epicId),
      });
      return lanes;
    }
    return [];
  };

  const swimlanes =
    viewSettings.swimlaneMode === "none" ? [] : buildSwimlanes();

  return (
    <>
      <div className="workspace-board-toolbar">
        {projects.length > 0 && (
          <select
            aria-label="Select active project"
            className="workspace-board-project-select"
            value={activeProject?.id ?? ""}
            onChange={(event) => onSelectProjectId(event.target.value || null)}
          >
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.key} · {project.name}
              </option>
            ))}
          </select>
        )}
        <input
          aria-label="Search board"
          className="workspace-board-search"
          placeholder="Search this board"
          value={issueSearch}
          onChange={(event) => onIssueSearchChange(event.target.value)}
        />
        <div
          className="workspace-avatar-stack"
          role="group"
          aria-label="Filter by assignee"
        >
          {members.slice(0, 6).map((member) => {
            const isSelected = boardAssigneeUid === member.uid;
            return (
              <button
                key={member.uid}
                type="button"
                title={`Filter by ${member.name || member.email}`}
                className={`workspace-avatar-filter ${isSelected ? "is-active" : ""}`}
                onClick={() =>
                  setBoardAssigneeUid(isSelected ? null : member.uid)
                }
              >
                {initialsFor(member.name || member.email)}
              </button>
            );
          })}
          <button
            type="button"
            title="Filter unassigned issues"
            className={`workspace-quick-pill ${
              boardAssigneeUid === "unassigned" ? "is-active" : ""
            }`}
            onClick={() =>
              setBoardAssigneeUid(
                boardAssigneeUid === "unassigned" ? null : "unassigned",
              )
            }
          >
            Unassigned
          </button>
        </div>
        <button
          type="button"
          className={`workspace-quick-pill ${boardOnlyMine ? "is-active" : ""}`}
          onClick={() => setBoardOnlyMine((current) => !current)}
        >
          Only my issues
        </button>
        <button
          type="button"
          className={`workspace-quick-pill ${boardHighPriority ? "is-active" : ""}`}
          onClick={() => setBoardHighPriority((current) => !current)}
        >
          High priority
        </button>
        <select
          aria-label="Filter by issue type"
          value={filterType}
          onChange={(event) => onFilterTypeChange(event.target.value)}
        >
          <option value="all">All types</option>
          {ISSUE_TYPES.map((type) => (
            <option key={type} value={type}>
              {ISSUE_TYPE_LABELS[type]}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={`workspace-quick-pill ${showEpicPanel ? "is-active" : ""}`}
          onClick={() => setShowEpicPanel((current) => !current)}
        >
          ⚡ Epics ({projectEpics.length})
        </button>
        <select
          aria-label="Group by swimlane"
          value={viewSettings.swimlaneMode}
          onChange={(event) =>
            onUpdateViewSettings((prev) => ({
              ...prev,
              swimlaneMode: event.target.value as BoardSwimlaneMode,
            }))
          }
        >
          <option value="none">Group: None</option>
          <option value="priority">Group: Priority</option>
          <option value="assignee">Group: Assignee</option>
          <option value="issueType">Group: Type</option>
          <option value="epic">Group: Epic</option>
        </select>
        <button
          type="button"
          className={`workspace-quick-pill ${boardCompact ? "is-active" : ""}`}
          onClick={() => setBoardCompact((current) => !current)}
        >
          {boardCompact ? "Detailed cards" : "Compact cards"}
        </button>
        <div className="workspace-view-settings-wrap">
          <button
            type="button"
            className={`workspace-quick-pill ${isViewSettingsOpen ? "is-active" : ""}`}
            onClick={() => setIsViewSettingsOpen((open) => !open)}
          >
            ⚙ View settings
          </button>
          {isViewSettingsOpen && (
            <div
              className="workspace-view-settings-popover"
              role="dialog"
              aria-label="Board view settings"
            >
              <div>
                <h4>Card colors</h4>
                <select
                  aria-label="Card color mode"
                  value={viewSettings.cardColorMode}
                  onChange={(event) =>
                    onUpdateViewSettings((prev) => ({
                      ...prev,
                      cardColorMode: event.target.value as CardColorMode,
                    }))
                  }
                >
                  <option value="priority">By priority</option>
                  <option value="issueType">By issue type</option>
                  <option value="none">None</option>
                </select>
              </div>
              <div>
                <h4>Fields on cards</h4>
                {(
                  [
                    ["showEpic", "Epic lozenge"],
                    ["showLabels", "Labels"],
                    ["showStoryPoints", "Story points"],
                    ["showSubtasks", "Subtasks progress"],
                    ["showDueDate", "Due date"],
                    ["showDescription", "Description"],
                  ] as const
                ).map(([fieldKey, fieldLabel]) => (
                  <label
                    className="workspace-view-settings-toggle"
                    key={fieldKey}
                  >
                    <span>{fieldLabel}</span>
                    <input
                      type="checkbox"
                      checked={viewSettings[fieldKey]}
                      onChange={(event) =>
                        onUpdateViewSettings((prev) => ({
                          ...prev,
                          [fieldKey]: event.target.checked,
                        }))
                      }
                    />
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>
        {hasActiveBoardFilter && (
          <button
            type="button"
            className="workspace-clear-filters"
            onClick={() => {
              onIssueSearchChange("");
              onFilterTypeChange("all");
              setBoardOnlyMine(false);
              setBoardHighPriority(false);
              setBoardAssigneeUid(null);
              setSelectedEpicId(null);
            }}
          >
            Clear filters
          </button>
        )}
      </div>

      <div
        className={`workspace-board-shell ${
          showEpicPanel ? "has-epic-panel" : ""
        }`}
      >
        {showEpicPanel && (
          <aside className="workspace-epic-panel" aria-label="Epics">
            <div className="workspace-epic-panel-head">
              <h3>⚡ Epics</h3>
              {selectedEpicId && (
                <button
                  type="button"
                  className="workspace-clear-filters"
                  onClick={() => setSelectedEpicId(null)}
                >
                  All
                </button>
              )}
            </div>
            <div className="workspace-epic-list">
              {projectEpics.map((epic) => {
                const linked = allTasks.filter(
                  (task) => getIssueMeta(task.id).epicId === epic.id,
                );
                const doneCount = linked.filter(
                  (task) => task.status === "done",
                ).length;
                const pct = linked.length
                  ? Math.round((doneCount / linked.length) * 100)
                  : 0;
                return (
                  <button
                    key={epic.id}
                    type="button"
                    className={`workspace-epic-item ${
                      selectedEpicId === epic.id ? "is-active" : ""
                    }`}
                    onClick={() =>
                      setSelectedEpicId(
                        selectedEpicId === epic.id ? null : epic.id,
                      )
                    }
                  >
                    <div className="workspace-epic-item-top">
                      <span>{epic.title}</span>
                      <small>
                        {doneCount}/{linked.length}
                      </small>
                    </div>
                    <div className="workspace-epic-progress-track">
                      <span
                        className="workspace-epic-progress-fill"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </button>
                );
              })}
              {projectEpics.length === 0 && (
                <p className="workspace-muted">
                  No epics yet. Create an epic below.
                </p>
              )}
            </div>
            {canManageWorkspace && (
              <form
                className="workspace-quick-create-form"
                onSubmit={(event) => void handleEpicSubmit(event)}
              >
                <input
                  placeholder="New epic name..."
                  value={quickEpicTitle}
                  onChange={(event) => setQuickEpicTitle(event.target.value)}
                  maxLength={120}
                />
                <button
                  type="submit"
                  className="workspace-button workspace-button-primary"
                  disabled={isSaving || !quickEpicTitle.trim()}
                >
                  Add epic
                </button>
              </form>
            )}
          </aside>
        )}

        <div>
          {viewSettings.swimlaneMode === "none" ? (
            renderColumns(boardItems, "main")
          ) : (
            <div className="workspace-swimlane-list">
              {swimlanes.map((lane) => {
                const isCollapsed = Boolean(collapsedSwimlanes[lane.key]);
                return (
                  <section className="workspace-swimlane" key={lane.key}>
                    <button
                      type="button"
                      className="workspace-swimlane-header"
                      onClick={() =>
                        setCollapsedSwimlanes((prev) => ({
                          ...prev,
                          [lane.key]: !prev[lane.key],
                        }))
                      }
                    >
                      <span>{isCollapsed ? "▸" : "▾"}</span>
                      <span>{lane.label}</span>
                      <span className="workspace-count">{lane.tasks.length}</span>
                    </button>
                    {!isCollapsed && (
                      <div className="workspace-swimlane-body">
                        {renderColumns(lane.tasks, lane.key)}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
};
