import type { TaskRecord } from "../../services/taskServices";
import {
  DataTable,
  ISSUE_TYPE_LABELS,
  ISSUE_TYPE_SYMBOLS,
  PRIORITY_SYMBOLS,
  STATUS_LABELS,
} from "./workspaceConstants";

type IssueRowsTableProps = {
  items: TaskRecord[];
  selectedIssueId: string | null;
  issueKeyFor: (task: TaskRecord) => string;
  onSelectIssue: (taskId: string) => void;
};

export const IssueRowsTable = ({
  items,
  selectedIssueId,
  issueKeyFor,
  onSelectIssue,
}: IssueRowsTableProps) => (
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
          className={selectedIssueId === task.id ? "is-selected" : ""}
          key={task.id}
          onClick={() => onSelectIssue(task.id)}
        >
          <td className="workspace-issue-key">
            <span
              className={`workspace-type-icon type-${task.issueType}`}
              title={ISSUE_TYPE_LABELS[task.issueType]}
            >
              {ISSUE_TYPE_SYMBOLS[task.issueType]}
            </span>{" "}
            {issueKeyFor(task)}
          </td>
          <td>
            <button
              className="workspace-table-link"
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onSelectIssue(task.id);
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
              {PRIORITY_SYMBOLS[task.priority]} {task.priority}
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
