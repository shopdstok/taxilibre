import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import * as SecureStore from 'expo-secure-store';
import axios from 'axios';
import { API_BASE_URL } from '../config/api';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);

  // Configure axios defaults
  useEffect(() => {
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    } else {
      delete axios.defaults.headers.common['Authorization'];
    }
  }, [token]);

  // Check authentication on app start
  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const storeAuthData = async (token, refreshToken, user) => {
    try {
      // Store sensitive data using SecureStore
      await SecureStore.setItemAsync('taxilibre_token', token);
      await SecureStore.setItemAsync('taxilibre_refresh_token', refreshToken);
      await SecureStore.setItemAsync('taxilibre_user', JSON.stringify(user));
    } catch (error) {
      console.error('Failed to store authentication data:', error);
    }
  };

  const retrieveAuthData = useCallback(async () => {
    try {
      // Retrieve sensitive data using SecureStore
      const storedToken = await SecureStore.getItemAsync('taxilibre_token');
      const storedRefreshToken = await SecureStore.getItemAsync('taxilibre_refresh_token');
      const storedUser = await SecureStore.getItemAsync('taxilibre_user');
      return { token: storedToken, refreshToken: storedRefreshToken, user: storedUser ? JSON.parse(storedUser) : null };
    } catch (error) {
      console.error('Failed to retrieve authentication data:', error);
      return { token: null, user: null };
    }
  }, []);

  const removeAuthData = useCallback(async () => {
    try {
      // Remove sensitive data using SecureStore
      await SecureStore.deleteItemAsync('taxilibre_token');
      await SecureStore.deleteItemAsync('taxilibre_refresh_token');
      await SecureStore.deleteItemAsync('taxilibre_user');
    } catch (error) {
      console.error('Failed to remove authentication data:', error);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      // Call logout endpoint if token exists
      if (token) {
        const storedRefreshToken = await SecureStore.getItemAsync('taxilibre_refresh_token');
        await axios.post(`${API_BASE_URL}/v1/auth/logout`, { refreshToken: storedRefreshToken });
      }
    } catch (error) {
      console.error('Logout request failed:', error);
    } finally {
      // Clear state
      setUser(null);
      setToken(null);
      setIsAuthenticated(false);

      // Clear secure storage
      await removeAuthData();

      // Clear axios headers
      delete axios.defaults.headers.common['Authorization'];
    }
  }, [token, removeAuthData]);

  const checkAuth = useCallback(async () => {
    try {
      setLoading(true);
      const { token: storedToken, user: storedUser } = await retrieveAuthData();

      if (storedToken && storedUser) {
        setToken(storedToken);
        setUser(storedUser);
        setIsAuthenticated(true);
        
        // Verify token is still valid
        try {
          const response = await axios.get(`${API_BASE_URL}/v1/auth/profile`);
          if (response.data.success) {
            setUser(response.data.data.user);
            // Update stored user with fresh data
            await SecureStore.setItemAsync('taxilibre_user', JSON.stringify(response.data.data.user));
          } else {
            await logout();
          }
        } catch {
          await logout();
        }
      }
    } catch {
      await logout();
    } finally {
      setLoading(false);
    }
  }, [logout, retrieveAuthData]);

  const login = async (email, password) => {
    try {
      setLoading(true);
      const response = await axios.post(`${API_BASE_URL}/v1/auth/login`, {
        email,
        password
      });

      if (response.data.success) {
        const { user: userData, tokens } = response.data.data;
        const newToken = tokens.accessToken;
        
        // Store in state
        setUser(userData);
        setToken(newToken);
        setIsAuthenticated(true);
        
        // Store securely
        await storeAuthData(newToken, tokens.refreshToken, userData);
        
        return { success: true };
      } else {
        return { 
          success: false, 
          error: response.data.message || 'Login failed' 
        };
      }
    } catch (error) {
      return { 
        success: false, 
        error: error.response?.data?.message || 'Network error' 
      };
    } finally {
      setLoading(false);
    }
  };

  const register = async (userData) => {
    try {
      setLoading(true);
      const response = await axios.post(`${API_BASE_URL}/v1/auth/register`, userData);

      if (response.data.success) {
        const { user: newUser, tokens } = response.data.data;
        const newToken = tokens.accessToken;
        
        // Store in state
        setUser(newUser);
        setToken(newToken);
        setIsAuthenticated(true);
        
        // Store securely
        await storeAuthData(newToken, tokens.refreshToken, newUser);
        
        return { success: true };
      } else {
        return { 
          success: false, 
          error: response.data.message || 'Registration failed' 
        };
      }
    } catch (error) {
      return { 
        success: false, 
        error: error.response?.data?.message || 'Network error' 
      };
    } finally {
      setLoading(false);
    }
  };

  const updateProfile = async (profileData) => {
    try {
      const response = await axios.put(`${API_BASE_URL}/v1/users/profile`, profileData);
      
      if (response.data.success) {
        const updatedUser = response.data.data.user;
        setUser(updatedUser);
        // Update secure storage
        await SecureStore.setItemAsync('taxilibre_user', JSON.stringify(updatedUser));
        
        return { success: true };
      } else {
        return { 
          success: false, 
          error: response.data.message || 'Update failed' 
        };
      }
    } catch (error) {
      return { 
        success: false, 
        error: error.response?.data?.message || 'Network error' 
      };
    }
  };

  const refreshToken = async () => {
    try {
      const storedRefreshToken = await SecureStore.getItemAsync('taxilibre_refresh_token');
      if (!storedRefreshToken) throw new Error('Refresh token is missing');
      const response = await axios.post(`${API_BASE_URL}/v1/auth/refresh-token`, { refreshToken: storedRefreshToken });
      
      if (response.data.success) {
        const { accessToken: newToken, refreshToken: rotatedRefreshToken } = response.data.data.tokens;
        setToken(newToken);
        // Update secure storage
        await SecureStore.setItemAsync('taxilibre_token', newToken);
        await SecureStore.setItemAsync('taxilibre_refresh_token', rotatedRefreshToken);
        
        return { success: true };
      } else {
        await logout();
        return { success: false };
      }
    } catch {
      await logout();
      return { success: false };
    }
  };

  const value = {
    user,
    token,
    isAuthenticated,
    loading,
    login,
    register,
    logout,
    updateProfile,
    refreshToken,
    checkAuth
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};
