import api from './api';

export interface Project {
  project_id: number;
  name: string;
  description: string | null;
  start_date: string | null;
  end_date: string | null;
  status: string;
  type: string;
  created_by: number | null;
  created_at: string;
  task_count: number;
}

export interface ProjectCreate {
  name: string;
  description?: string;
  start_date?: string;
  end_date?: string;
  status?: string;
  type?: string;
}

export interface Task {
  task_id: number;
  project_id: number | null;
  name: string;
  description: string | null;
  assignee_id: number | null;
  assignee_name: string | null;
  assignee_position: string | null;
  project_name: string | null;
  status: string;
  type: string;
  priority: string;
  start_date: string | null;
  end_date: string | null;
  tags: string | null;
  estimated_hours: number;
  logged_hours: number;
  created_at: string;
}

export interface TaskCreate {
  project_id?: number;
  name: string;
  description?: string;
  assignee_id?: number;
  status?: string;
  type?: string;
  priority?: string;
  start_date?: string;
  end_date?: string;
  tags?: string;
  estimated_hours?: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
}

export const projectApi = {
  list: (params?: Record<string, string | number>) => api.get<PaginatedResponse<Project>>('/projects', { params }),
  get: (id: number) => api.get<Project>(`/projects/${id}`),
  create: (data: ProjectCreate) => api.post<Project>('/projects', data),
  update: (id: number, data: Partial<ProjectCreate>) => api.put<Project>(`/projects/${id}`, data),
  delete: (id: number) => api.delete(`/projects/${id}`),
};

export const taskApi = {
  list: (params?: Record<string, string | number>) => api.get<PaginatedResponse<Task>>('/tasks', { params }),
  get: (id: number) => api.get<Task>(`/tasks/${id}`),
  create: (data: TaskCreate) => api.post<Task>('/tasks', data),
  update: (id: number, data: Partial<TaskCreate>) => api.put<Task>(`/tasks/${id}`, data),
  delete: (id: number) => api.delete(`/tasks/${id}`),
  worklogs: (id: number) => api.get(`/tasks/${id}/worklogs`),
};
