import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('up_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && !err.config?.url?.includes('/auth/')) {
      localStorage.removeItem('up_token');
      window.dispatchEvent(new Event('up_unauthorized'));
    }
    return Promise.reject(err);
  }
);

export const authAPI = {
  employeeLogin: (email, password) => api.post('/auth/login', { email, password }),
  adminLogin: (email, password) => api.post('/auth/admin/login', { email, password }),
  me: () => api.get('/auth/me'),
  getSessions: () => api.get('/auth/sessions'),
  updateProfile: (data) => api.patch('/auth/profile', data),
  changePassword: (data) => api.patch('/auth/change-password', data),
};

export const adminAPI = {
  getStats: () => api.get('/admin/stats'),
  getUsers: () => api.get('/admin/users'),
  createUser: (data) => api.post('/admin/users', data),
  updateUser: (id, data) => api.patch(`/admin/users/${id}`, data),
  deleteUser: (id) => api.delete(`/admin/users/${id}`),
  globalSearch: (q) => api.get('/admin/search', { params: { q } }),
  getActivityLogs: (params) => api.get('/admin/activity', { params }),
  getRenewals: () => api.get('/admin/renewals'),
};

export const projectAPI = {
  list: (params) => api.get('/projects', { params }),
  create: (data) => api.post('/projects', data),
  get: (id) => api.get(`/projects/${id}`),
  update: (id, data) => api.put(`/projects/${id}`, data),
  remove: (id) => api.delete(`/projects/${id}`),

  addCredential: (projectId, data) => api.post(`/projects/${projectId}/credentials`, data),
  updateCredential: (projectId, credId, data) =>
    api.put(`/projects/${projectId}/credentials/${credId}`, data),
  deleteCredential: (projectId, credId) =>
    api.delete(`/projects/${projectId}/credentials/${credId}`),

  uploadFiles: (projectId, formData) =>
    api.post(`/projects/${projectId}/files`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  deleteFile: (projectId, fileId) => api.delete(`/projects/${projectId}/files/${fileId}`),
  addRenewal: (projectId, data) => api.post(`/projects/${projectId}/renewals`, data),
  deleteRenewal: (projectId, renewalId) =>
    api.delete(`/projects/${projectId}/renewals/${renewalId}`),
  getFileUrl: (projectId, fileId, inline = false) => {
    const token = localStorage.getItem('up_token') || '';
    return `${API_BASE}/projects/${projectId}/files/${fileId}?token=${encodeURIComponent(
      token
    )}${inline ? '&inline=true' : ''}`;
  },
};

export default api;
