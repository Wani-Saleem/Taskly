import { useState } from "react";
import type { UserRole } from "../../services/authServices";
import { getRoleLabel, TASK_STATUSES } from "../../services/taskServices";
import type { TaskMember, TaskRecord } from "../../services/taskServices";
import type { ProjectRecord, SprintRecord } from "../../services/workspaceServices";
import { IssueRowsTable } from "./IssueRowsTable";
import { DataTable, STATUS_LABELS } from "./workspaceConstants";

export const ProjectsView = ({
  activeRole,
  canManageWorkspace,
  projects,
  tasks,
  onOpenCreateProject,
  onSelectProject,
  onDeleteProject,
}: {
  activeRole: UserRole;
  canManageWorkspace: boolean;
  projects: ProjectRecord[];
  tasks: TaskRecord[];
  onOpenCreateProject: () => void;
  onSelectProject: (projectId: string) => void;
  onDeleteProject: (project: ProjectRecord) => Promise<void>;
}) => (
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
          onClick={onOpenCreateProject}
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
                onClick={() => onSelectProject(project.id)}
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
                  onClick={() => void onDeleteProject(project)}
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

export const TimelineView = ({
  activeProject,
  activeSprint,
  filteredTasks,
  onOpenStartSprint,
  onCompleteSprint,
}: {
  activeProject: ProjectRecord | null;
  activeSprint: SprintRecord | undefined;
  filteredTasks: TaskRecord[];
  onOpenStartSprint: () => void;
  onCompleteSprint: (sprint: SprintRecord) => Promise<void>;
}) => (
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
        onClick={onOpenStartSprint}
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
          onClick={() => void onCompleteSprint(activeSprint)}
        >
          Complete sprint
        </button>
      </div>
    )}
  </section>
);

export const BacklogView = ({
  activeProject,
  activeSprint,
  canManageWorkspace,
  filteredTasks,
  selectedIssueId,
  issueKeyFor,
  onOpenStartSprint,
  onCompleteSprint,
  onOpenIssueDrawer,
}: {
  activeProject: ProjectRecord | null;
  activeSprint: SprintRecord | undefined;
  canManageWorkspace: boolean;
  filteredTasks: TaskRecord[];
  selectedIssueId: string | null;
  issueKeyFor: (task: TaskRecord) => string;
  onOpenStartSprint: () => void;
  onCompleteSprint: (sprint: SprintRecord) => Promise<void>;
  onOpenIssueDrawer: (taskId: string) => void;
}) => {
  const activeSprintIssues = activeSprint
    ? filteredTasks.filter((task) => task.sprintId === activeSprint.id)
    : [];
  const backlogIssues = filteredTasks.filter((task) => !task.sprintId);
  return (
    <div className="workspace-backlog-stack">
      {activeSprint && (
        <section className="workspace-panel">
          <div className="workspace-section-heading">
            <div>
              <p className="workspace-eyebrow">ACTIVE SPRINT</p>
              <h2>{activeSprint.name}</h2>
            </div>
            <div className="workspace-backlog-actions">
              <span className="workspace-sprint-label">
                {activeSprint.startDate} → {activeSprint.endDate}
              </span>
              {canManageWorkspace && (
                <button
                  className="workspace-button workspace-button-secondary"
                  type="button"
                  onClick={() => void onCompleteSprint(activeSprint)}
                >
                  Complete sprint
                </button>
              )}
            </div>
          </div>
          {activeSprint.goal && (
            <p className="workspace-help">{activeSprint.goal}</p>
          )}
          <IssueRowsTable
            items={activeSprintIssues}
            selectedIssueId={selectedIssueId}
            issueKeyFor={issueKeyFor}
            onSelectIssue={onOpenIssueDrawer}
          />
        </section>
      )}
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
              onClick={onOpenStartSprint}
            >
              Start sprint
            </button>
          )}
        </div>
        <p className="workspace-help">
          {activeProject?.name ?? "Select a project"} · {backlogIssues.length}{" "}
          issues
        </p>
        <IssueRowsTable
          items={backlogIssues}
          selectedIssueId={selectedIssueId}
          issueKeyFor={issueKeyFor}
          onSelectIssue={onOpenIssueDrawer}
        />
      </section>
    </div>
  );
};

export const ReportsView = ({
  filteredTasks,
  members,
  activeSprint,
  onCompleteSprint,
}: {
  filteredTasks: TaskRecord[];
  members: TaskMember[];
  activeSprint: SprintRecord | undefined;
  onCompleteSprint: (sprint: SprintRecord) => Promise<void>;
}) => {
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
    count: filteredTasks.filter((task) => task.assigneeUid === member.uid)
      .length,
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
            onClick={() => void onCompleteSprint(activeSprint)}
          >
            Complete sprint
          </button>
        )}
      </div>
      <div className="workspace-report-metrics">
        <div>
          <span>Total issues</span>
          <strong>{total}</strong>
        </div>
        <div>
          <span>Completed</span>
          <strong>{done}</strong>
        </div>
        <div>
          <span>In progress</span>
          <strong>{inProgress}</strong>
        </div>
      </div>
      <div className="workspace-report-grid">
        <div className="workspace-report-card">
          <h3>Issues by status</h3>
          {statusCounts.map(({ status, count }) => (
            <div className="workspace-bar-row" key={status}>
              <span>{STATUS_LABELS[status]}</span>
              <div className="workspace-bar-track">
                <span
                  style={{ width: `${total ? (count / total) * 100 : 0}%` }}
                />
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
                <span
                  style={{ width: `${total ? (count / total) * 100 : 0}%` }}
                />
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
};

export const AccessView = ({
  activeProject,
  members,
  isSaving,
  onSaveAccess,
}: {
  activeProject: ProjectRecord | null;
  members: TaskMember[];
  isSaving: boolean;
  onSaveAccess: (project: ProjectRecord, memberUids: string[]) => Promise<void>;
}) => {
  const [projectAccessSelection, setProjectAccessSelection] = useState<{
    projectId: string;
    memberUids: string[];
  } | null>(null);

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
          onClick={() => void onSaveAccess(activeProject, memberUids)}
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
