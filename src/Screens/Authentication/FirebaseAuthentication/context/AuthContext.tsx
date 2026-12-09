import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { User } from "firebase/auth";
import { onAuthStateChanged } from "firebase/auth";
import {
  Logout,
  resetPassword as resetFirebasePassword,
  SignIn,
  Signup,
} from "../services/authServices";
import type {
  FirebaseUserProfile,
  LoginCredentials,
  SignupCredentials,
} from "../services/authServices";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "../firebase/config";
import { isUserRole } from "../services/authServices";
import { FirebaseAuthContext } from "./firebaseAuthContext";

type FirebaseAuthProviderProps = {
  children: ReactNode;
};

export const FirebaseAuthProvider = ({
  children,
}: FirebaseAuthProviderProps) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<FirebaseUserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  useEffect(() => {
    let unsubscribeProfile: (() => void) | undefined;

    const unsubscribeAuth = onAuthStateChanged(
      auth,
      (currentUser) => {
        unsubscribeProfile?.();
        unsubscribeProfile = undefined;
        setUser(currentUser);
        setProfile(null);
        setAuthError(null);
        setProfileError(null);

        if (!currentUser) {
          setIsLoading(false);
          return;
        }

        setIsLoading(true);
        unsubscribeProfile = onSnapshot(
          doc(db, "users", currentUser.uid),
          (profileSnapshot) => {
            if (!profileSnapshot.exists()) {
              setProfileError(
                "Your account profile is missing. Ask the project owner to restore it.",
              );
              setIsLoading(false);
              return;
            }

            const data = profileSnapshot.data();
            if (!isUserRole(data.role)) {
              setProfileError(
                "Your account has an invalid role. Ask the project owner to set it to admin, manager, or user.",
              );
              setIsLoading(false);
              return;
            }

            setProfile({
              uid: currentUser.uid,
              name: typeof data.name === "string" ? data.name : "",
              username: typeof data.username === "string" ? data.username : "",
              email:
                typeof data.email === "string"
                  ? data.email
                  : currentUser.email ?? "",
              role: data.role,
            });
            setProfileError(null);
            setIsLoading(false);
          },
          (error) => {
            setProfileError(error.message);
            setIsLoading(false);
          },
        );
      },
      (error) => {
        setAuthError(error.message);
        setIsLoading(false);
      },
    );

    return () => {
      unsubscribeAuth();
      unsubscribeProfile?.();
    };
  }, []);

  const signUp = async (credentials: SignupCredentials) => {
    return Signup(credentials);
  };

  const signIn = async (credentials: LoginCredentials) => {
    return SignIn(credentials);
  };

  const resetPassword = async (email: string) => {
    await resetFirebasePassword(email);
  };

  const logOut = async () => {
    await Logout();
  };

  return (
    <FirebaseAuthContext.Provider
      value={{
        user,
        profile,
        role: profile?.role ?? null,
        isLoading,
        authError,
        profileError,
        signUp,
        signIn,
        resetPassword,
        logOut,
      }}
    >
      {children}
    </FirebaseAuthContext.Provider>
  );
};

export default FirebaseAuthProvider;