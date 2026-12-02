import React, { createContext, useContext, useState, useEffect } from 'react';
import { AuthUser } from '../types';
import {
  apiFetch,
  ApiError,
  AUTH_SESSION_STORAGE_KEY,
  clearAuthStorage,
  getStoredAuthToken,
  setStoredAuthToken
} from '../utils/apiClient';

interface AuthContextType {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isStudent: boolean;
  isTeacherOrAdmin: boolean;
  token: string | null;
  login: (
    identifier: string,
    pass: string,
    role?: 'teacher' | 'admin' | 'student' | 'parent'
  ) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface LoginApiResponse {
  success: boolean;
  token?: string;
  user?: AuthUser;
  error?: string;
}

interface VerifySessionResponse {
  success: boolean;
  user?: {
    userId: string;
    email: string;
    name: string;
    role: AuthUser['role'];
    studentId?: string;
    rollNumber?: number;
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() => getStoredAuthToken());

  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const storedToken = getStoredAuthToken();
      if (!storedToken) {
        return null;
      }
      const saved = localStorage.getItem(AUTH_SESSION_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as AuthUser;
        return { ...parsed, token: storedToken };
      }
    } catch (e) {
      console.error('Error loading session', e);
    }
    return null;
  });

  // Verify stored token with server on startup so invalid/expired tokens are cleared cleanly
  useEffect(() => {
    if (!token) {
      if (user) {
        setUser(null);
        clearAuthStorage();
      }
      return;
    }

    let cancelled = false;
    apiFetch<VerifySessionResponse>('/api/auth/me', { token })
      .then((res) => {
        if (!cancelled && (!res.success || !res.user)) {
          setUser(null);
          setToken(null);
          clearAuthStorage();
        }
      })
      .catch((err) => {
        if (!cancelled && err instanceof ApiError && err.status === 401) {
          setUser(null);
          setToken(null);
          clearAuthStorage();
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const isAuthenticated = Boolean(user && token);
  const isStudent = user?.role === 'student';
  const isTeacherOrAdmin =
    user?.role === 'head_teacher' || user?.role === 'teacher' || user?.role === 'admin';

  const login = async (
    identifier: string,
    pass: string,
    preferredRole?: 'teacher' | 'admin' | 'student' | 'parent'
  ): Promise<{ success: boolean; error?: string }> => {
    const cleanId = identifier.trim().toLowerCase();
    const cleanPass = pass.trim();

    if (!cleanId || !cleanPass) {
      return {
        success: false,
        error: 'Please provide your ID or email, and password.'
      };
    }

    try {
      const data = await apiFetch<LoginApiResponse>('/api/auth/login', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({
          identifier: cleanId,
          password: cleanPass,
          role: preferredRole
        })
      });

      if (!data.success || !data.user || !data.token) {
        return {
          success: false,
          error: data.error || 'Server did not issue an authentication token.'
        };
      }

      const authenticatedUser: AuthUser = {
        ...data.user,
        token: data.token
      };

      setUser(authenticatedUser);
      setToken(data.token);
      setStoredAuthToken(data.token);

      try {
        // Persist non-sensitive user profile state separately from the token key
        const { token: _omitToken, ...profileWithoutToken } = authenticatedUser;
        localStorage.setItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify(profileWithoutToken));
      } catch (storageErr) {
        console.error('Failed to save session metadata', storageErr);
      }

      return { success: true };
    } catch (err) {
      if (err instanceof ApiError) {
        return {
          success: false,
          error: err.message
        };
      }
      return {
        success: false,
        error: 'Authentication failed. Please check your credentials and connection.'
      };
    }
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    clearAuthStorage();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        isStudent,
        isTeacherOrAdmin,
        token,
        login,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
