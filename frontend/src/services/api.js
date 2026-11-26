import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach JWT token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('tracechain_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for auth errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      // Don't auto-redirect if checking public verify or if already on login
      if (!window.location.pathname.startsWith('/verify') && !window.location.pathname.startsWith('/login')) {
        localStorage.removeItem('tracechain_token');
        localStorage.removeItem('tracechain_user');
      }
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  login: (credentials) => api.post('/auth/login', credentials),
  register: (userData) => api.post('/auth/register', userData),
  getMe: () => api.get('/auth/me'),
  updateWallet: (data) => api.post('/auth/wallet', data),
};

export const productApi = {
  getProducts: () => api.get('/products'),
  getProduct: (id) => api.get(`/products/${id}`),
  createProduct: (data) => api.post('/products', data),
  transferProduct: (id, data) => api.post(`/products/${id}/transfer`, data),
  updateProductStatus: (id, data) => api.post(`/products/${id}/status`, data),
  getProductHistory: (id) => api.get(`/products/${id}/history`),
  verifyProduct: (id, recordScan = true) =>
  api.get(`/products/${id}/verify`, {
    params: { record_scan: recordScan }
  }),
};

export const qrApi = {
  generateQR: (productId) => api.post(`/qr/generate/${productId}`),
  scanQR: (payload) => api.post('/qr/scan', payload),
};

export const adminApi = {
  getStatistics: () => api.get('/admin/statistics'),
  getTransactions: () => api.get('/transactions'),
  getUsers: () => api.get('/users'),
  getStatus: () => api.get('/status'),
};

export default api;
