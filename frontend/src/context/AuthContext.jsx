import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi } from '../services/endpoints';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('campusslot_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem('campusslot_token')));

  const persistSession = useCallback((nextUser, token) => {
    if (token) localStorage.setItem('campusslot_token', token);
    if (nextUser) localStorage.setItem('campusslot_user', JSON.stringify(nextUser));
    setUser(nextUser);
  }, []);

  const clearSession = useCallback(() => {
    localStorage.removeItem('campusslot_token');
    localStorage.removeItem('campusslot_user');
    setUser(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    const token = localStorage.getItem('campusslot_token');
    if (!token) {
      setLoading(false);
      return null;
    }
    try {
      const data = await authApi.me();
      localStorage.setItem('campusslot_user', JSON.stringify(data.user));
      setUser(data.user);
      return data.user;
    } catch {
      clearSession();
      return null;
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const login = async (credentials) => {
    const data = await authApi.login(credentials);
    persistSession(data.user, data.token);
    return data.user;
  };

  const loginWithOtp = async (email, otp) => {
    const data = await authApi.verifyOtp({ email, otp });
    persistSession(data.user, data.token);
    return data.user;
  };

  const register = async (payload) => {
    const data = await authApi.register(payload);
    persistSession(data.user, data.token);
    return data.user;
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch {
      // Ignore network errors on stateless JWT logout
    } finally {
      clearSession();
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        login,
        loginWithOtp,
        register,
        logout,
        refreshProfile,
        setUser: (u) => persistSession(u, null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
