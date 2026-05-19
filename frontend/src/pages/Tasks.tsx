import React, { useEffect, useState, useCallback } from 'react';
import { Table, Button, Modal, Form, Input, Select, DatePicker, Tag, Space, message, Popconfirm, InputNumber, Card, Dropdown } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, SearchOutlined, ReloadOutlined, DownloadOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { taskApi, Task, TaskCreate, PaginatedResponse } from '../services/project';
import { projectApi, Project } from '../services/project';
import { userApi, User } from '../services/auth';
import { exportToExcel, exportToCSV, ExportColumn } from '../utils/export';
import QuickWorklogEntry from '../components/QuickWorklogEntry';

const { TextArea } = Input;

const statusMap: Record<string, { color: string; label: string }> = {
  todo: { color: 'default', label: '未开始' },
  in_progress: { color: 'processing', label: '进行中' },
  done: { color: 'success', label: '已完成' },
  delayed: { color: 'error', label: '延期' },
};

const typeMap: Record<string, string> = { product: '产研任务', personal: '个人任务', other: '其他需求' };
const priorityMap: Record<string, { color: string; label: string }> = {
  low: { color: 'default', label: '低' },
  medium: { color: 'blue', label: '中' },
  high: { color: 'orange', label: '高' },
  urgent: { color: 'red', label: '紧急' },
};

