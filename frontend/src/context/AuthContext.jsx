import React, { createContext, useContext, useState, useEffect } from 'react';
import { authApi } from '../services/api';

const AuthContext = createContext(null);

export const DEMO_CREDENTIALS = [
  { role: 'ADMIN', name: 'Alex Admin', email: 'admin@example.com', badge: 'Admin', desc: 'System supervisor & global metrics' },
  { role: 'MANUFACTURER', name: 'Maria Manufacturer', email: 'manufacturer@example.com', badge: 'Manufacturer', desc: 'Register products & batch minting' },
  { role: 'SUPPLIER', name: 'Sam Supplier', email: 'supplier@example.com', badge: 'Supplier', desc: 'Accept batches & forward freight' },
  { role: 'DISTRIBUTOR', name: 'David Distributor', email: 'distributor@example.com', badge: 'Distributor', desc: 'Regional transit & retailer dispatch' },
  { role: 'RETAILER', name: 'Rachel Retailer', email: 'retailer@example.com', badge: 'Retailer', desc: 'Receive stock & shelf sale' },
  { role: 'CUSTOMER', name: 'Charlie Customer', email: 'customer@example.com', badge: 'Customer', desc: 'Scan & verify product authenticity' },
];

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('tracechain_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem('tracechain_token') || null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (token && !user) {
      authApi.getMe()
        .then((res) => {
          setUser(res.data);
          localStorage.setItem('tracechain_user', JSON.stringify(res.data));
        })
        .catch(() => {
          logout();
        });
    }
  }, [token]);

  const login = async (email, password) => {
    setIsLoading(true);
    try {
      const res = await authApi.login({ email, password });
      const { access_token, user: userData } = res.data;
      setToken(access_token);
      setUser(userData);
      localStorage.setItem('tracechain_token', access_token);
      localStorage.setItem('tracechain_user', JSON.stringify(userData));
      return { success: true, user: userData };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.detail || 'Invalid email or password.'
      };
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (userData) => {
    setIsLoading(true);
    try {
      const res = await authApi.register(userData);
      const { access_token, user: newUser } = res.data;
      setToken(access_token);
      setUser(newUser);
      localStorage.setItem('tracechain_token', access_token);
      localStorage.setItem('tracechain_user', JSON.stringify(newUser));
      return { success: true, user: newUser };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.detail || 'Registration failed.'
      };
    } finally {
      setIsLoading(false);
    }
  };

  const switchDemoUser = async (roleName) => {
    const demo = DEMO_CREDENTIALS.find((d) => d.role.toUpperCase() === roleName.toUpperCase());
    if (demo) {
      return await login(demo.email, 'Password123!');
    }
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('tracechain_token');
    localStorage.removeItem('tracechain_user');
  };
  const updateUser = (updatedUser) => {
  setUser(updatedUser);
  localStorage.setItem('tracechain_user', JSON.stringify(updatedUser));
};

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        role: user?.role || 'GUEST',
        isAuthenticated: !!token && !!user,
        isLoading,
        login,
        register,
        logout,
        updateUser,
        switchDemoUser,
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
