import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth";
import { AppHeader } from "./components/AppHeader";
import { ExercisePage } from "./pages/ExercisePage";
import { HomePage } from "./pages/HomePage";
import { LoginPage } from "./pages/LoginPage";

export default function App() {
  const { user, checking } = useAuth();

  if (checking) {
    return (
      <div className="splash" aria-busy="true">
        <span className="wordmark">LiftLog</span>
      </div>
    );
  }

  // Logged-out visitors see the login screen at any URL, then land where they were heading.
  if (!user) return <LoginPage />;

  return (
    <>
      <AppHeader />
      <main className="page">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/exercises/:id" element={<ExercisePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  );
}
