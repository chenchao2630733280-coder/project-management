import api from './api';

export interface StatisticItem {
  entity_id: number;
  entity_name: string | null;
  entity_type: string;
  period: string;
  period_start: string | null;
  period_end: string | null;
  metric: string;
  value: number;
  task_type: string | null;
}

export interface OverviewData {
  total_users: number;
  total_projects: number;
  total_tasks: number;
  done_tasks: number;
  in_progress_tasks: number;
  delayed_tasks: number;
  week_hours: number;
  task_completion_rate: number;
}

export interface ProjectProgressItem {
  project_id: number;
  name: string;
  total_tasks: number;
  done_tasks: number;
  delayed_tasks: number;
  completion_rate: number;
  start_date: string | null;
  end_date: string | null;
}

export interface WorkloadHeatmapItem {
  user_id: number;
  user_name: string;
  date: string;
  hours: number;
}

export interface PositionHoursItem {
  position: string;
  date: string;
  hours: number;
}

export interface HoursDeviationItem {
  task_id: number;
  task_name: string;
  project_name: string | null;
  estimated_hours: number;
  logged_hours: number;
  deviation: number;
}

export interface BurndownItem {
  date: string;
  ideal_remaining: number;
  actual_remaining: number;
}

export interface GanttTaskItem {
  task_id: number;
  name: string;
  project_name: string | null;
  assignee_name: string | null;
  assignee_position: string | null;
  start_date: string | null;
  end_date: string | null;
  status: string;
  progress: number;
}

export interface GanttMemberItem {
  user_id: number;
  name: string;
  position: string;
  tasks: GanttTaskItem[];
}

export interface GanttProjectItem {
  project_id: number;
  name: string;
  tasks: GanttTaskItem[];
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
}

export const statisticApi = {
  get: (params?: Record<string, string | number>) => api.get('/statistics', { params }),
  overview: () => api.get('/statistics/overview'),
  projectProgress: () => api.get<ProjectProgressItem[]>('/statistics/project-progress'),
  taskTypeDistribution: () => api.get('/statistics/task-type-distribution'),
  hoursTrend: (days?: number) => api.get('/statistics/hours-trend', { params: { days } }),
  workloadHeatmap: (days?: number) => api.get<WorkloadHeatmapItem[]>('/statistics/workload-heatmap', { params: { days } }),
  positionHours: (days?: number) => api.get<PositionHoursItem[]>('/statistics/position-hours', { params: { days } }),
  hoursDeviation: (projectId?: number) => api.get<HoursDeviationItem[]>('/statistics/hours-deviation', { params: projectId ? { project_id: projectId } : {} }),
  projectBurndown: (projectId: number) => api.get<BurndownItem[]>('/statistics/project-burndown', { params: { project_id: projectId } }),
};

export const ganttApi = {
  byMember: (position?: string) => api.get('/gantt/by-member', { params: position ? { position } : {} }),
  byProject: () => api.get('/gantt/by-project'),
};

export const notificationApi = {
  list: (params?: Record<string, string | number | boolean>) => api.get<PaginatedResponse<NotificationItem>>('/notifications', { params }),
  create: (data: { user_id: number; title: string; content?: string; type?: string }) => api.post('/notifications', data),
  markRead: (id: number) => api.put(`/notifications/${id}/read`),
  markAllRead: () => api.put('/notifications/read-all'),
  unreadCount: () => api.get('/notifications/unread-count'),
};

interface NotificationItem {
  notification_id: number;
  title: string;
  content: string | null;
  type: string;
  is_read: boolean;
  created_at: string;
}
