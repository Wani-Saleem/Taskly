import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { FirebaseAuthProvider } from "./Screens/Authentication/FirebaseAuthentication/context/AuthContext";
import FirebaseTaskRoutes from "./Screens/Authentication/FirebaseAuthentication/routing/FirebaseTaskRoutes";

const App = () => (
  <BrowserRouter>
    <FirebaseAuthProvider>
      <Routes>
        <Route
          path="/"
          element={<Navigate to="/firebase/login" replace />}
        />
      </Routes>
      <FirebaseTaskRoutes />
    </FirebaseAuthProvider>
  </BrowserRouter>
);

export default App;
