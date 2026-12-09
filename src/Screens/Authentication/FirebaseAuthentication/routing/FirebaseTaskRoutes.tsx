import { lazy, Suspense } from "react";
import { Navigate, Outlet, useRoutes } from "react-router-dom";
import { useFirebaseAuth } from "../context/firebaseAuthContext";
import type { UserRole } from "../services/authServices";

const ForgotPasswordScreen = lazy(() => import("../Screens/ForgotPassword"));
const LogInScreen = lazy(() => import("../Screens/Login"));
const SignUpScreen = lazy(() => import("../Screens/SignUp"));
const TasklyWorkspace = lazy(() => import("../Screens/TasklyWorkspace"));

const roleHome = (role: UserRole) => `/firebase/${role}`;

const RouteFallback = () => (
  <main className="task-route-state" role="status">
    Loading your workspace...
  </main>
);

const AuthenticatedOnly = () => {
  const { user, isLoading, authError, profileError } = useFirebaseAuth();

  if (isLoading) {
    return <RouteFallback />;
  }

  if (authError || profileError) {
    return (
      <main className="task-route-state">
        <h1>Workspace unavailable</h1>
        <p role="alert">{authError ?? profileError}</p>
        {profileError && (
          <p>
            Roles are stored at <code>users/&lt;uid&gt;.role</code> in Firestore.
          </p>
        )}
      </main>
    );
  }

  if (!user) {
    return <Navigate to="/firebase/login" replace />;
  }

  return <Outlet />;
};

const RoleOnly = ({ allowedRole }: { allowedRole: UserRole }) => {
  const { role } = useFirebaseAuth();

  if (!role) {
    return <Navigate to="/firebase/login" replace />;
  }

  if (role !== allowedRole) {
    return <Navigate to={roleHome(role)} replace />;
  }

  return <Outlet />;
};

const RoleHome = () => {
  const { role } = useFirebaseAuth();
  return role ? (
    <Navigate to={roleHome(role)} replace />
  ) : (
    <Navigate to="/firebase/login" replace />
  );
};

const FirebaseTaskRoutes = () => {
  const element = useRoutes([
    { path: "/firebase/login", element: <LogInScreen /> },
    {
      path: "/firebase/forgot-password",
      element: <ForgotPasswordScreen />,
    },
    { path: "/firebase/signup", element: <SignUpScreen /> },
    { path: "/firebaselogin", element: <Navigate to="/firebase/login" replace /> },
    { path: "/firebasesignup", element: <Navigate to="/firebase/signup" replace /> },
    {
      element: <AuthenticatedOnly />,
      children: [
        { path: "/firebase", element: <RoleHome /> },
        { path: "/firebase/home", element: <RoleHome /> },
        {
          element: <RoleOnly allowedRole="admin" />,
          children: [
            {
              path: "/firebase/admin/*",
              element: <TasklyWorkspace />,
            },
          ],
        },
        {
          element: <RoleOnly allowedRole="manager" />,
          children: [
            {
              path: "/firebase/manager/*",
              element: <TasklyWorkspace />,
            },
          ],
        },
        {
          element: <RoleOnly allowedRole="user" />,
          children: [
            {
              path: "/firebase/user/*",
              element: <TasklyWorkspace />,
            },
          ],
        },
        { path: "/firebase/*", element: <RoleHome /> },
      ],
    },
  ]);

  return <Suspense fallback={<RouteFallback />}>{element}</Suspense>;
};

export default FirebaseTaskRoutes;
