import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, setAuthToken } from '../services/api.js';
import { disconnectSocket } from '../services/socket.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [useDummyData, setUseDummyData] = useState(
    import.meta.env.VITE_USE_DUMMY_DATA === 'true'
  );
  const [oauthProviders, setOauthProviders] = useState({ google: false, github: false });

  const refreshConfig = useCallback(async () => {
    try {
      const { data } = await api.get('/config');
      if (typeof data?.data?.useDummyData === 'boolean') {
        setUseDummyData(data.data.useDummyData);
      }
      if (data?.data?.oauth) {
        setOauthProviders(data.data.oauth);
      }
    } catch {
      // Keep fallback from VITE_USE_DUMMY_DATA
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.data.user);
      return data.data.user;
    } catch {
      setUser(null);
      setAuthToken(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshConfig();
    refreshUser();
  }, [refreshConfig, refreshUser]);

  const login = useCallback(async (credentials) => {
    const { data } = await api.post('/auth/login', credentials);
    if (data.data.token) {
      setAuthToken(data.data.token);
    }
    setUser(data.data.user);
    return data.data.user;
  }, []);

  const register = useCallback(async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    if (data.data.token) {
      setAuthToken(data.data.token);
    }
    setUser(data.data.user);
    return data.data.user;
  }, []);

  const exchangeOAuthCode = useCallback(async (code) => {
    const { data } = await api.post('/auth/oauth/exchange', { code });
    if (data.data.token) {
      setAuthToken(data.data.token);
    }
    setUser(data.data.user);
    return data.data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore
    }
    disconnectSocket();
    setAuthToken(null);
    setUser(null);
  }, []);

  const updateUserState = useCallback((nextUser) => {
    setUser(nextUser);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        useDummyData,
        dataMode: useDummyData ? 'dummy' : 'real',
        oauthProviders,
        login,
        register,
        exchangeOAuthCode,
        logout,
        refreshUser,
        updateUserState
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
