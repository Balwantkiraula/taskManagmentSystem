import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/authContext';
import { getRefreshToken } from '../lib/auth';

export default function ProtectedRoute({ children }) {
  const location = useLocation();
  const { bootstrapping, accessToken } = useAuth();

  if (bootstrapping) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="rounded-2xl border bg-white p-6">
          <div className="text-sm text-slate-600">Checking session…</div>
        </div>
      </div>
    );
  }

  // If we have no access token after bootstrap, treat as unauthenticated.
  if (!accessToken && !getRefreshToken()) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (!accessToken) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return children;
}

