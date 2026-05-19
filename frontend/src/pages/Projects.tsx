import React, { useEffect, useState } from 'react';
import { Table, Button, Modal, Form, Input, Select, DatePicker, Tag, Space, message, Popconfirm, Card, Row, Col, InputNumber } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, ArrowLeftOutlined, ClockCircleOutlined, SearchOutlined, ReloadOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { projectApi, Project, ProjectCreate, PaginatedResponse } from '../services/project';
import { taskApi, Task, TaskCreate } from '../services/project';
import { workLogApi, WorkLog, WorkLogCreate } from '../services/worklog';
import { userApi, User } from '../services/auth';
import QuickWorklogEntry from '../components/QuickWorklogEntry';

const { TextArea } = Input;

const statusMap: Record<string, { color: string; label: string }> = {
  active: { color: 'green', label: '进行中' },
  archived: { color: 'default', label: '已归档' },
  completed: { color: 'blue', label: '已完成' },
};
const typeMap: Record<string, string> = { product: '产研项目', personal: '个人项目', other: '其他' };
const taskStatusMap: Record<string, { color: string; label: string }> = {
  todo: { color: 'default', label: '未开始' },
  in_progress: { color: 'processing', label: '进行中' },
  done: { color: 'success', label: '已完成' },
  delayed: { color: 'error', label: '延期' },
};
const taskTypeMap: Record<string, string> = { product: '产研任务', personal: '个人任务', other: '其他需求' };
const priorityMap: Record<string, { color: string; label: string }> = {
  low: { color: 'default', label: '低' },
  medium: { color: 'blue', label: '中' },
  high: { color: 'orange', label: '高' },
  urgent: { color: 'red', label: '紧急' },
};
const positionMap: Record<string, string> = { product: '产品', design: '设计', frontend: '前端', backend: '后端', test: '测试' };

