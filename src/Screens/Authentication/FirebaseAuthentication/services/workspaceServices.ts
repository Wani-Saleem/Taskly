import type { User } from "firebase/auth";
import { updateProfile } from "firebase/auth";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import type { Timestamp, Unsubscribe } from "firebase/firestore";
import { db } from "../firebase/config";
import { isUserRole } from "./authServices";
import type { UserRole } from "./authServices";
import type { TaskMember } from "./taskServices";

export type ProjectDraft = {
  name: string;
  key: string;
  type: string;
  leadUid: string | null;
  leadName: string;
  memberUids: string[];
};

export type ProjectRecord = ProjectDraft & {
  id: string;
  createdAt: Timestamp | null;
};

export type GroupDraft = {
  name: string;
  defaultRole: UserRole;
  memberUids: string[];
};

export type GroupRecord = GroupDraft & {
  id: string;
  createdAt: Timestamp | null;
};

export type IssueComment = {
  id: string;
  body: string;
  authorUid: string;
  authorName: string;
  createdAt: Timestamp | null;
};

export type WorkspaceNotification = {
  id: string;
  recipientUid: string;
  actorUid: string;
  message: string;
  taskId: string | null;
  read: boolean;
  createdAt: Timestamp | null;
};

export type AuditLogEntry = {
  id: string;
  actorUid: string;
  actorName: string;
  action: string;
  target: string;
  createdAt: Timestamp | null;
};

export type SprintRecord = {
  id: string;
  projectId: string;
  name: string;
  goal: string;
  status: "planned" | "active" | "completed";
  startDate: string;
  endDate: string;
  createdAt: Timestamp | null;
};

const asString = (value: unknown, fallback = "") =>
  typeof value === "string" ? value : fallback;

const asStringList = (value: unknown) =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];

export const subscribeToProjects = (
  userId: string,
  role: UserRole,
  onProjects: (projects: ProjectRecord[]) => void,
  onError: (error: Error) => void,
): Unsubscribe => {
  const projectQuery =
    role === "user"
      ? query(
          collection(db, "projects"),
          where("memberUids", "array-contains", userId),
        )
      : query(collection(db, "projects"), orderBy("name", "asc"));
  return onSnapshot(
    projectQuery,
    (snapshot) => {
      onProjects(
        snapshot.docs
          .map((projectDocument) => {
            const data = projectDocument.data();
            return {
              id: projectDocument.id,
              name: asString(data.name, "Untitled project"),
              key: asString(data.key),
              type: asString(data.type, "Software"),
              leadUid:
                typeof data.leadUid === "string" ? data.leadUid : null,
              leadName: asString(data.leadName),
              memberUids: asStringList(data.memberUids),
              createdAt: data.createdAt ?? null,
            };
          })
          .sort((left, right) => left.name.localeCompare(right.name)),
      );
    },
    onError,
  );
};

