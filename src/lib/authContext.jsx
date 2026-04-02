import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { authLogout, authRefresh } from './api';
import { clearAuth, getAccessToken, getRefreshToken, getUser } from './auth';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [bootstrapping, setBootstrapping] = useState(true);
  const [accessToken, setAccessToken] = useState(() => getAccessToken());
  const [user, setUser] = useState(() => getUser());

  const refreshFromStorage = () => {
    setAccessToken(getAccessToken());
    setUser(getUser());
  };

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      try {
        const token = getAccessToken();
        const refresh = getRefreshToken();
        if (!token && refresh) {
          await authRefresh();
        }
      } catch {
        clearAuth();
      } finally {
        if (!active) return;
        refreshFromStorage();
        setBootstrapping(false);
      }
    }
    bootstrap();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value = useMemo(
    () => ({
      bootstrapping,
      accessToken,
      user,
      refreshFromStorage,
      async logout() {
        await authLogout();
        refreshFromStorage();
      },
    }),
    [bootstrapping, accessToken, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

