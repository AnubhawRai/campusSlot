import api from './api';

export const authApi = {
  register: (data) => api.post('/auth/register', data).then((r) => r.data.data),
  login: (data) => api.post('/auth/login', data).then((r) => r.data.data),
  requestOtp: (email) => api.post('/auth/otp/request', { email }).then((r) => r.data.data),
  verifyOtp: (data) => api.post('/auth/otp/verify', data).then((r) => r.data.data),
  logout: () => api.post('/auth/logout').then((r) => r.data.data),
  me: () => api.get('/auth/me').then((r) => r.data.data),
  updateMe: (data) => api.patch('/auth/me', data).then((r) => r.data.data),
};

export const resourcesApi = {
  list: (params = {}) => api.get('/resources', { params }).then((r) => r.data.data),
  get: (id, params = {}) => api.get(`/resources/${id}`, { params }).then((r) => r.data.data),
  create: (data) => api.post('/resources', data).then((r) => r.data.data),
  update: (id, data) => api.patch(`/resources/${id}`, data).then((r) => r.data.data),
  deactivate: (id) => api.delete(`/resources/${id}`).then((r) => r.data.data),
};

export const bookingsApi = {
  list: (params = {}) => api.get('/bookings', { params }).then((r) => r.data.data),
  get: (id) => api.get(`/bookings/${id}`).then((r) => r.data.data),
  create: (data) => api.post('/bookings', data).then((r) => r.data.data),
  checkConflicts: (data) => api.post('/bookings/check-conflicts', data).then((r) => r.data.data),
  approve: (id) => api.patch(`/bookings/${id}/approve`).then((r) => r.data.data),
  reject: (id, reason) => api.patch(`/bookings/${id}/reject`, { reason }).then((r) => r.data.data),
  cancel: (id, reason) => api.patch(`/bookings/${id}/cancel`, { reason }).then((r) => r.data.data),
};

export const notificationsApi = {
  list: () => api.get('/notifications').then((r) => r.data.data),
  markRead: (id) => api.patch(`/notifications/${id}/read`).then((r) => r.data.data),
  markAllRead: () => api.patch('/notifications/read-all').then((r) => r.data.data),
};

export const analyticsApi = {
  overview: (days = 14) => api.get('/analytics/overview', { params: { days } }).then((r) => r.data.data),
  auditLogs: (limit = 50) => api.get('/analytics/audit-logs', { params: { limit } }).then((r) => r.data.data),
};

export const usersApi = {
  list: (params = {}) => api.get('/users', { params }).then((r) => r.data.data),
  update: (id, data) => api.patch(`/users/${id}`, data).then((r) => r.data.data),
};

export const advisorApi = {
  recommend: (prompt) => api.post('/advisor/recommend', { prompt }).then((r) => r.data.data),
};