const Tasks: React.FC = () => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [form] = Form.useForm();

  const fetchData = useCallback(async (page = current, size = pageSize, filterParams = filters) => {
    setLoading(true);
    try {
      const skip = (page - 1) * size;
      const params: Record<string, string | number> = { skip, limit: size, ...filterParams };
      const [tasksRes, projectsRes, usersRes] = await Promise.all([
        taskApi.list(params),
        projectApi.list({ limit: 100 }),
        userApi.list({ limit: 100 }),
      ]);
      const taskData = tasksRes.data as PaginatedResponse<Task>;
      setTasks(taskData.items);
      setTotal(taskData.total);
      setProjects((projectsRes.data as PaginatedResponse<Project>).items);
      setUsers((usersRes.data as PaginatedResponse<User>).items);
    } catch { message.error('获取数据失败'); }
    finally { setLoading(false); }
  }, [current, pageSize, filters]);

  useEffect(() => { fetchData(); }, [filters]);

  const handleTableChange = (pagination: { current?: number; pageSize?: number }) => {
    const newPage = pagination.current || 1;
    const newSize = pagination.pageSize || 20;
    setCurrent(newPage);
    setPageSize(newSize);
    fetchData(newPage, newSize);
  };

  const applyFilters = (newFilters: Record<string, string>) => {
    setFilters(newFilters);
    setCurrent(1);
  };

  const openCreate = () => { setEditing(null); form.resetFields(); setModalOpen(true); };
  const openEdit = (t: Task) => {
    setEditing(t);
    form.setFieldsValue({
      name: t.name,
      description: t.description,
      project_id: t.project_id,
      assignee_id: t.assignee_id,
      status: t.status,
      type: t.type,
      priority: t.priority,
      estimated_hours: t.estimated_hours,
      tags: t.tags,
      date_range: t.start_date && t.end_date ? [dayjs(t.start_date), dayjs(t.end_date)] : undefined,
    });
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const data: TaskCreate = {
        name: values.name,
        description: values.description,
        project_id: values.project_id,
        assignee_id: values.assignee_id,
        status: values.status,
        type: values.type,
        priority: values.priority,
        estimated_hours: values.estimated_hours,
        tags: values.tags,
        start_date: values.date_range?.[0]?.toISOString(),
        end_date: values.date_range?.[1]?.toISOString(),
      };
      if (editing) {
        await taskApi.update(editing.task_id, data);
        message.success('更新成功');
      } else {
        await taskApi.create(data);
        message.success('创建成功');
      }
      setModalOpen(false);
      fetchData();
    } catch {}
  };

  const handleDelete = async (id: number) => {
    try {
      await taskApi.delete(id);
      message.success('删除成功');
      fetchData();
    } catch { message.error('操作失败'); }
  };

  const handleStatusChange = async (taskId: number, newStatus: string) => {
    try {
      await taskApi.update(taskId, { status: newStatus as TaskCreate['status'] });
      message.success('状态已更新');
      fetchData();
    } catch { message.error('更新失败'); }
  };

  const handlePriorityChange = async (taskId: number, newPriority: string) => {
    try {
      await taskApi.update(taskId, { priority: newPriority as TaskCreate['priority'] });
      message.success('优先级已更新');
      fetchData();
    } catch { message.error('更新失败'); }
  };

  const clearFilters = () => {
    setFilters({});
    setCurrent(1);
  };

  const handleExport = (format: 'excel' | 'csv') => {
    const exportColumns: ExportColumn[] = [
      { header: '任务名称', dataIndex: 'name' },
      { header: '所属项目', dataIndex: 'project_name', render: (v) => String(v ?? '') },
      { header: '类型', dataIndex: 'type', render: (v) => typeMap[v as string] || String(v) },
      { header: '优先级', dataIndex: 'priority', render: (v) => priorityMap[v as string]?.label || String(v) },
      { header: '状态', dataIndex: 'status', render: (v) => statusMap[v as string]?.label || String(v) },
      { header: '负责人', dataIndex: 'assignee_name', render: (v) => String(v ?? '') },
      { header: '预估工时(h)', dataIndex: 'estimated_hours' },
      { header: '已用工时(h)', dataIndex: 'logged_hours' },
    ];
    const data = tasks as unknown as Record<string, unknown>[];
    if (format === 'excel') {
      exportToExcel(data, exportColumns, `任务列表_${dayjs().format('YYYYMMDD')}`);
    } else {
      exportToCSV(data, exportColumns, `任务列表_${dayjs().format('YYYYMMDD')}`);
    }
    message.success('导出成功');
  };

  const handleBatchStatusChange = async (newStatus: string) => {
    try {
      await Promise.all(selectedRowKeys.map(id => taskApi.update(id as number, { status: newStatus as TaskCreate['status'] })));
      message.success(`已将 ${selectedRowKeys.length} 个任务状态更新为${statusMap[newStatus]?.label || newStatus}`);
      setSelectedRowKeys([]);
      fetchData();
    } catch { message.error('批量更新失败'); }
  };

  const handleBatchDelete = async () => {
    try {
      await Promise.all(selectedRowKeys.map(id => taskApi.delete(id as number)));
      message.success(`已删除 ${selectedRowKeys.length} 个任务`);
      setSelectedRowKeys([]);
      fetchData();
    } catch { message.error('批量删除失败'); }
  };

  const handleBatchExport = () => {
    const selectedTasks = tasks.filter(t => selectedRowKeys.includes(t.task_id));
    const exportColumns: ExportColumn[] = [
      { header: '任务名称', dataIndex: 'name' },
      { header: '所属项目', dataIndex: 'project_name', render: (v) => String(v ?? '') },
      { header: '类型', dataIndex: 'type', render: (v) => typeMap[v as string] || String(v) },
      { header: '优先级', dataIndex: 'priority', render: (v) => priorityMap[v as string]?.label || String(v) },
      { header: '状态', dataIndex: 'status', render: (v) => statusMap[v as string]?.label || String(v) },
      { header: '负责人', dataIndex: 'assignee_name', render: (v) => String(v ?? '') },
      { header: '预估工时(h)', dataIndex: 'estimated_hours' },
      { header: '已用工时(h)', dataIndex: 'logged_hours' },
    ];
    exportToExcel(selectedTasks as unknown as Record<string, unknown>[], exportColumns, `选中任务_${dayjs().format('YYYYMMDD')}`);
    message.success('导出成功');
  };

  const columns = [
    { title: '任务名称', dataIndex: 'name', key: 'name', ellipsis: true },
    { title: '所属项目', dataIndex: 'project_name', key: 'project_name', render: (v: string | null) => v || '-' },
    { title: '类型', dataIndex: 'type', key: 'type', render: (v: string) => <Tag>{typeMap[v] || v}</Tag> },
    {
      title: '优先级', dataIndex: 'priority', key: 'priority',
      render: (v: string, record: Task) => (
        <Select
          value={v}
          size="small"
          variant="borderless"
          style={{ width: 80 }}
          onChange={(val) => handlePriorityChange(record.task_id, val)}
          options={Object.entries(priorityMap).map(([k, v]) => ({ value: k, label: <Tag color={v.color} style={{ margin: 0 }}>{v.label}</Tag> }))}
        />
      ),
    },
    {
      title: '状态', dataIndex: 'status', key: 'status',
      render: (v: string, record: Task) => (
        <Select
          value={v}
          size="small"
          variant="borderless"
          style={{ width: 90 }}
          onChange={(val) => handleStatusChange(record.task_id, val)}
          options={Object.entries(statusMap).map(([k, v]) => ({ value: k, label: <Tag color={v.color} style={{ margin: 0 }}>{v.label}</Tag> }))}
        />
      ),
    },
    { title: '负责人', dataIndex: 'assignee_name', key: 'assignee_name', render: (v: string | null) => v || '-' },
    { title: '预估/已用', key: 'hours', render: (_: unknown, r: Task) => `${r.estimated_hours}h / ${r.logged_hours}h` },
    {
      title: '操作', key: 'action', render: (_: unknown, record: Task) => (
        <Space>
          <QuickWorklogEntry taskId={record.task_id} taskName={record.name} onSuccess={() => fetchData()} />
          <Button type="link" icon={<EditOutlined />} onClick={() => openEdit(record)} size="small">编辑</Button>
          <Popconfirm title="确定删除此任务？" onConfirm={() => handleDelete(record.task_id)}>
            <Button type="link" danger icon={<DeleteOutlined />} size="small">删除</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Card size="small" style={{ marginBottom: 16 }}>
        <Space wrap style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
          <Space wrap>
            <Input
              placeholder="搜索任务名称/描述/标签"
              prefix={<SearchOutlined />}
              allowClear
              style={{ width: 220 }}
              value={filters.keyword}
              onChange={e => applyFilters({ ...filters, keyword: e.target.value })}
            />
            <Select placeholder="状态" allowClear style={{ width: 120 }} value={filters.status || undefined} onChange={v => applyFilters({ ...filters, status: v || '' })}>
              {Object.entries(statusMap).map(([k, v]) => <Select.Option key={k} value={k}>{v.label}</Select.Option>)}
            </Select>
            <Select placeholder="类型" allowClear style={{ width: 120 }} value={filters.type || undefined} onChange={v => applyFilters({ ...filters, type: v || '' })}>
              {Object.entries(typeMap).map(([k, v]) => <Select.Option key={k} value={k}>{v}</Select.Option>)}
            </Select>
            <Select placeholder="优先级" allowClear style={{ width: 120 }} value={filters.priority || undefined} onChange={v => applyFilters({ ...filters, priority: v || '' })}>
              {Object.entries(priorityMap).map(([k, v]) => <Select.Option key={k} value={k}>{v.label}</Select.Option>)}
            </Select>
            <Select placeholder="负责人" allowClear showSearch optionFilterProp="label" style={{ width: 140 }} value={filters.assignee_id || undefined}
              onChange={v => applyFilters({ ...filters, assignee_id: v ? String(v) : '' })}
              options={users.map(u => ({ value: u.user_id, label: u.name }))}
            />
            <Select placeholder="所属项目" allowClear showSearch optionFilterProp="label" style={{ width: 160 }} value={filters.project_id || undefined}
              onChange={v => applyFilters({ ...filters, project_id: v ? String(v) : '' })}
              options={projects.map(p => ({ value: p.project_id, label: p.name }))}
            />
            <Button icon={<ReloadOutlined />} onClick={clearFilters}>重置</Button>
          <Dropdown menu={{
            items: [
              { key: 'excel', label: '导出 Excel', onClick: () => handleExport('excel') },
              { key: 'csv', label: '导出 CSV', onClick: () => handleExport('csv') },
            ],
          }}>
            <Button icon={<DownloadOutlined />}>导出</Button>
          </Dropdown>
          </Space>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>新建任务</Button>
        </Space>
      </Card>

      {selectedRowKeys.length > 0 && (
        <Card size="small" style={{ marginBottom: 12, background: '#e6f7ff', borderColor: '#1890ff' }}>
          <Space>
            <span>已选择 <strong>{selectedRowKeys.length}</strong> 项</span>
            <Select placeholder="批量修改状态" style={{ width: 140 }} onChange={handleBatchStatusChange}
              options={Object.entries(statusMap).map(([k, v]) => ({ value: k, label: `设为${v.label}` }))} />
            <Button icon={<DownloadOutlined />} onClick={handleBatchExport}>导出选中</Button>
            <Popconfirm title={`确定删除 ${selectedRowKeys.length} 个任务？`} onConfirm={handleBatchDelete}>
              <Button danger>批量删除</Button>
            </Popconfirm>
            <Button onClick={() => setSelectedRowKeys([])}>取消选择</Button>
          </Space>
        </Card>
      )}

      <Table
        columns={columns}
        dataSource={tasks}
        rowKey="task_id"
        loading={loading}
        rowSelection={{
          selectedRowKeys,
          onChange: setSelectedRowKeys,
        }}
        pagination={{
          current,
          pageSize,
          total,
          showSizeChanger: true,
          showQuickJumper: true,
          showTotal: (t) => `共 ${t} 条`,
          pageSizeOptions: ['10', '20', '50'],
        }}
        onChange={handleTableChange}
      />

      <Modal title={editing ? '编辑任务' : '新建任务'} open={modalOpen} onOk={handleSubmit} onCancel={() => setModalOpen(false)} width={600}>
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="任务名称" rules={[{ required: true, message: '请输入任务名称' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="description" label="任务描述">
            <TextArea rows={3} />
          </Form.Item>
          <Space style={{ width: '100%' }} size="large">
            <Form.Item name="project_id" label="所属项目" style={{ width: 280 }}>
              <Select allowClear placeholder="选择项目" options={projects.map(p => ({ value: p.project_id, label: p.name }))} />
            </Form.Item>
            <Form.Item name="assignee_id" label="负责人" style={{ width: 280 }}>
              <Select allowClear placeholder="选择负责人" options={users.map(u => ({ value: u.user_id, label: u.name }))} />
            </Form.Item>
          </Space>
          <Space style={{ width: '100%' }} size="large">
            <Form.Item name="type" label="任务类型" initialValue="product" style={{ width: 180 }}>
              <Select options={[{ value: 'product', label: '产研任务' }, { value: 'personal', label: '个人任务' }, { value: 'other', label: '其他需求' }]} />
            </Form.Item>
            <Form.Item name="priority" label="优先级" initialValue="medium" style={{ width: 180 }}>
              <Select options={[{ value: 'low', label: '低' }, { value: 'medium', label: '中' }, { value: 'high', label: '高' }, { value: 'urgent', label: '紧急' }]} />
            </Form.Item>
            <Form.Item name="status" label="状态" initialValue="todo" style={{ width: 180 }}>
              <Select options={Object.entries(statusMap).map(([k, v]) => ({ value: k, label: v.label }))} />
            </Form.Item>
          </Space>
          <Space style={{ width: '100%' }} size="large">
            <Form.Item name="estimated_hours" label="预估工时(h)" style={{ width: 180 }}>
              <InputNumber min={0} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="tags" label="标签" style={{ width: 380 }}>
              <Input placeholder="用逗号分隔" />
            </Form.Item>
          </Space>
          <Form.Item name="date_range" label="任务周期">
            <DatePicker.RangePicker style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default Tasks;
