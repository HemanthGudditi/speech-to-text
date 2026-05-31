import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' }
});

// Auto-attach token on every request
api.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Handle 401 globally
api.interceptors.response.use(
  res => res,
  err => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
};

export const transcriptionAPI = {
  upload: (formData) => api.post('/transcriptions/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }),
  getAll: () => api.get('/transcriptions'),
  getOne: (id) => api.get(`/transcriptions/${id}`),
  delete: (id) => api.delete(`/transcriptions/${id}`),
  download: (id) => api.get(`/transcriptions/${id}/download`, { responseType: 'blob' }),
};

export const userAPI = {
  getProfile: () => api.get('/user/profile'),
};

export default api;
