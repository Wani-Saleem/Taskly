import { useState } from "react";
import type { FormEvent } from "react";
import type { UserRole } from "../../services/authServices";
import {
  getRoleLabel,
  ISSUE_TYPES,
  TASK_STATUSES,
} from "../../services/taskServices";
import type { TaskRecord } from "../../services/taskServices";
import type { WorkspaceNotification } from "../../services/workspaceServices";
import { IssueRowsTable } from "./IssueRowsTable";
import {
  initialsFor,
  ISSUE_TYPE_LABELS,
  STATUS_LABELS,
} from "./workspaceConstants";

export const FiltersView = ({
  filteredTasks,
  issueSearch,
  filterStatus,
  filterType,
  selectedIssueId,
  issueKeyFor,
  onSearchChange,
  onStatusChange,
  onTypeChange,
  onOpenIssueDrawer,
}: {
  filteredTasks: TaskRecord[];
  issueSearch: string;
  filterStatus: string;
  filterType: string;
  selectedIssueId: string | null;
  issueKeyFor: (task: TaskRecord) => string;
  onSearchChange: (value: string) => void;
  onStatusChange: (value: string) => void;
  onTypeChange: (value: string) => void;
  onOpenIssueDrawer: (taskId: string) => void;
}) => (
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
        onChange={(event) => onSearchChange(event.target.value)}
      />
      <select
        aria-label="Filter issues by status"
        value={filterStatus}
        onChange={(event) => onStatusChange(event.target.value)}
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
        onChange={(event) => onTypeChange(event.target.value)}
      >
        <option value="all">All types</option>
        {ISSUE_TYPES.map((issueType) => (
          <option value={issueType} key={issueType}>
            {ISSUE_TYPE_LABELS[issueType]}
          </option>
        ))}
      </select>
    </div>
    <IssueRowsTable
      items={filteredTasks}
      selectedIssueId={selectedIssueId}
      issueKeyFor={issueKeyFor}
      onSelectIssue={onOpenIssueDrawer}
    />
  </section>
);

export const NotificationsView = ({
  notifications,
  unreadCount,
  onMarkRead,
  onMarkAllRead,
}: {
  notifications: WorkspaceNotification[];
  unreadCount: number;
  onMarkRead: (notification: WorkspaceNotification) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
}) => (
  <section className="workspace-panel">
    <div className="workspace-section-heading">
      <div>
        <p className="workspace-eyebrow">YOUR WORK</p>
        <h2>Notifications</h2>
      </div>
      <button
        className="workspace-button workspace-button-secondary"
        type="button"
        disabled={unreadCount === 0}
        onClick={() => void onMarkAllRead()}
      >
        Mark all as read
      </button>
    </div>
    <div className="workspace-notification-list">
      {notifications.map((notification) => (
        <button
          className={`workspace-notification ${
            notification.read ? "" : "is-unread"
          }`}
          type="button"
          key={notification.id}
          onClick={() => void onMarkRead(notification)}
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

export const ProfileView = ({
  email,
  initialName,
  initialUsername,
  activeRole,
  onSaveProfile,
}: {
  email: string;
  initialName: string;
  initialUsername: string;
  activeRole: UserRole;
  onSaveProfile: (name: string, username: string) => Promise<void>;
}) => {
  const [name, setName] = useState(initialName);
  const [username, setUsername] = useState(initialUsername);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void onSaveProfile(name, username);
  };

  return (
    <section className="workspace-panel workspace-settings-panel">
      <div className="workspace-section-heading">
        <div>
          <p className="workspace-eyebrow">PERSONAL SETTINGS</p>
          <h2>Profile and settings</h2>
        </div>
      </div>
      <form className="workspace-settings-form" onSubmit={handleSubmit}>
        <label className="workspace-field">
          <span>Full name</span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            maxLength={80}
          />
        </label>
        <label className="workspace-field">
          <span>Email</span>
          <input value={email} readOnly />
        </label>
        <label className="workspace-field">
          <span>Username</span>
          <input
            value={username}
            onChange={(event) => setUsername(event.target.value)}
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
};

export const SecurityView = ({
  onPasswordReset,
}: {
  onPasswordReset: () => Promise<void>;
}) => (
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
      onClick={() => void onPasswordReset()}
    >
      Send password reset link
    </button>
  </section>
);