export const createProject = async (
  project: ProjectDraft,
  createdBy: string,
): Promise<void> => {
  await addDoc(collection(db, "projects"), {
    ...project,
    createdBy,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
};

export const updateProjectMembers = async (
  projectId: string,
  memberUids: string[],
  leadUid: string | null,
  leadName: string,
): Promise<void> => {
  await updateDoc(doc(db, "projects", projectId), {
    memberUids,
    leadUid,
    leadName,
    updatedAt: serverTimestamp(),
  });
};

export const deleteProject = async (projectId: string): Promise<void> => {
  await deleteDoc(doc(db, "projects", projectId));
};

export const subscribeToGroups = (
  onGroups: (groups: GroupRecord[]) => void,
  onError: (error: Error) => void,
): Unsubscribe =>
  onSnapshot(
    query(collection(db, "groups"), orderBy("name", "asc")),
    (snapshot) => {
      onGroups(
        snapshot.docs.map((groupDocument) => {
          const data = groupDocument.data();
          return {
            id: groupDocument.id,
            name: asString(data.name, "Untitled group"),
            defaultRole: isUserRole(data.defaultRole) ? data.defaultRole : "user",
            memberUids: asStringList(data.memberUids),
            createdAt: data.createdAt ?? null,
          };
        }),
      );
    },
    onError,
  );

export const createGroup = async (group: GroupDraft): Promise<void> => {
  await addDoc(collection(db, "groups"), {
    ...group,
    createdAt: serverTimestamp(),
  });
};

export const deleteGroup = async (groupId: string): Promise<void> => {
  await deleteDoc(doc(db, "groups", groupId));
};

export const subscribeToIssueComments = (
  taskId: string,
  onComments: (comments: IssueComment[]) => void,
  onError: (error: Error) => void,
): Unsubscribe =>
  onSnapshot(
    query(
      collection(db, "tasks", taskId, "comments"),
      orderBy("createdAt", "asc"),
    ),
    (snapshot) => {
      onComments(
        snapshot.docs.map((commentDocument) => {
          const data = commentDocument.data();
          return {
            id: commentDocument.id,
            body: asString(data.body),
            authorUid: asString(data.authorUid),
            authorName: asString(data.authorName, "Team member"),
            createdAt: data.createdAt ?? null,
          };
        }),
      );
    },
    onError,
  );

export const createIssueComment = async (
  taskId: string,
  body: string,
  authorUid: string,
  authorName: string,
): Promise<void> => {
  await addDoc(collection(db, "tasks", taskId, "comments"), {
    body: body.trim(),
    authorUid,
    authorName,
    createdAt: serverTimestamp(),
  });
};

export const subscribeToNotifications = (
  recipientUid: string,
  onNotifications: (notifications: WorkspaceNotification[]) => void,
  onError: (error: Error) => void,
): Unsubscribe =>
  onSnapshot(
    query(
      collection(db, "notifications"),
      where("recipientUid", "==", recipientUid),
      limit(100),
    ),
    (snapshot) => {
      onNotifications(
        snapshot.docs
          .map((notificationDocument) => {
            const data = notificationDocument.data();
            return {
              id: notificationDocument.id,
              recipientUid: asString(data.recipientUid),
              actorUid: asString(data.actorUid),
              message: asString(data.message),
              taskId: typeof data.taskId === "string" ? data.taskId : null,
              read: data.read === true,
              createdAt: data.createdAt ?? null,
            };
          })
          .sort(
            (left, right) =>
              (right.createdAt?.toMillis() ?? 0) -
              (left.createdAt?.toMillis() ?? 0),
          ),
      );
    },
    onError,
  );

export const createWorkspaceNotification = async (
  recipientUid: string,
  actorUid: string,
  message: string,
  taskId: string | null = null,
): Promise<void> => {
  await addDoc(collection(db, "notifications"), {
    recipientUid,
    actorUid,
    message,
    taskId,
    read: false,
    createdAt: serverTimestamp(),
  });
};

export const markNotificationRead = async (
  notificationId: string,
): Promise<void> => {
  await updateDoc(doc(db, "notifications", notificationId), { read: true });
};

export const markAllNotificationsRead = async (
  notificationIds: string[],
): Promise<void> => {
  await Promise.all(
    notificationIds.map((notificationId) =>
      updateDoc(doc(db, "notifications", notificationId), { read: true }),
    ),
  );
};

export const subscribeToAuditLog = (
  onEntries: (entries: AuditLogEntry[]) => void,
  onError: (error: Error) => void,
): Unsubscribe =>
  onSnapshot(
    query(collection(db, "auditLogs"), orderBy("createdAt", "desc"), limit(100)),
    (snapshot) => {
      onEntries(
        snapshot.docs.map((entryDocument) => {
          const data = entryDocument.data();
          return {
            id: entryDocument.id,
            actorUid: asString(data.actorUid),
            actorName: asString(data.actorName, "Team member"),
            action: asString(data.action),
            target: asString(data.target),
            createdAt: data.createdAt ?? null,
          };
        }),
      );
    },
    onError,
  );

export const writeAuditLog = async (
  actorUid: string,
  actorName: string,
  action: string,
  target: string,
): Promise<void> => {
  await addDoc(collection(db, "auditLogs"), {
    actorUid,
    actorName,
    action,
    target,
    createdAt: serverTimestamp(),
  });
};

export const subscribeToSprints = (
  onSprints: (sprints: SprintRecord[]) => void,
  onError: (error: Error) => void,
): Unsubscribe =>
  onSnapshot(
    query(collection(db, "sprints"), orderBy("createdAt", "desc")),
    (snapshot) => {
      onSprints(
        snapshot.docs.map((sprintDocument) => {
          const data = sprintDocument.data();
          const status = ["planned", "active", "completed"].find(
            (candidate) => candidate === data.status,
          );
          return {
            id: sprintDocument.id,
            projectId: asString(data.projectId),
            name: asString(data.name, "Sprint"),
            goal: asString(data.goal),
            status: (status ?? "planned") as SprintRecord["status"],
            startDate: asString(data.startDate),
            endDate: asString(data.endDate),
            createdAt: data.createdAt ?? null,
          };
        }),
      );
    },
    onError,
  );

export const createSprint = async (
  projectId: string,
  name: string,
  goal: string,
  startDate: string,
  endDate: string,
  issueIds: string[],
): Promise<string> => {
  if (issueIds.length > 450) {
    throw new Error("A sprint can include at most 450 backlog issues.");
  }
  const sprint = doc(collection(db, "sprints"));
  const batch = writeBatch(db);
  batch.set(sprint, {
    projectId,
    name: name.trim(),
    goal: goal.trim(),
    status: "active",
    startDate,
    endDate,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  issueIds.forEach((issueId) => {
    batch.update(doc(db, "tasks", issueId), {
      sprintId: sprint.id,
      updatedAt: serverTimestamp(),
    });
  });
  await batch.commit();
  return sprint.id;
};

export const completeSprint = async (
  sprintId: string,
): Promise<void> => {
  await updateDoc(doc(db, "sprints", sprintId), {
    status: "completed",
    updatedAt: serverTimestamp(),
  });
};

export const saveProfileDetails = async (
  user: User,
  name: string,
  username: string,
): Promise<void> => {
  const trimmedName = name.trim();
  const trimmedUsername = username.trim();
  await updateProfile(user, { displayName: trimmedName });
  await updateDoc(doc(db, "users", user.uid), {
    name: trimmedName,
    username: trimmedUsername,
  });
};

export const memberOptionLabel = (member: TaskMember) =>
  member.name || member.email || member.uid;
