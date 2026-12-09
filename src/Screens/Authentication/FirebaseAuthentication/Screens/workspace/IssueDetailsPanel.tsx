import { useState } from "react";
import type { FormEvent } from "react";
import { useToast } from "../../../../../components/Toast/ToastProvider";
import type { UserRole } from "../../services/authServices";
import {
  getLabelColor,
  PRESET_LABELS,
  STORY_POINT_OPTIONS,
} from "../../services/jiraMetaStorage";
import type { IssueJiraMeta } from "../../services/jiraMetaStorage";
import {
  ISSUE_TYPES,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from "../../services/taskServices";
import type {
  IssueType,
  TaskDraft,
  TaskMember,
  TaskRecord,
  TaskStatus,
} from "../../services/taskServices";
import type { IssueComment, SprintRecord } from "../../services/workspaceServices";
import {
  dateLabel,
  initialsFor,
  ISSUE_TYPE_LABELS,
  ISSUE_TYPE_SYMBOLS,
  STATUS_LABELS,
} from "./workspaceConstants";

type IssueDetailsPanelProps = {
  task: TaskRecord | null;
  allTasks: TaskRecord[];
  members: TaskMember[];
  sprints: SprintRecord[];
  comments: IssueComment[];
  activeRole: UserRole;
  currentUserId: string;
  canManageWorkspace: boolean;
  inDrawer?: boolean;
  getIssueMeta: (taskId: string) => IssueJiraMeta;
  updateIssueMeta: (
    taskId: string,
    updater: (current: IssueJiraMeta) => IssueJiraMeta,
    toastTitle?: string,
  ) => void;
  issueKeyFor: (task: TaskRecord) => string;
  onCloseDrawer?: () => void;
  onEditIssue: (task: TaskRecord) => void;
  onDeleteTask: (task: TaskRecord) => Promise<void>;
  onStatusChange: (task: TaskRecord, status: TaskStatus) => Promise<void>;
  onInlineTaskUpdate: (
    task: TaskRecord,
    changes: Partial<TaskDraft>,
    label: string,
  ) => Promise<void>;
  onAddComment: (task: TaskRecord, body: string) => Promise<void>;
};

export const IssueDetailsPanel = ({
  task,
  allTasks,
  members,
  sprints,
  comments,
  activeRole,
  currentUserId,
  canManageWorkspace,
  inDrawer = false,
  getIssueMeta,
  updateIssueMeta,
  issueKeyFor,
  onCloseDrawer,
  onEditIssue,
  onDeleteTask,
  onStatusChange,
  onInlineTaskUpdate,
  onAddComment,
}: IssueDetailsPanelProps) => {
  const { showToast } = useToast();
  const [inlineEditTitle, setInlineEditTitle] = useState<string | null>(null);
  const [inlineEditDesc, setInlineEditDesc] = useState<string | null>(null);
  const [subtaskDraft, setSubtaskDraft] = useState("");
  const [labelDraft, setLabelDraft] = useState("");
  const [commentDraft, setCommentDraft] = useState("");

  if (!task) {
    return (
      <div className="workspace-empty">
        Select an issue to see its details and comments.
      </div>
    );
  }

  const canUpdateStatus =
    activeRole !== "user" || task.assigneeUid === currentUserId;
  const key = issueKeyFor(task);
  const projectSprints = sprints.filter(
    (sprint) => !task.projectId || sprint.projectId === task.projectId,
  );
  const meta = getIssueMeta(task.id);
  const epics = allTasks.filter(
    (item) =>
      item.issueType === "epic" &&
      item.id !== task.id &&
      (!task.projectId || item.projectId === task.projectId),
  );
  const linkedEpic = meta.epicId
    ? allTasks.find((item) => item.id === meta.epicId)
    : null;
  const doneSubtasks = meta.subtasks.filter((s) => s.done).length;
  const subtaskPct = meta.subtasks.length
    ? Math.round((doneSubtasks / meta.subtasks.length) * 100)
    : 0;

  const addLabel = (rawLabel: string) => {
    const cleaned = rawLabel.trim().toLowerCase();
    if (!cleaned || meta.labels.includes(cleaned)) {
      return;
    }
    updateIssueMeta(
      task.id,
      (current) => ({
        ...current,
        labels: [...current.labels, cleaned],
      }),
      `Label "${cleaned}" added.`,
    );
    setLabelDraft("");
  };

  const handleCommentFormSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!commentDraft.trim()) {
      return;
    }
    const body = commentDraft;
    setCommentDraft("");
    await onAddComment(task, body);
  };

  return (
    <section
      className={`workspace-detail-panel ${
        inDrawer ? "workspace-detail-in-drawer" : ""
      }`}
    >
      <header className="workspace-detail-header">
        <div className="workspace-detail-title-group">
          <div className="workspace-detail-key-row">
            <span
              className={`workspace-type-icon type-${task.issueType}`}
              title={ISSUE_TYPE_LABELS[task.issueType]}
            >
              {ISSUE_TYPE_SYMBOLS[task.issueType]}
            </span>
            <span className="workspace-issue-key">{key}</span>
            <button
              type="button"
              className="workspace-copy-key"
              title="Copy issue key"
              onClick={() => {
                void navigator.clipboard
                  .writeText(key)
                  .then(() =>
                    showToast({
                      title: `Copied ${key}`,
                      variant: "info",
                      durationMs: 2200,
                    }),
                  )
                  .catch(() => {});
              }}
            >
              Copy key
            </button>
          </div>
          {canManageWorkspace && inlineEditTitle !== null ? (
            <form
              className="workspace-inline-edit-form"
              onSubmit={(event) => {
                event.preventDefault();
                const nextTitle = inlineEditTitle.trim();
                if (!nextTitle) {
                  return;
                }
                void onInlineTaskUpdate(
                  task,
                  { title: nextTitle },
                  "Summary updated.",
                );
                setInlineEditTitle(null);
              }}
            >
              <input
                autoFocus
                value={inlineEditTitle}
                onChange={(event) => setInlineEditTitle(event.target.value)}
                maxLength={120}
                required
              />
              <div className="workspace-inline-edit-actions">
                <button
                  className="workspace-button workspace-button-primary"
                  type="submit"
                >
                  Save
                </button>
                <button
                  className="workspace-button workspace-button-secondary"
                  type="button"
                  onClick={() => setInlineEditTitle(null)}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <h2
              className={canManageWorkspace ? "workspace-editable-heading" : ""}
              title={canManageWorkspace ? "Click to edit summary" : undefined}
              onClick={() => {
                if (canManageWorkspace) {
                  setInlineEditTitle(task.title);
                }
              }}
            >
              {task.title}
            </h2>
          )}
        </div>
        <div className="workspace-detail-header-actions">
          {canManageWorkspace && (
            <button
              className="workspace-button workspace-button-secondary"
              type="button"
              onClick={() => onEditIssue(task)}
            >
              Edit issue
            </button>
          )}
          {inDrawer && onCloseDrawer && (
            <button
              className="workspace-modal-close"
              type="button"
              aria-label="Close issue details"
              onClick={onCloseDrawer}
            >
              ×
            </button>
          )}
        </div>
      </header>

      {canManageWorkspace && inlineEditDesc !== null ? (
        <form
          className="workspace-inline-edit-form"
          onSubmit={(event) => {
            event.preventDefault();
            void onInlineTaskUpdate(
              task,
              { description: inlineEditDesc.trim() },
              "Description updated.",
            );
            setInlineEditDesc(null);
          }}
        >
          <textarea
            autoFocus
            rows={4}
            value={inlineEditDesc}
            onChange={(event) => setInlineEditDesc(event.target.value)}
            maxLength={1000}
          />
          <div className="workspace-inline-edit-actions">
            <button
              className="workspace-button workspace-button-primary"
              type="submit"
            >
              Save
            </button>
            <button
              className="workspace-button workspace-button-secondary"
              type="button"
              onClick={() => setInlineEditDesc(null)}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <p
          className={`workspace-detail-description ${
            canManageWorkspace ? "workspace-editable-desc" : ""
          }`}
          title={canManageWorkspace ? "Click to edit description" : undefined}
          onClick={() => {
            if (canManageWorkspace) {
              setInlineEditDesc(task.description);
            }
          }}
        >
          {task.description || "No description has been added. Click to add one."}
        </p>
      )}

      <dl className="workspace-detail-facts">
        <div>
          <dt>Status</dt>
          <dd>
            {canUpdateStatus ? (
              <select
                aria-label="Issue status"
                value={task.status}
                onChange={(event) =>
                  void onStatusChange(task, event.target.value as TaskStatus)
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
          <dd>
            {canManageWorkspace ? (
              <select
                aria-label="Issue assignee"
                value={task.assigneeUid ?? ""}
                onChange={(event) => {
                  const selected = members.find(
                    (member) => member.uid === event.target.value,
                  );
                  void onInlineTaskUpdate(
                    task,
                    {
                      assigneeUid: selected?.uid ?? null,
                      assigneeEmail: selected?.email ?? null,
                    },
                    selected
                      ? `Assigned to ${selected.name || selected.email}.`
                      : "Issue unassigned.",
                  );
                }}
              >
                <option value="">Unassigned</option>
                {members.map((member) => (
                  <option key={member.uid} value={member.uid}>
                    {member.name || member.email}
                  </option>
                ))}
              </select>
            ) : (
              task.assigneeEmail ?? "Unassigned"
            )}
          </dd>
        </div>
        <div>
          <dt>Priority</dt>
          <dd>
            {canManageWorkspace ? (
              <select
                aria-label="Issue priority"
                value={task.priority}
                onChange={(event) =>
                  void onInlineTaskUpdate(
                    task,
                    { priority: event.target.value as TaskRecord["priority"] },
                    `Priority set to ${event.target.value}.`,
                  )
                }
              >
                {TASK_PRIORITIES.map((priority) => (
                  <option key={priority} value={priority}>
                    {priority}
                  </option>
                ))}
              </select>
            ) : (
              task.priority
            )}
          </dd>
        </div>
        <div>
          <dt>Type</dt>
          <dd>
            {canManageWorkspace ? (
              <select
                aria-label="Issue type"
                value={task.issueType}
                onChange={(event) =>
                  void onInlineTaskUpdate(
                    task,
                    { issueType: event.target.value as IssueType },
                    `Type changed to ${
                      ISSUE_TYPE_LABELS[event.target.value as IssueType]
                    }.`,
                  )
                }
              >
                {ISSUE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {ISSUE_TYPE_LABELS[type]}
                  </option>
                ))}
              </select>
            ) : (
              ISSUE_TYPE_LABELS[task.issueType]
            )}
          </dd>
        </div>
        <div>
          <dt>Sprint</dt>
          <dd>
            {canManageWorkspace ? (
              <select
                aria-label="Issue sprint"
                value={task.sprintId ?? ""}
                onChange={(event) =>
                  void onInlineTaskUpdate(
                    task,
                    { sprintId: event.target.value || null },
                    event.target.value ? "Moved to sprint." : "Moved to backlog.",
                  )
                }
              >
                <option value="">Backlog</option>
                {projectSprints.map((sprint) => (
                  <option key={sprint.id} value={sprint.id}>
                    {sprint.name} ({sprint.status})
                  </option>
                ))}
              </select>
            ) : (
              sprints.find((sprint) => sprint.id === task.sprintId)?.name ??
              "Backlog"
            )}
          </dd>
        </div>
        <div>
          <dt>Due date</dt>
          <dd>
            {canManageWorkspace ? (
              <input
                aria-label="Issue due date"
                className="workspace-inline-date"
                type="date"
                value={task.dueDate ?? ""}
                onChange={(event) =>
                  void onInlineTaskUpdate(
                    task,
                    { dueDate: event.target.value || null },
                    event.target.value
                      ? `Due date set to ${event.target.value}.`
                      : "Due date cleared.",
                  )
                }
              />
            ) : (
              task.dueDate ?? "None"
            )}
          </dd>
        </div>
        <div>
          <dt>Story points</dt>
          <dd>
            {canManageWorkspace ? (
              <select
                aria-label="Story points"
                value={meta.storyPoints ?? ""}
                onChange={(event) => {
                  const val = event.target.value
                    ? Number(event.target.value)
                    : null;
                  updateIssueMeta(
                    task.id,
                    (current) => ({ ...current, storyPoints: val }),
                    val !== null
                      ? `Story points set to ${val}.`
                      : "Story points cleared.",
                  );
                }}
              >
                <option value="">Unestimated</option>
                {STORY_POINT_OPTIONS.map((pt) => (
                  <option key={pt} value={pt}>
                    {pt} pts
                  </option>
                ))}
              </select>
            ) : meta.storyPoints !== null ? (
              `${meta.storyPoints} pts`
            ) : (
              "Unestimated"
            )}
          </dd>
        </div>
        <div>
          <dt>Epic link</dt>
          <dd>
            {canManageWorkspace ? (
              <select
                aria-label="Epic link"
                value={meta.epicId ?? ""}
                onChange={(event) => {
                  const nextEpicId = event.target.value || null;
                  const epicTitle =
                    epics.find((e) => e.id === nextEpicId)?.title ?? "";
                  updateIssueMeta(
                    task.id,
                    (current) => ({ ...current, epicId: nextEpicId }),
                    nextEpicId
                      ? `Linked to epic "${epicTitle}".`
                      : "Epic link removed.",
                  );
                }}
              >
                <option value="">None</option>
                {epics.map((epic) => (
                  <option key={epic.id} value={epic.id}>
                    ⚡ {epic.title}
                  </option>
                ))}
              </select>
            ) : linkedEpic ? (
              `⚡ ${linkedEpic.title}`
            ) : (
              "None"
            )}
          </dd>
        </div>
        <div>
          <dt>Reported</dt>
          <dd>{dateLabel(task.createdAt)}</dd>
        </div>
      </dl>

      <section className="workspace-drawer-section">
        <h3>Labels</h3>
        <div className="workspace-card-tags">
          {meta.labels.map((label) => {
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
                {canManageWorkspace && (
                  <button
                    type="button"
                    className="workspace-label-remove"
                    aria-label={`Remove label ${label}`}
                    onClick={() =>
                      updateIssueMeta(
                        task.id,
                        (current) => ({
                          ...current,
                          labels: current.labels.filter((item) => item !== label),
                        }),
                        `Removed label "${label}".`,
                      )
                    }
                  >
                    ×
                  </button>
                )}
              </span>
            );
          })}
          {meta.labels.length === 0 && (
            <span className="workspace-muted">No labels yet.</span>
          )}
        </div>
        {canManageWorkspace && (
          <>
            <form
              className="workspace-label-form"
              onSubmit={(event) => {
                event.preventDefault();
                addLabel(labelDraft);
              }}
            >
              <input
                placeholder="Add label (e.g. frontend)..."
                value={labelDraft}
                onChange={(event) => setLabelDraft(event.target.value)}
                maxLength={24}
              />
              <button
                type="submit"
                className="workspace-button workspace-button-secondary"
                disabled={!labelDraft.trim()}
              >
                Add
              </button>
            </form>
            <div className="workspace-label-suggestions">
              {PRESET_LABELS.filter(
                (preset) => !meta.labels.includes(preset),
              ).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className="workspace-label-suggest-btn"
                  onClick={() => addLabel(preset)}
                >
                  + {preset}
                </button>
              ))}
            </div>
          </>
        )}
      </section>

      <section className="workspace-drawer-section">
        <h3>Subtasks</h3>
        {meta.subtasks.length > 0 && (
          <div className="workspace-subtask-progress-row">
            <div className="workspace-subtask-progress-track">
              <span
                className="workspace-subtask-progress-fill"
                style={{ width: `${subtaskPct}%` }}
              />
            </div>
            <span>
              {doneSubtasks} of {meta.subtasks.length} done ({subtaskPct}%)
            </span>
          </div>
        )}
        <div className="workspace-subtask-list">
          {meta.subtasks.map((sub) => (
            <div
              key={sub.id}
              className={`workspace-subtask-row ${sub.done ? "is-done" : ""}`}
            >
              <input
                type="checkbox"
                checked={sub.done}
                onChange={() => {
                  const nextSubtasks = meta.subtasks.map((item) =>
                    item.id === sub.id ? { ...item, done: !item.done } : item,
                  );
                  const allDone =
                    nextSubtasks.length > 0 &&
                    nextSubtasks.every((item) => item.done);
                  updateIssueMeta(
                    task.id,
                    (current) => ({
                      ...current,
                      subtasks: nextSubtasks,
                    }),
                    allDone ? "All subtasks completed!" : undefined,
                  );
                }}
              />
              <span>{sub.title}</span>
              {canManageWorkspace && (
                <button
                  type="button"
                  className="workspace-subtask-delete"
                  aria-label={`Delete subtask ${sub.title}`}
                  onClick={() =>
                    updateIssueMeta(task.id, (current) => ({
                      ...current,
                      subtasks: current.subtasks.filter(
                        (item) => item.id !== sub.id,
                      ),
                    }))
                  }
                >
                  ×
                </button>
              )}
            </div>
          ))}
          {meta.subtasks.length === 0 && (
            <p className="workspace-muted">No subtasks yet.</p>
          )}
        </div>
        <form
          className="workspace-subtask-form"
          onSubmit={(event) => {
            event.preventDefault();
            const title = subtaskDraft.trim();
            if (!title) {
              return;
            }
            updateIssueMeta(
              task.id,
              (current) => ({
                ...current,
                subtasks: [
                  ...current.subtasks,
                  {
                    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    title,
                    done: false,
                  },
                ],
              }),
              "Subtask added.",
            );
            setSubtaskDraft("");
          }}
        >
          <input
            placeholder="Add a subtask..."
            value={subtaskDraft}
            onChange={(event) => setSubtaskDraft(event.target.value)}
            maxLength={120}
          />
          <button
            type="submit"
            className="workspace-button workspace-button-secondary"
            disabled={!subtaskDraft.trim()}
          >
            Add
          </button>
        </form>
      </section>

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
        <form
          className="workspace-comment-form"
          onSubmit={(event) => void handleCommentFormSubmit(event)}
        >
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
            onClick={() => void onDeleteTask(task)}
          >
            Delete issue
          </button>
        )}
      </section>
    </section>
  );
};
