import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { PermissionKey, UserProfile } from '../../shared/types.ts';
import { api, extractApiError, setAuthToken } from '../services/api.ts';

interface AuthContextValue {
  user: UserProfile | null;
  token: string | null;
  requiresAdminSetup: boolean;
  loadingSetupStatus: boolean;
  isAdmin: boolean;
  isWorkspaceUser: boolean;
  hasPermission: (permission: PermissionKey) => boolean;
  login: (email: string, password: string) => Promise<UserProfile>;
  register: (payload: { name: string; email: string; password: string; phone?: string }) => Promise<UserProfile>;
  setupAdmin: (payload: { name: string; email: string; password: string }) => Promise<UserProfile>;
  logout: () => void;
  refreshSetupStatus: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const WORKSPACE_ROLES = new Set(['admin', 'manager', 'accountant', 'staff']);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [requiresAdminSetup, setRequiresAdminSetup] = useState(false);
  const [loadingSetupStatus, setLoadingSetupStatus] = useState(true);

  const refreshSetupStatus = useCallback(async () => {
    setLoadingSetupStatus(true);
    try {
      const res = await api.get<{ requiresAdminSetup: boolean }>('/auth/setup-status');
      setRequiresAdminSetup(Boolean(res.data.requiresAdminSetup));
    } catch {
      setRequiresAdminSetup(false);
    } finally {
      setLoadingSetupStatus(false);
    }
  }, []);

  useEffect(() => {
    void refreshSetupStatus();
  }, [refreshSetupStatus]);

  const applySession = useCallback((nextUser: UserProfile, nextToken: string) => {
    setAuthToken(nextToken);
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      try {
        const res = await api.post<{ user: UserProfile; token: string }>('/auth/login', {
          email,
          password,
        });
        applySession(res.data.user, res.data.token);
        return res.data.user;
      } catch (err) {
        throw new Error(extractApiError(err, 'Unable to sign in.'));
      }
    },
    [applySession]
  );

  const register = useCallback(
    async (payload: { name: string; email: string; password: string; phone?: string }) => {
      try {
        const res = await api.post<{ user: UserProfile; token: string }>('/auth/register', payload);
        applySession(res.data.user, res.data.token);
        return res.data.user;
      } catch (err) {
        throw new Error(extractApiError(err, 'Unable to create account.'));
      }
    },
    [applySession]
  );

  const setupAdmin = useCallback(
    async (payload: { name: string; email: string; password: string }) => {
      try {
        const res = await api.post<{ user: UserProfile; token: string }>('/auth/setup-admin', payload);
        applySession(res.data.user, res.data.token);
        setRequiresAdminSetup(false);
        return res.data.user;
      } catch (err) {
        throw new Error(extractApiError(err, 'Unable to complete initial admin setup.'));
      }
    },
    [applySession]
  );

  const logout = useCallback(() => {
    setAuthToken(null);
    setToken(null);
    setUser(null);
  }, []);

  const hasPermission = useCallback(
    (permission: PermissionKey) => {
      if (!user) return false;
      if (user.role === 'admin') return true;
      return Boolean(user.permissions?.includes(permission));
    },
    [user]
  );

  const isWorkspaceUser = Boolean(user && WORKSPACE_ROLES.has(user.role));

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        requiresAdminSetup,
        loadingSetupStatus,
        isAdmin: user?.role === 'admin',
        isWorkspaceUser,
        hasPermission,
        login,
        register,
        setupAdmin,
        logout,
        refreshSetupStatus,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
