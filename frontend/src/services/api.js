import axios from 'axios';

export function resolveApiBaseUrl(rawUrl = import.meta.env.VITE_API_BASE_URL) {
  if (!rawUrl || !String(rawUrl).trim()) {
    return '/api';
  }
  const trimmed = String(rawUrl).trim().replace(/\/+$/, '');
  return trimmed.endsWith('/api') ? trimmed : `${trimmed}/api`;
}

const API_BASE_URL = resolveApiBaseUrl();

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('campusslot_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;
