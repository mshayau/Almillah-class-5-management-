import React, { createContext, useContext, useState, useEffect } from 'react';
import { AuthUser, Student } from '../types';
import { authenticateStudent, STUDENT_CREDENTIALS } from '../data/studentCredentials';
import { INITIAL_STUDENTS } from '../data/initialData';

export const AUTHORIZED_EMAIL = 'mohdshayau46@gmail.com';
export const AUTHORIZED_PASSWORD = 'mohd123';

const AUTH_STORAGE_KEY = 'al_millah_auth_session_v2';
const TOKEN_STORAGE_KEY = 'al_millah_auth_token_v2';

interface AuthContextType {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isStudent: boolean;
  isTeacherOrAdmin: boolean;
  token: string | null;
  login: (identifier: string, pass: string, role?: 'teacher' | 'admin' | 'student' | 'parent') => Promise<{ success: boolean; error?: string }>;
  loginAsStudent: (studentId: string) => void;
  logout: () => void;
  quickDemoLogin: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const saved = localStorage.getItem(AUTH_STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.error('Error loading session', e);
    }
    return null;
  });

  const [token, setToken] = useState<string | null>(() => {
    try {
      return localStorage.getItem(TOKEN_STORAGE_KEY);
    } catch (_) {
      return null;
    }
  });

  const isAuthenticated = !!user;
  const isStudent = user?.role === 'student';
  const isTeacherOrAdmin = user?.role === 'head_teacher' || user?.role === 'teacher' || user?.role === 'admin';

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

    // Attempt Server-Side Login first if available
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: cleanId, password: cleanPass, role: preferredRole })
      });

      if (response.ok) {
        const data = await response.json();
        if (data.success && data.user) {
          const authenticatedUser: AuthUser = {
            ...data.user,
            token: data.token
          };
          setUser(authenticatedUser);
          setToken(data.token || null);
          try {
            localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(authenticatedUser));
            if (data.token) {
              localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
            }
          } catch (_) {}
          return { success: true };
        }
      }
    } catch (_) {
      // Fallback to client-side credential validation if server endpoint is in-transition
    }

    // Client-side fallback authentication:
    // 1. Teacher/Admin Login
    if (
      preferredRole !== 'student' &&
      (cleanId === AUTHORIZED_EMAIL.toLowerCase() || cleanId === 'admin@almillah.edu.ng' || cleanId === 'teacher') &&
      cleanPass === AUTHORIZED_PASSWORD
    ) {
      const authenticatedUser: AuthUser = {
        email: AUTHORIZED_EMAIL,
        name: "Ustadh Mohd Shaya'u",
        arabicName: 'الشيخ أ. محمد شايعو',
        role: 'head_teacher',
        title: 'Class Five Supervisor & Qur’an Teacher',
        loginTime: new Date().toISOString()
      };

      setUser(authenticatedUser);
      try {
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(authenticatedUser));
      } catch (e) {
        console.error('Failed to save session', e);
      }
      return { success: true };
    }

    // 2. Student Portal Login
    const studentAuth = authenticateStudent(cleanId, cleanPass);
    if (studentAuth.success && studentAuth.student) {
      const std = studentAuth.student;
      const studentUser: AuthUser = {
        email: std.parentEmail || `${std.id}@student.almillah.edu.ng`,
        name: std.fullName,
        arabicName: std.arabicName,
        role: 'student',
        title: `Student • Class Five (Roll #${std.rollNumber})`,
        loginTime: new Date().toISOString(),
        studentId: std.id,
        rollNumber: std.rollNumber
      };

      setUser(studentUser);
      try {
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(studentUser));
      } catch (e) {
        console.error('Failed to save student session', e);
      }
      return { success: true };
    }

    return { 
      success: false, 
      error: studentAuth.error || 'Invalid credentials. Please check your Student ID, Email or Password.' 
    };
  };

  const loginAsStudent = (studentId: string) => {
    const student = INITIAL_STUDENTS.find(s => s.id === studentId) || INITIAL_STUDENTS[0];
    const studentUser: AuthUser = {
      email: student.parentEmail || `${student.id}@student.almillah.edu.ng`,
      name: student.fullName,
      arabicName: student.arabicName,
      role: 'student',
      title: `Student • Class Five (Roll #${student.rollNumber})`,
      loginTime: new Date().toISOString(),
      studentId: student.id,
      rollNumber: student.rollNumber
    };

    setUser(studentUser);
    try {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(studentUser));
    } catch (_) {}
  };

  const quickDemoLogin = () => {
    login(AUTHORIZED_EMAIL, AUTHORIZED_PASSWORD, 'teacher');
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    } catch (e) {
      console.error('Failed to clear session', e);
    }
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
        loginAsStudent,
        logout,
        quickDemoLogin,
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
