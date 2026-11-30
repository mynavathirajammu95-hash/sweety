import { createContext, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken } from './api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(getToken()));

  // On page load, check whether the saved token is still valid
  useEffect(() => {
    if (!getToken()) return;
    api
      .me()
      .then((res) => setUser(res.user))
      .catch(() => setToken(null))
      .finally(() => setLoading(false));
  }, []);

  // The API helper fires this event when the server says the token expired
  useEffect(() => {
    const onLogout = () => setUser(null);
    window.addEventListener('sweety:logout', onLogout);
    return () => window.removeEventListener('sweety:logout', onLogout);
  }, []);

  async function login(credentials) {
    const res = await api.login(credentials);
    setToken(res.token);
    setUser(res.user);
  }

  async function register(details) {
    const res = await api.register(details);
    setToken(res.token);
    setUser(res.user);
  }

  function logout() {
    setToken(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
