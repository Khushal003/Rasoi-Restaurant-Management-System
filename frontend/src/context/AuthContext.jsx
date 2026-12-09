import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, getToken, setToken } from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const { user: me } = await api('/auth/me');
      setUser(me);
    } catch {
      setToken(null);
      setUser(null);
    }
  }, []);

  useEffect(() => {
    const onLogout = () => logout();
    const onMustChange = () => setUser((u) => (u ? { ...u, mustChangePassword: true } : u));
    window.addEventListener('rasoi:logout', onLogout);
    window.addEventListener('rasoi:password-change', onMustChange);
    (async () => {
      if (getToken()) await refresh();
      setReady(true);
    })();
    return () => {
      window.removeEventListener('rasoi:logout', onLogout);
      window.removeEventListener('rasoi:password-change', onMustChange);
    };
  }, [logout, refresh]);

  const login = useCallback((token, u) => {
    setToken(token);
    setUser(u);
  }, []);

  const value = useMemo(() => ({ user, ready, login, logout, setUser, refresh }), [user, ready, login, logout, refresh]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
