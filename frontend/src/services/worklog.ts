import api from './api';

export interface WorkLog {
  log_id: number;
  user_id: number;
  user_name: string | null;
  task_id: number;
  task_name: string | null;
  date: string;
  hours: number;
  description: string | null;
  created_at: string;
  updated_at: string | null;
}

export interface WorkLogCreate {
  task_id: number;
  date: string;
  hours: number;
  description?: string;
}

export interface WeeklyReport {
  report_id: number;
  user_id: number;
  user_name: string | null;
  week_start: string;
  week_end: string;
  content: string | null;
  summary: string | null;
  plan_next_week: string | null;
  status: string;
  work_logs: WorkLog[] | null;
  created_at: string;
  updated_at: string | null;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
}

export const workLogApi = {
  list: (params?: Record<string, string | number>) => api.get<PaginatedResponse<WorkLog>>('/worklogs', { params }),
  get: (id: number) => api.get(`/worklogs/${id}`),
  create: (data: WorkLogCreate) => api.post('/worklogs', data),
  update: (id: number, data: Partial<WorkLogCreate>) => api.put(`/worklogs/${id}`, data),
  delete: (id: number) => api.delete(`/worklogs/${id}`),
};

export const weeklyReportApi = {
  list: (params?: Record<string, string | number>) => api.get<PaginatedResponse<WeeklyReport>>('/weeklyreports', { params }),
  get: (id: number) => api.get(`/weeklyreports/${id}`),
  update: (id: number, data: { summary?: string; plan_next_week?: string }) => api.put(`/weeklyreports/${id}`, data),
  submit: (id: number) => api.post(`/weeklyreports/${id}/submit`),
  generate: (data?: { week_start?: string; week_end?: string; user_id?: number }) => api.post('/weeklyreports/generate', data || {}),
};
