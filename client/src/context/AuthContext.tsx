import { unsubscribeFromPushNotifications } from '../utils/pushNotifications';
import React, { createContext, useContext, useState, useEffect } from 'react';
import { api, getStoredToken, setStoredToken, clearStoredToken } from '../api/client';
import { User, Family } from '@family-expense-tracker/shared';

interface AuthContextType {
  user: User | null;
  family: Family | null;
  members: User[];
  token: string | null;
  isAdminMode: boolean;
  setIsAdminMode: (mode: boolean) => void;
  isLoading: boolean;
  login: (credentials: any) => Promise<void>;
  register: (payload: any) => Promise<void>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Avoid displaying a previously signed-in household before membership is verified.
for (const key of ['nmk_user','nmk_family','nmk_members']) localStorage.removeItem(key);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(getStoredToken());
  const [user, setUser] = useState<User | null>(null);
  const [family, setFamily] = useState<Family | null>(null);
  const [members, setMembers] = useState<User[]>([]);
  const [isAdminMode, setIsAdminMode] = useState(false);
  const [isLoading, setIsLoading] = useState(!!token);

  const fetchProfile = async (isInitial = false) => {
    const session = getStoredToken();
    try {
      if (isInitial && !user) {
        setIsLoading(true);
      }
      const res = await api.getMe();
      if (session !== getStoredToken()) return;
      if (res.success) {
        setIsAdminMode(!!res.user.isAdmin);
        setUser(res.user);
        setFamily(res.family);
        setMembers(res.members || []);
      }
    } catch (err: any) {
      console.warn('Profile sync notice:', err);
      // ONLY logout if token is explicitly invalid/expired (401).
      // DO NOT logout on network drops, app switching, wake up or background sleep!
      const isUnauthorized =
        err?.status === 401 ||
        err?.message?.includes('401') ||
        err?.message?.toLowerCase().includes('token expired') ||
        err?.message?.toLowerCase().includes('jwt expired');
      if (isUnauthorized && session === getStoredToken()) {
        logout();
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchProfile(true);
    } else {
      setIsLoading(false);
    }
  }, [token]);

  // Robust app wake-up & focus listener: silently re-syncs state when switching back from other apps
  useEffect(() => {
    const handleAppResume = () => {
      if (document.visibilityState === 'visible' && getStoredToken()) {
        fetchProfile(false);
      }
    };
    document.addEventListener('visibilitychange', handleAppResume);
    window.addEventListener('focus', handleAppResume);
    return () => {
      document.removeEventListener('visibilitychange', handleAppResume);
      window.removeEventListener('focus', handleAppResume);
    };
  }, []);

  const login = async (credentials: any) => {
    const res = await api.login(credentials);
    if (res.success && res.token) {
      setStoredToken(res.token);
      setToken(res.token);
      setUser(res.user);
      setFamily(res.family);
      setIsAdminMode(res.user.isAdmin);
      await fetchProfile();
    } else {
      throw new Error(res.message || 'Login failed');
    }
  };

  const register = async (payload: any) => {
    const res = await api.register(payload);
    if (res.token) {
      setStoredToken(res.token);
      setToken(res.token);
      setUser(res.user);
      await fetchProfile();
    }
  };

  const logout = () => {
    const current = getStoredToken();
    localStorage.removeItem('nmk_active_tab');
    if (current) void unsubscribeFromPushNotifications(current).catch(() => console.warn("Unable to contact notification service"));
    clearStoredToken();
    localStorage.removeItem('nmk_user');
    localStorage.removeItem('nmk_family');
    localStorage.removeItem('nmk_members');
    setToken(null);
    setUser(null);
    setFamily(null);
    setMembers([]);
    setIsAdminMode(false);
  };

  const refreshProfile = async () => {
    await fetchProfile(false);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        family,
        members,
        token,
        isAdminMode,
        setIsAdminMode,
        isLoading,
        login,
        register,
        logout,
        refreshProfile
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
