import { createContext, useContext } from "react";
import type { User } from "firebase/auth";
import type {
  FirebaseUserProfile,
  LoginCredentials,
  SignupCredentials,
  UserRole,
} from "../services/authServices";

export type FirebaseAuthContextValue = {
  user: User | null;
  profile: FirebaseUserProfile | null;
  role: UserRole | null;
  isLoading: boolean;
  authError: string | null;
  profileError: string | null;
  signUp: (credentials: SignupCredentials) => Promise<User>;
  signIn: (credentials: LoginCredentials) => Promise<User>;
  resetPassword: (email: string) => Promise<void>;
  logOut: () => Promise<void>;
};

export const FirebaseAuthContext =
  createContext<FirebaseAuthContextValue | null>(null);

export const useFirebaseAuth = () => {
  const context = useContext(FirebaseAuthContext);

  if (!context) {
    throw new Error(
      "useFirebaseAuth must be used within a FirebaseAuthProvider.",
    );
  }

  return { ...context, role: context.profile?.role ?? null };
};
