import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from "firebase/auth";
import {
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { auth, db } from "../firebase/config";

export type SignupCredentials = {
  name: string;
  username: string;
  email: string;
  password: string;
};

export type LoginCredentials = {
  email: string;
  password: string;
};

export type FirebaseAuthAction = "sign-in" | "sign-up" | "password-reset";

export const getFirebaseAuthErrorMessage = (
  error: unknown,
  action: FirebaseAuthAction,
): string => {
  const code =
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string"
      ? error.code
      : "";

  switch (code) {
    case "auth/email-already-in-use":
      return "An account already uses this email. Sign in instead or reset your password.";
    case "auth/invalid-email":
      return "Enter a valid email address and try again.";
    case "auth/weak-password":
      return "Choose a stronger password with at least 6 characters.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
      return "The email or password is incorrect. Check your details and try again.";
    case "auth/user-not-found":
      return action === "password-reset"
        ? "We couldn't send a reset link. Check the email address and try again."
        : "The email or password is incorrect. Check your details and try again.";
    case "auth/user-disabled":
      return "This account has been disabled. Contact your workspace administrator.";
    case "auth/too-many-requests":
      return "There have been too many attempts. Wait a few minutes and try again.";
    case "auth/network-request-failed":
    case "unavailable":
      return "We couldn't reach Firebase. Check your internet connection and try again.";
    case "auth/operation-not-allowed":
      return "Email and password sign-in isn't enabled for this Firebase project. Contact the project administrator.";
    case "permission-denied":
      return action === "sign-up"
        ? "Your Firebase account was created, but its profile couldn't be saved. Ask the workspace administrator to check the Firestore user profile rules."
        : "You don't have permission to complete this request. Contact your workspace administrator.";
    default:
      if (action === "password-reset") {
        return "We couldn't send a password reset email. Check the address and try again.";
      }
      if (action === "sign-up") {
        return "We couldn't create your account. Check your details and try again.";
      }
      return "We couldn't sign you in. Check your email and password and try again.";
  }
};

export const USER_ROLES = ["admin", "manager", "user"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export type FirebaseUserProfile = {
  uid: string;
  name: string;
  username: string;
  email: string;
  role: UserRole;
};

export const isUserRole = (role: unknown): role is UserRole =>
  USER_ROLES.some((candidate) => candidate === role);

export const Signup = async ({
  name,
  username,
  email,
  password,
}: SignupCredentials) => {
  const normalizedEmail = email.trim().toLowerCase();
  const result = await createUserWithEmailAndPassword(
    auth,
    normalizedEmail,
    password,
  );
  await updateProfile(result.user, { displayName: name.trim() });
  await setDoc(doc(db, "users", result.user.uid), {
    name: name.trim(),
    username: username.trim(),
    email: normalizedEmail,
    role: "user",
    createdAt: serverTimestamp(),
  });

  return result.user;
};

export const SignIn = async ({ email, password }: LoginCredentials) => {
  const result = await signInWithEmailAndPassword(
    auth,
    email.trim().toLowerCase(),
    password,
  );
  return result.user;
};

export const resetPassword = async (email: string): Promise<void> => {
  await sendPasswordResetEmail(auth, email.trim().toLowerCase());
};

export const Logout = async () => {
  await signOut(auth);
};

const getCurrentFirebaseUser = () => {
  const currentUser = auth.currentUser;

  if (!currentUser) {
    throw new Error("You must be signed in to request an ID token.");
  }

  return currentUser;
};

export const getFirebaseIdToken = async (): Promise<string> =>
  getCurrentFirebaseUser().getIdToken();

export const refreshFirebaseIdToken = async (): Promise<string> =>
  getCurrentFirebaseUser().getIdToken(true);

export const updateUserRoleByEmail = async (
  email: string,
  role: UserRole,
): Promise<void> => {
  const enteredEmail = email.trim();
  const normalizedEmail = enteredEmail.toLowerCase();

  if (!normalizedEmail) {
    throw new Error("Enter the account email address.");
  }

  const users = collection(db, "users");
  let matches = await getDocs(
    query(users, where("email", "==", normalizedEmail)),
  );

  if (matches.empty && enteredEmail !== normalizedEmail) {
    matches = await getDocs(query(users, where("email", "==", enteredEmail)));
  }

  if (matches.empty) {
    throw new Error(`No account profile was found for ${enteredEmail}.`);
  }

  if (matches.size !== 1) {
    throw new Error("More than one profile uses that email. Resolve duplicates first.");
  }

  await updateDoc(matches.docs[0].ref, { role });
};
