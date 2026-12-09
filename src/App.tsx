import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ToastProvider } from "./components/Toast/ToastProvider";
import { FirebaseAuthProvider } from "./Screens/Authentication/FirebaseAuthentication/context/AuthContext";
import FirebaseTaskRoutes from "./Screens/Authentication/FirebaseAuthentication/routing/FirebaseTaskRoutes";

const App = () => (
  <BrowserRouter>
    <ToastProvider>
      <FirebaseAuthProvider>
        <Routes>
          <Route
            path="/"
            element={<Navigate to="/firebase/login" replace />}
          />
        </Routes>
        <FirebaseTaskRoutes />
      </FirebaseAuthProvider>
    </ToastProvider>
  </BrowserRouter>
);

export default App;
