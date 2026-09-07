import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User } from '../types.js';
import { getAuthStatus, logout as apiLogout, setStoredToken, getStoredToken } from '../api.js';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  setupNeeded: boolean;
  isAuthenticated: boolean;
  setUser: (user: User | null) => void;
  setSetupNeeded: (needed: boolean) => void;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [setupNeeded, setSetupNeeded] = useState<boolean>(false);

  const checkAuth = async () => {
    try {
      const status = await getAuthStatus();
      setSetupNeeded(status.setupNeeded);
      setUser(status.user);
    } catch (err) {
      console.error('Failed to check auth status:', err);
      // In case of error, if we have no token, user stays null
      if (!getStoredToken()) {
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkAuth();

    const handleUnauthorized = () => {
      setUser(null);
    };

    window.addEventListener('pantry:unauthorized', handleUnauthorized);
    return () => {
      window.removeEventListener('pantry:unauthorized', handleUnauthorized);
    };
  }, []);

  const handleLogout = async () => {
    try {
      await apiLogout();
    } catch (err) {
      console.error('Error during logout:', err);
    } finally {
      setStoredToken(null);
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        setupNeeded,
        isAuthenticated: !!user,
        setUser,
        setSetupNeeded,
        logout: handleLogout,
        checkAuth
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