const Projects: React.FC = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [workLogs, setWorkLogs] = useState<WorkLog[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [view, setView] = useState<'projects' | 'tasks' | 'worklogs'>('projects');
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  const [projectTotal, setProjectTotal] = useState(0);
  const [projectPage, setProjectPage] = useState(1);
  const [projectPageSize, setProjectPageSize] = useState(20);
  const [projectFilters, setProjectFilters] = useState<Record<string, string>>({});

  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [worklogModalOpen, setWorklogModalOpen] = useState(false);
  const [projectForm] = Form.useForm();
  const [taskForm] = Form.useForm();
  const [worklogForm] = Form.useForm();

  const fetchProjects = async (page = projectPage, size = projectPageSize, filterParams = projectFilters) => {
    setLoading(true);
    try {
      const skip = (page - 1) * size;
      const params: Record<string, string | number> = { skip, limit: size, ...filterParams };
      const res = await projectApi.list(params);
      const data = res.data as PaginatedResponse<Project>;
      setProjects(data.items);
      setProjectTotal(data.total);
    } catch { message.error('获取项目列表失败'); }
    finally { setLoading(false); }
  };

  const fetchTasks = async (projectId: number) => {
    setLoading(true);
    try {
      const res = await taskApi.list({ project_id: projectId, limit: 100 });
      const data = res.data as PaginatedResponse<Task>;
      setTasks(data.items);
    } catch { message.error('获取任务列表失败'); }
    finally { setLoading(false); }
  };

  const fetchWorkLogs = async (taskId: number) => {
    setLoading(true);
    try {
      const res = await taskApi.worklogs(taskId);
      setWorkLogs(res.data);
    } catch { message.error('获取工时列表失败'); }
    finally { setLoading(false); }
  };

  const fetchUsers = async () => {
    try {
      const res = await userApi.list({ limit: 100 });
      setUsers((res.data as PaginatedResponse<User>).items);
    } catch {}
  };

  useEffect(() => { fetchProjects(); fetchUsers(); }, []);

  const enterProject = (p: Project) => {
    setSelectedProject(p);
    setView('tasks');
    fetchTasks(p.project_id);
  };

  const enterTask = (t: Task) => {
    setSelectedTask(t);
    setView('worklogs');
    fetchWorkLogs(t.task_id);
  };

  const goBack = () => {
    if (view === 'worklogs') {
      setView('tasks');
      setSelectedTask(null);
      if (selectedProject) fetchTasks(selectedProject.project_id);
    } else if (view === 'tasks') {
      setView('projects');
      setSelectedProject(null);
      fetchProjects();
    }
  };

  const openCreateProject = () => { setEditingProject(null); projectForm.resetFields(); setProjectModalOpen(true); };
  const openEditProject = (p: Project) => {
    setEditingProject(p);
    projectForm.setFieldsValue({
      name: p.name, description: p.description, status: p.status, type: p.type,
      date_range: p.start_date && p.end_date ? [dayjs(p.start_date), dayjs(p.end_date)] : undefined,
    });
    setProjectModalOpen(true);
  };

  const handleProjectSubmit = async () => {
    try {
      const values = await projectForm.validateFields();
      const data: ProjectCreate = {
        name: values.name, description: values.description, status: values.status, type: values.type,
        start_date: values.date_range?.[0]?.toISOString(),
        end_date: values.date_range?.[1]?.toISOString(),
      };
      if (editingProject) { await projectApi.update(editingProject.project_id, data); message.success('更新成功'); }
      else { await projectApi.create(data); message.success('创建成功'); }
      setProjectModalOpen(false);
      fetchProjects();
    } catch {}
  };

  const openCreateTask = () => { setEditingTask(null); taskForm.resetFields(); taskForm.setFieldsValue({ project_id: selectedProject?.project_id }); setTaskModalOpen(true); };
  const openEditTask = (t: Task) => {
    setEditingTask(t);
    taskForm.setFieldsValue({
      name: t.name, description: t.description, project_id: t.project_id, assignee_id: t.assignee_id,
      status: t.status, type: t.type, priority: t.priority, estimated_hours: t.estimated_hours, tags: t.tags,
      date_range: t.start_date && t.end_date ? [dayjs(t.start_date), dayjs(t.end_date)] : undefined,
    });
    setTaskModalOpen(true);
  };

  const handleTaskSubmit = async () => {
    try {
      const values = await taskForm.validateFields();
      const data: TaskCreate = {
        name: values.name, description: values.description, project_id: values.project_id,
        assignee_id: values.assignee_id, status: values.status, type: values.type,
        priority: values.priority, estimated_hours: values.estimated_hours, tags: values.tags,
        start_date: values.date_range?.[0]?.toISOString(),
        end_date: values.date_range?.[1]?.toISOString(),
      };
      if (editingTask) { await taskApi.update(editingTask.task_id, data); message.success('更新成功'); }
      else { await taskApi.create(data); message.success('创建成功'); }
      setTaskModalOpen(false);
      if (selectedProject) fetchTasks(selectedProject.project_id);
    } catch {}
  };

  const openCreateWorklog = () => { worklogForm.resetFields(); worklogForm.setFieldsValue({ task_id: selectedTask?.task_id }); setWorklogModalOpen(true); };

  const handleWorklogSubmit = async () => {
    try {
      const values = await worklogForm.validateFields();
      const data: WorkLogCreate = {
        task_id: values.task_id, date: values.date.toISOString(), hours: values.hours, description: values.description,
      };
      await workLogApi.create(data);
      message.success('工时录入成功');
      setWorklogModalOpen(false);
      if (selectedTask) fetchWorkLogs(selectedTask.task_id);
    } catch {}
  };

  const handleProjectTableChange = (pagination: { current?: number; pageSize?: number }) => {
    const newPage = pagination.current || 1;
    const newSize = pagination.pageSize || 20;
    setProjectPage(newPage);
    setProjectPageSize(newSize);
    fetchProjects(newPage, newSize);
  };

  const projectColumns = [
    { title: '项目名称', dataIndex: 'name', key: 'name', render: (v: string, r: Project) => <a onClick={() => enterProject(r)}>{v}</a> },
    { title: '描述', dataIndex: 'description', key: 'description', ellipsis: true },
    { title: '类型', dataIndex: 'type', key: 'type', render: (v: string) => <Tag>{typeMap[v] || v}</Tag> },
    { title: '状态', dataIndex: 'status', key: 'status', render: (v: string) => <Tag color={statusMap[v]?.color}>{statusMap[v]?.label || v}</Tag> },
    { title: '任务数', dataIndex: 'task_count', key: 'task_count' },
    { title: '周期', key: 'period', render: (_: unknown, r: Project) => r.start_date ? `${dayjs(r.start_date).format('MM/DD')}~${dayjs(r.end_date).format('MM/DD')}` : '-' },
    {
      title: '操作', key: 'action', render: (_: unknown, record: Project) => (
        <Space>
          <Button type="link" icon={<EditOutlined />} onClick={(e) => { e.stopPropagation(); openEditProject(record); }} size="small">编辑</Button>
          <Popconfirm title="确定归档此项目？" onConfirm={async () => { await projectApi.delete(record.project_id); message.success('已归档'); fetchProjects(); }}>
            <Button type="link" danger size="small" onClick={(e) => e.stopPropagation()}>归档</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const taskColumns = [
    { title: '任务名称', dataIndex: 'name', key: 'name', render: (v: string, r: Task) => <a onClick={() => enterTask(r)}>{v}</a> },
    { title: '类型', dataIndex: 'type', key: 'type', render: (v: string) => <Tag>{taskTypeMap[v] || v}</Tag> },
    { title: '优先级', dataIndex: 'priority', key: 'priority', render: (v: string) => <Tag color={priorityMap[v]?.color}>{priorityMap[v]?.label || v}</Tag> },
    { title: '状态', dataIndex: 'status', key: 'status', render: (v: string) => <Tag color={taskStatusMap[v]?.color}>{taskStatusMap[v]?.label || v}</Tag> },
    { title: '负责人', key: 'assignee', render: (_: unknown, r: Task) => r.assignee_name ? `${r.assignee_name}${r.assignee_position ? `(${positionMap[r.assignee_position] || r.assignee_position})` : ''}` : '-' },
    { title: '工时', key: 'hours', render: (_: unknown, r: Task) => `${r.logged_hours}/${r.estimated_hours}h` },
    {
      title: '操作', key: 'action', render: (_: unknown, record: Task) => (
        <Space>
          <QuickWorklogEntry taskId={record.task_id} taskName={record.name} onSuccess={() => { if (selectedProject) fetchTasks(selectedProject.project_id); }} />
          <Button type="link" icon={<EditOutlined />} onClick={(e) => { e.stopPropagation(); openEditTask(record); }} size="small">编辑</Button>
          <Popconfirm title="确定删除？" onConfirm={async () => { await taskApi.delete(record.task_id); message.success('删除成功'); if (selectedProject) fetchTasks(selectedProject.project_id); }}>
            <Button type="link" danger size="small" onClick={(e) => e.stopPropagation()}>删除</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const worklogColumns = [
    { title: '日期', dataIndex: 'date', key: 'date', render: (v: string) => dayjs(v).format('YYYY-MM-DD') },
    { title: '成员', dataIndex: 'user_name', key: 'user_name' },
    { title: '工时(h)', dataIndex: 'hours', key: 'hours' },
    { title: '说明', dataIndex: 'description', key: 'description', ellipsis: true, render: (v: string | null) => v || '-' },
    {
      title: '操作', key: 'action', render: (_: unknown, record: WorkLog) => (
        <Space>
          <Button type="link" size="small" onClick={async () => {
            const newHours = prompt('修改工时(h):', String(record.hours));
            if (newHours && !isNaN(Number(newHours))) {
              await workLogApi.update(record.log_id, { hours: Number(newHours) });
              message.success('已修改');
              if (selectedTask) fetchWorkLogs(selectedTask.task_id);
            }
          }}>修改</Button>
          <Popconfirm title="确定删除？" onConfirm={async () => { await workLogApi.delete(record.log_id); message.success('删除成功'); if (selectedTask) fetchWorkLogs(selectedTask.task_id); }}>
            <Button type="link" danger size="small">删除</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Space>
          {view !== 'projects' && <Button icon={<ArrowLeftOutlined />} onClick={goBack}>返回</Button>}
          <h2 style={{ margin: 0 }}>
            {view === 'projects' ? '项目管理' : view === 'tasks' ? `${selectedProject?.name} - 任务列表` : `${selectedTask?.name} - 工时记录`}
          </h2>
        </Space>
        <Space>
          {view === 'projects' && <Button type="primary" icon={<PlusOutlined />} onClick={openCreateProject}>新建项目</Button>}
          {view === 'tasks' && <Button type="primary" icon={<PlusOutlined />} onClick={openCreateTask}>新建任务</Button>}
          {view === 'worklogs' && <Button type="primary" icon={<PlusOutlined />} onClick={openCreateWorklog}>录入工时</Button>}
        </Space>
      </div>

      {view === 'projects' && (
        <>
          <Card size="small" style={{ marginBottom: 16 }}>
            <Space wrap>
              <Input
                placeholder="搜索项目名称/描述"
                prefix={<SearchOutlined />}
                allowClear
                style={{ width: 220 }}
                value={projectFilters.keyword}
                onChange={e => { setProjectFilters(f => ({ ...f, keyword: e.target.value })); setProjectPage(1); fetchProjects(1, projectPageSize, { ...projectFilters, keyword: e.target.value }); }}
              />
              <Select placeholder="状态" allowClear style={{ width: 120 }} value={projectFilters.status || undefined}
                onChange={v => { const f = { ...projectFilters, status: v || '' }; setProjectFilters(f); setProjectPage(1); fetchProjects(1, projectPageSize, f); }}>
                {Object.entries(statusMap).map(([k, v]) => <Select.Option key={k} value={k}>{v.label}</Select.Option>)}
              </Select>
              <Select placeholder="类型" allowClear style={{ width: 120 }} value={projectFilters.type || undefined}
                onChange={v => { const f = { ...projectFilters, type: v || '' }; setProjectFilters(f); setProjectPage(1); fetchProjects(1, projectPageSize, f); }}>
                {Object.entries(typeMap).map(([k, v]) => <Select.Option key={k} value={k}>{v}</Select.Option>)}
              </Select>
              <Button icon={<ReloadOutlined />} onClick={() => { setProjectFilters({}); setProjectPage(1); fetchProjects(1, projectPageSize, {}); }}>重置</Button>
            </Space>
          </Card>
          <Table
            columns={projectColumns}
            dataSource={projects}
            rowKey="project_id"
            loading={loading}
            onRow={(r) => ({ onClick: () => enterProject(r), style: { cursor: 'pointer' } })}
            pagination={{
              current: projectPage,
              pageSize: projectPageSize,
              total: projectTotal,
              showSizeChanger: true,
              showTotal: (t) => `共 ${t} 条`,
            }}
            onChange={handleProjectTableChange}
          />
        </>
      )}
      {view === 'tasks' && <Table columns={taskColumns} dataSource={tasks} rowKey="task_id" loading={loading} onRow={(r) => ({ onClick: () => enterTask(r), style: { cursor: 'pointer' } })} />}
      {view === 'worklogs' && (
        <>
          <Card size="small" style={{ marginBottom: 16 }}>
            <Row gutter={16}>
              <Col><span>总工时: <strong>{workLogs.reduce((s, l) => s + l.hours, 0).toFixed(1)}h</strong></span></Col>
              <Col><span>记录数: <strong>{workLogs.length}</strong></span></Col>
            </Row>
          </Card>
          <Table columns={worklogColumns} dataSource={workLogs} rowKey="log_id" loading={loading} />
        </>
      )}

      <Modal title={editingProject ? '编辑项目' : '新建项目'} open={projectModalOpen} onOk={handleProjectSubmit} onCancel={() => setProjectModalOpen(false)} width={560}>
        <Form form={projectForm} layout="vertical">
          <Form.Item name="name" label="项目名称" rules={[{ required: true, message: '请输入项目名称' }]}><Input /></Form.Item>
          <Form.Item name="description" label="项目描述"><TextArea rows={3} /></Form.Item>
          <Form.Item name="type" label="项目类型" initialValue="product"><Select options={[{ value: 'product', label: '产研项目' }, { value: 'personal', label: '个人项目' }, { value: 'other', label: '其他' }]} /></Form.Item>
          <Form.Item name="status" label="状态" initialValue="active"><Select options={[{ value: 'active', label: '进行中' }, { value: 'completed', label: '已完成' }, { value: 'archived', label: '已归档' }]} /></Form.Item>
          <Form.Item name="date_range" label="项目周期"><DatePicker.RangePicker style={{ width: '100%' }} /></Form.Item>
        </Form>
      </Modal>

      <Modal title={editingTask ? '编辑任务' : '新建任务'} open={taskModalOpen} onOk={handleTaskSubmit} onCancel={() => setTaskModalOpen(false)} width={600}>
        <Form form={taskForm} layout="vertical">
          <Form.Item name="name" label="任务名称" rules={[{ required: true, message: '请输入任务名称' }]}><Input /></Form.Item>
          <Form.Item name="description" label="任务描述"><TextArea rows={3} /></Form.Item>
          <Space style={{ width: '100%' }} size="large">
            <Form.Item name="project_id" label="所属项目" style={{ width: 280 }}><Select allowClear options={projects.map(p => ({ value: p.project_id, label: p.name }))} /></Form.Item>
            <Form.Item name="assignee_id" label="负责人" style={{ width: 280 }}><Select allowClear options={users.map(u => ({ value: u.user_id, label: `${u.name}(${positionMap[u.position] || u.position})` }))} /></Form.Item>
          </Space>
          <Space style={{ width: '100%' }} size="large">
            <Form.Item name="type" label="任务类型" initialValue="product" style={{ width: 180 }}><Select options={[{ value: 'product', label: '产研任务' }, { value: 'personal', label: '个人任务' }, { value: 'other', label: '其他需求' }]} /></Form.Item>
            <Form.Item name="priority" label="优先级" initialValue="medium" style={{ width: 180 }}><Select options={[{ value: 'low', label: '低' }, { value: 'medium', label: '中' }, { value: 'high', label: '高' }, { value: 'urgent', label: '紧急' }]} /></Form.Item>
            <Form.Item name="status" label="状态" initialValue="todo" style={{ width: 180 }}><Select options={Object.entries(taskStatusMap).map(([k, v]) => ({ value: k, label: v.label }))} /></Form.Item>
          </Space>
          <Form.Item name="estimated_hours" label="预估工时(h)"><InputNumber min={0} style={{ width: 150 }} /></Form.Item>
          <Form.Item name="date_range" label="任务周期"><DatePicker.RangePicker style={{ width: '100%' }} /></Form.Item>
        </Form>
      </Modal>

      <Modal title="录入工时" open={worklogModalOpen} onOk={handleWorklogSubmit} onCancel={() => setWorklogModalOpen(false)} width={480}>
        <Form form={worklogForm} layout="vertical">
          <Form.Item name="task_id" label="关联任务" rules={[{ required: true }]}><Select options={[{ value: selectedTask?.task_id, label: selectedTask?.name }]} disabled /></Form.Item>
          <Space style={{ width: '100%' }} size="large">
            <Form.Item name="date" label="日期" rules={[{ required: true }]}><DatePicker /></Form.Item>
            <Form.Item name="hours" label="工时(h)" rules={[{ required: true }]}><InputNumber min={0.5} max={24} step={0.5} style={{ width: 150 }} /></Form.Item>
          </Space>
          <Form.Item name="description" label="说明"><Input.TextArea rows={3} /></Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default Projects;
