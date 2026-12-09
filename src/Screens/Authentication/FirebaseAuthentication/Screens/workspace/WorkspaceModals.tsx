import type { ChangeEvent, FormEvent } from "react";
import type { UserRole } from "../../services/authServices";
import {
  getRoleLabel,
  ISSUE_TYPES,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from "../../services/taskServices";
import type {
  IssueType,
  TaskDraft,
  TaskMember,
  TaskStatus,
} from "../../services/taskServices";
import type { GroupDraft, ProjectDraft, ProjectRecord } from "../../services/workspaceServices";
import { ISSUE_TYPE_LABELS, STATUS_LABELS } from "./workspaceConstants";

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
              event.target.value as (typeof TASK_PRIORITIES)[number],
            )
          }
        >
          {TASK_PRIORITIES.map((priority) => (
            <option key={priority} value={priority}>
              {priority}
            </option>
          ))}
        </select>
      </label>
      <label className="workspace-field">
        <span>Assignee</span>
        <select value={draft.assigneeUid ?? ""} onChange={handleAssigneeChange}>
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

export const TaskDialog = ({
  editingTaskId,
  taskDraft,
  members,
  projects,
  isSaving,
  onChangeDraft,
  onClose,
  onSubmit,
}: {
  editingTaskId: string | null;
  taskDraft: TaskDraft;
  members: TaskMember[];
  projects: ProjectRecord[];
  isSaving: boolean;
  onChangeDraft: (draft: TaskDraft) => void;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>;
}) => (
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
          onClick={onClose}
        >
          ×
        </button>
      </header>
      <form onSubmit={(event) => void onSubmit(event)}>
        <TaskEditor
          draft={taskDraft}
          members={members}
          projects={projects}
          onChange={onChangeDraft}
        />
        <div className="workspace-modal-actions">
          <button
            className="workspace-button workspace-button-secondary"
            type="button"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            className="workspace-button workspace-button-primary"
            type="submit"
            disabled={isSaving}
          >
            {isSaving ? "Saving..." : editingTaskId ? "Save changes" : "Create"}
          </button>
        </div>
      </form>
    </section>
  </div>
);

export const ProjectDialog = ({
  projectDraft,
  members,
  isSaving,
  onChangeDraft,
  onClose,
  onSubmit,
}: {
  projectDraft: ProjectDraft;
  members: TaskMember[];
  isSaving: boolean;
  onChangeDraft: (
    updater: ProjectDraft | ((draft: ProjectDraft) => ProjectDraft),
  ) => void;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>;
}) => (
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
          onClick={onClose}
        >
          ×
        </button>
      </header>
      <form
        className="workspace-modal-form"
        onSubmit={(event) => void onSubmit(event)}
      >
        <label className="workspace-field">
          <span>Name</span>
          <input
            value={projectDraft.name}
            onChange={(event) => {
              const name = event.target.value;
              onChangeDraft((draft) => ({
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
              onChangeDraft((draft) => ({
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
              onChangeDraft((draft) => ({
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
              onChangeDraft((draft) => ({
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
            onClick={onClose}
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
);

export const GroupDialog = ({
  groupDraft,
  groupMemberUids,
  members,
  isSaving,
  onChangeDraft,
  onChangeMemberUids,
  onClose,
  onSubmit,
}: {
  groupDraft: GroupDraft;
  groupMemberUids: string[];
  members: TaskMember[];
  isSaving: boolean;
  onChangeDraft: (
    updater: GroupDraft | ((draft: GroupDraft) => GroupDraft),
  ) => void;
  onChangeMemberUids: (updater: (current: string[]) => string[]) => void;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>;
}) => (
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
          onClick={onClose}
        >
          ×
        </button>
      </header>
      <form
        className="workspace-modal-form"
        onSubmit={(event) => void onSubmit(event)}
      >
        <label className="workspace-field">
          <span>Group name</span>
          <input
            value={groupDraft.name}
            onChange={(event) =>
              onChangeDraft((draft) => ({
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
              onChangeDraft((draft) => ({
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
                  onChangeMemberUids((current) =>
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
            onClick={onClose}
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
);

export const SprintDialog = ({
  sprintName,
  sprintGoal,
  sprintStartDate,
  sprintEndDate,
  isSaving,
  onChangeName,
  onChangeGoal,
  onChangeStartDate,
  onChangeEndDate,
  onClose,
  onSubmit,
}: {
  sprintName: string;
  sprintGoal: string;
  sprintStartDate: string;
  sprintEndDate: string;
  isSaving: boolean;
  onChangeName: (value: string) => void;
  onChangeGoal: (value: string) => void;
  onChangeStartDate: (value: string) => void;
  onChangeEndDate: (value: string) => void;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>;
}) => (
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
          onClick={onClose}
        >
          ×
        </button>
      </header>
      <form
        className="workspace-modal-form"
        onSubmit={(event) => void onSubmit(event)}
      >
        <label className="workspace-field">
          <span>Sprint name</span>
          <input
            value={sprintName}
            onChange={(event) => onChangeName(event.target.value)}
            placeholder="Sprint 1"
            required
          />
        </label>
        <label className="workspace-field">
          <span>Goal</span>
          <textarea
            value={sprintGoal}
            onChange={(event) => onChangeGoal(event.target.value)}
            rows={3}
          />
        </label>
        <div className="workspace-form-grid">
          <label className="workspace-field">
            <span>Start date</span>
            <input
              type="date"
              value={sprintStartDate}
              onChange={(event) => onChangeStartDate(event.target.value)}
              required
            />
          </label>
          <label className="workspace-field">
            <span>End date</span>
            <input
              type="date"
              value={sprintEndDate}
              onChange={(event) => onChangeEndDate(event.target.value)}
              required
            />
          </label>
        </div>
        <div className="workspace-modal-actions">
          <button
            className="workspace-button workspace-button-secondary"
            type="button"
            onClick={onClose}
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
);
