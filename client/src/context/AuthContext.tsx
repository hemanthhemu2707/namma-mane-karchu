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

function getSavedUser(): User | null {
  try {
    const raw = localStorage.getItem('nmk_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function getSavedFamily(): Family | null {
  try {
    const raw = localStorage.getItem('nmk_family');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function getSavedMembers(): User[] {
  try {
    const raw = localStorage.getItem('nmk_members');
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(getStoredToken());
  const [user, setUser] = useState<User | null>(() => getSavedUser());
  const [family, setFamily] = useState<Family | null>(() => getSavedFamily());
  const [members, setMembers] = useState<User[]>(() => getSavedMembers());
  const [isAdminMode, setIsAdminMode] = useState<boolean>(() => {
    const u = getSavedUser();
    return !!u?.isAdmin;
  });
  // If we already have saved user and token, don't block the screen with fullscreen loader!
  const [isLoading, setIsLoading] = useState<boolean>(() => !getStoredToken() || !getSavedUser());

  const fetchProfile = async (isInitial = false) => {
    try {
      if (isInitial && !user) {
        setIsLoading(true);
      }
      const res = await api.getMe();
      if (res.success) {
        setUser(res.user);
        setFamily(res.family);
        setMembers(res.members || []);
        localStorage.setItem('nmk_user', JSON.stringify(res.user));
        if (res.family) localStorage.setItem('nmk_family', JSON.stringify(res.family));
        if (res.members) localStorage.setItem('nmk_members', JSON.stringify(res.members));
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
      if (isUnauthorized) {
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
      localStorage.setItem('nmk_user', JSON.stringify(res.user));
      if (res.family) localStorage.setItem('nmk_family', JSON.stringify(res.family));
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
      localStorage.setItem('nmk_user', JSON.stringify(res.user));
      await fetchProfile();
    }
  };

  const logout = () => {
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
