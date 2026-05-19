import api from './api';

export interface LoginData {
  email: string;
  password: string;
}

export interface RegisterData {
  name: string;
  email: string;
  password: string;
  role?: string;
  position?: string;
  department?: string;
}

export interface User {
  user_id: number;
  name: string;
  email: string;
  role: string;
  position: string;
  department: string | null;
  status: string;
  avatar: string | null;
  created_at: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
}

export const authApi = {
  login: (data: LoginData) => api.post('/auth/login', data),
  register: (data: RegisterData) => api.post('/auth/register', data),
  getMe: () => api.get('/auth/me'),
};

export const userApi = {
  list: (params?: Record<string, string | number>) => api.get<PaginatedResponse<User>>('/users', { params }),
  get: (id: number) => api.get(`/users/${id}`),
  create: (data: RegisterData) => api.post('/users', data),
  update: (id: number, data: Partial<User & { password?: string }>) => api.put(`/users/${id}`, data),
  delete: (id: number) => api.delete(`/users/${id}`),
};
