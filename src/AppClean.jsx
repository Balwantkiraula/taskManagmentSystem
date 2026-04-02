import { useEffect } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import TasksPage from './pages/TasksPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ProtectedRoute from './components/ProtectedRoute';
import { AuthProvider, useAuth } from './lib/authContext';
import { ToastsProvider } from './components/Toasts';
import { useToasts } from './components/Toasts';

function PageTitle() {
  const location = useLocation();

  useEffect(() => {
    const baseTitle = 'Task Management';

    const path = location.pathname;
    const pageTitle =
      path === '/login'
        ? `Login - ${baseTitle}`
        : path === '/register'
          ? `Register - ${baseTitle}`
          : path === '/' || path === '/tasks'
            ? `Tasks - ${baseTitle}`
            : baseTitle;

    document.title = pageTitle;
  }, [location.pathname]);

  return null;
}

function HeaderNav() {
  const navigate = useNavigate();
  const { accessToken, user, logout } = useAuth();
  const toasts = useToasts();

  return (
    <header className="border-b bg-white/80 backdrop-blur">
      <div className="mx-auto max-w-6xl px-4 py-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="min-w-0">
            <div className="text-sm text-slate-500">Task Management</div>
            {user?.email && <div className="truncate text-xs text-slate-400">{user.email}</div>}
          </div>
        </div>

        <nav className="flex items-center gap-2">
          {accessToken ? (
            <>
              <Link
                to="/tasks"
                className="rounded-lg border px-3 py-2 text-sm text-slate-700 hover:bg-slate-100"
              >
                Tasks
              </Link>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await logout();
                    toasts.push({ type: 'success', message: 'Logged out' });
                  } catch {
                    toasts.push({ type: 'error', message: 'Logout failed' });
                  } finally {
                    navigate('/login', { replace: true });
                  }
                }}
                className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800"
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-lg border px-3 py-2 text-sm text-slate-700 hover:bg-slate-100"
              >
                Login
              </Link>
              <Link
                to="/register"
                className="rounded-lg border px-3 py-2 text-sm text-slate-700 hover:bg-slate-100"
              >
                Register
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

export default function App() {
  return (
    <ToastsProvider>
      <AuthProvider>
        <BrowserRouter>
          <PageTitle />
          <div className="min-h-screen bg-slate-50">
            <HeaderNav />

            <main className="mx-auto max-w-6xl px-4 py-6">
              <Routes>
                <Route path="/" element={<Navigate to="/tasks" replace />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route
                  path="/tasks"
                  element={
                    <ProtectedRoute>
                      <TasksPage />
                    </ProtectedRoute>
                  }
                />
                <Route path="*" element={<Navigate to="/tasks" replace />} />
              </Routes>
            </main>
          </div>
        </BrowserRouter>
      </AuthProvider>
    </ToastsProvider>
  );
}

