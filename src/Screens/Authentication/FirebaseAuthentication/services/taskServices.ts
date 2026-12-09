import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import type {
  QueryDocumentSnapshot,
  Timestamp,
  Unsubscribe,
} from "firebase/firestore";
import { db } from "../firebase/config";
import { isUserRole } from "./authServices";
import type { FirebaseUserProfile, UserRole } from "./authServices";

export const TASK_STATUSES = [
  "todo",
  "in-progress",
  "in-review",
  "done",
] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_PRIORITIES = ["low", "medium", "high"] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const ISSUE_TYPES = ["task", "story", "bug", "epic"] as const;
export type IssueType = (typeof ISSUE_TYPES)[number];

export type TaskDraft = {
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  issueType: IssueType;
  projectId: string | null;
  sprintId: string | null;
  dueDate: string | null;
  assigneeUid: string | null;
  assigneeEmail: string | null;
};

export type TaskRecord = TaskDraft & {
  id: string;
  createdBy: string;
  reporterUid: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
};

export type TaskMember = Pick<
  FirebaseUserProfile,
  "uid" | "name" | "email" | "role"
>;

const mapTaskDocument = (taskDocument: QueryDocumentSnapshot): TaskRecord => {
  const data = taskDocument.data();
  const issueType = ISSUE_TYPES.find(
    (candidate) => candidate === data.issueType,
  );
  const status = TASK_STATUSES.find(
    (candidate) => candidate === data.status,
  );
  const priority = TASK_PRIORITIES.find(
    (candidate) => candidate === data.priority,
  );

  return {
    id: taskDocument.id,
    title: typeof data.title === "string" ? data.title : "Untitled issue",
    description: typeof data.description === "string" ? data.description : "",
    status: status ?? "todo",
    priority: priority ?? "medium",
    issueType: issueType ?? "task",
    projectId: typeof data.projectId === "string" ? data.projectId : null,
    sprintId: typeof data.sprintId === "string" ? data.sprintId : null,
    dueDate: typeof data.dueDate === "string" ? data.dueDate : null,
    assigneeUid:
      typeof data.assigneeUid === "string" ? data.assigneeUid : null,
    assigneeEmail:
      typeof data.assigneeEmail === "string" ? data.assigneeEmail : null,
    createdBy: typeof data.createdBy === "string" ? data.createdBy : "",
    reporterUid:
      typeof data.reporterUid === "string"
        ? data.reporterUid
        : typeof data.createdBy === "string"
          ? data.createdBy
          : "",
    createdAt: data.createdAt ?? null,
    updatedAt: data.updatedAt ?? null,
  };
};

export const subscribeToTasks = (
  userId: string,
  role: UserRole,
  onTasks: (tasks: TaskRecord[]) => void,
  onError: (error: Error) => void,
): Unsubscribe => {
  if (role !== "user") {
    return onSnapshot(
      query(collection(db, "tasks"), orderBy("updatedAt", "desc")),
      (snapshot) => onTasks(snapshot.docs.map(mapTaskDocument)),
      onError,
    );
  }

  let assignedTasks: TaskRecord[] = [];
  let reportedTasks: TaskRecord[] = [];
  const emitTasks = () => {
    const uniqueTasks = new Map<string, TaskRecord>();
    [...assignedTasks, ...reportedTasks].forEach((task) =>
      uniqueTasks.set(task.id, task),
    );
    onTasks(
      [...uniqueTasks.values()].sort(
        (left, right) =>
          (right.updatedAt?.toMillis() ?? 0) -
          (left.updatedAt?.toMillis() ?? 0),
      ),
    );
  };
  const assignedUnsubscribe = onSnapshot(
    query(collection(db, "tasks"), where("assigneeUid", "==", userId)),
    (snapshot) => {
      assignedTasks = snapshot.docs.map(mapTaskDocument);
      emitTasks();
    },
    onError,
  );
  const reportedUnsubscribe = onSnapshot(
    query(collection(db, "tasks"), where("reporterUid", "==", userId)),
    (snapshot) => {
      reportedTasks = snapshot.docs.map(mapTaskDocument);
      emitTasks();
    },
    onError,
  );

  return () => {
    assignedUnsubscribe();
    reportedUnsubscribe();
  };
};

export const getTaskMembers = async (): Promise<TaskMember[]> => {
  const snapshot = await getDocs(
    query(collection(db, "users"), orderBy("name", "asc")),
  );

  return snapshot.docs.flatMap((userDocument) => {
    const data = userDocument.data();
    if (!isUserRole(data.role)) {
      return [];
    }

    return [
      {
        uid: userDocument.id,
        name: typeof data.name === "string" ? data.name : "Team member",
        email: typeof data.email === "string" ? data.email : "",
        role: data.role,
      },
    ];
  });
};

export const createTask = async (
  task: TaskDraft,
  createdBy: string,
): Promise<string> => {
  const createdTask = await addDoc(collection(db, "tasks"), {
    ...task,
    createdBy,
    reporterUid: createdBy,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return createdTask.id;
};

export const updateTask = async (
  taskId: string,
  changes: Partial<TaskDraft>,
): Promise<void> => {
  await updateDoc(doc(db, "tasks", taskId), {
    ...changes,
    updatedAt: serverTimestamp(),
  });
};

export const deleteTask = async (taskId: string): Promise<void> => {
  await deleteDoc(doc(db, "tasks", taskId));
};

export const getRoleLabel = (role: UserRole): string =>
  role.charAt(0).toUpperCase() + role.slice(1);
