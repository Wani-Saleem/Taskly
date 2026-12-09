import { useToast } from "../../../../../components/Toast/ToastProvider";
import type { UserRole } from "../../services/authServices";
import { getRoleLabel } from "../../services/taskServices";
import type { TaskMember } from "../../services/taskServices";
import type { AuditLogEntry, GroupRecord } from "../../services/workspaceServices";
import {
  DataTable,
  getErrorMessage,
  initialsFor,
} from "./workspaceConstants";

type UsersViewProps = {
  members: TaskMember[];
  groups: GroupRecord[];
  currentUserId: string;
  issueSearch: string;
  filterType: string;
  isSaving: boolean;
  onSearchChange: (value: string) => void;
  onFilterTypeChange: (value: string) => void;
  onRoleChange: (member: TaskMember, nextRole: UserRole) => Promise<void>;
};

export const UsersView = ({
  members,
  groups,
  currentUserId,
  issueSearch,
  filterType,
  isSaving,
  onSearchChange,
  onFilterTypeChange,
  onRoleChange,
}: UsersViewProps) => {
  const { showToast } = useToast();
  return (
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
              .then(() =>
                showToast({ title: "Signup link copied.", variant: "success" }),
              )
              .catch((error: unknown) =>
                showToast({
                  title: getErrorMessage(error, "Unable to copy the signup link."),
                  variant: "error",
                }),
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
          onChange={(event) => onSearchChange(event.target.value)}
        />
        <select
          aria-label="Filter users by role"
          value={filterType}
          onChange={(event) => onFilterTypeChange(event.target.value)}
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
                    disabled={member.uid === currentUserId || isSaving}
                    onChange={(event) => {
                      const nextRole = event.target.value as UserRole;
                      void onRoleChange(member, nextRole);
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
};

export const GroupsView = ({
  groups,
  onOpenCreateGroup,
  onDeleteGroup,
}: {
  groups: GroupRecord[];
  onOpenCreateGroup: () => void;
  onDeleteGroup: (group: GroupRecord) => Promise<void>;
}) => (
  <section className="workspace-panel">
    <div className="workspace-section-heading">
      <div>
        <p className="workspace-eyebrow">ADMINISTRATION</p>
        <h2>Groups</h2>
      </div>
      <button
        className="workspace-button workspace-button-primary"
        type="button"
        onClick={onOpenCreateGroup}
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
                onClick={() => void onDeleteGroup(group)}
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

export const PermissionsView = () => {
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
                    {allowed ? "✓" : "×"}
                  </span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </DataTable>
    </section>
  );
};

export const AuditView = ({
  auditEntries,
}: {
  auditEntries: AuditLogEntry[];
}) => (
  <section className="workspace-panel">
    <div className="workspace-section-heading">
      <div>
        <p className="workspace-eyebrow">ADMINISTRATION</p>
        <h2>Audit log</h2>
      </div>
    </div>
    <DataTable>
      <thead>
        <tr>
          <th>Actor</th>
          <th>Action</th>
          <th>Target</th>
          <th>Date</th>
        </tr>
      </thead>
      <tbody>
        {auditEntries.map((entry) => (
          <tr key={entry.id}>
            <td>{entry.actorName}</td>
            <td>{entry.action}</td>
            <td>{entry.target}</td>
            <td>
              {entry.createdAt
                ? entry.createdAt.toDate().toLocaleString()
                : "Just now"}
            </td>
          </tr>
        ))}
        {auditEntries.length === 0 && (
          <tr>
            <td colSpan={4} className="workspace-table-empty">
              No audit events recorded yet.
            </td>
          </tr>
        )}
      </tbody>
    </DataTable>
  </section>
);
