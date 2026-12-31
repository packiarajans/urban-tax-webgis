import { createContext, useContext, useState, ReactNode } from 'react';
import { setToken } from './services/postgrest';
import type { AuthState, Role } from './types';

interface Ctx {
  user: AuthState['user'] | null;
  login: (a: AuthState) => void;
  logout: () => void;
  can: (...roles: Role[]) => boolean;
}

const AuthContext = createContext<Ctx>(null as unknown as Ctx);
export const useAuth = () => useContext(AuthContext);

const KEY = 'utw_auth';

// JWT is base64url in the middle segment; check exp so we don't restore a dead token.
function isExpired(token: string): boolean {
  try {
    const seg = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(seg));
    return typeof payload.exp === 'number' && payload.exp * 1000 < Date.now();
  } catch {
    return false; // if we can't read it, let the API be the judge
  }
}

// Restore a persisted session on load (survives F5 / hard refresh).
function restore(): AuthState['user'] | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const a = JSON.parse(raw) as AuthState;
    if (a?.token && a?.user && !isExpired(a.token)) {
      setToken(a.token);
      return a.user;
    }
    sessionStorage.removeItem(KEY);
  } catch {
    /* storage unavailable — start signed out */
  }
  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthState['user'] | null>(() => restore());

  const login = (a: AuthState) => {
    setToken(a.token);
    setUser(a.user);
    try { sessionStorage.setItem(KEY, JSON.stringify(a)); } catch { /* ignore */ }
  };
  const logout = () => {
    setToken(null);
    setUser(null);
    try { sessionStorage.removeItem(KEY); } catch { /* ignore */ }
  };
  const can = (...roles: Role[]) => !!user && roles.includes(user.role);

  return (
    <AuthContext.Provider value={{ user, login, logout, can }}>
      {children}
    </AuthContext.Provider>
  );
}
