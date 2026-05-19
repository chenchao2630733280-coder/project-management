import React, { useEffect, useState, useCallback } from 'react';
import { Table, Button, Modal, Form, Input, Select, DatePicker, InputNumber, Tag, Space, message, Popconfirm, Card, Row, Col, Statistic, Dropdown, Tabs } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, ClockCircleOutlined, SearchOutlined, ReloadOutlined, DownloadOutlined, CalendarOutlined, UnorderedListOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { workLogApi, WorkLog, WorkLogCreate, PaginatedResponse } from '../services/worklog';
import { taskApi, Task, PaginatedResponse as TaskPaginatedResponse } from '../services/project';
import { projectApi, Project, PaginatedResponse as ProjectPaginatedResponse } from '../services/project';
import QuickWorkLogPanel from '../components/QuickWorkLogPanel';
import WorkLogCalendar from '../components/WorkLogCalendar';
import { exportToExcel, exportToCSV, ExportColumn } from '../utils/export';

const WorkLogs: React.FC = () => {
  const [logs, setLogs] = useState<WorkLog[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<WorkLog | null>(null);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [form] = Form.useForm();

  const [filters, setFilters] = useState<Record<string, string | number>>({});

  const fetchData = useCallback(async (page = current, size = pageSize, f = filters) => {
    setLoading(true);
    try {
      const skip = (page - 1) * size;
      const params: Record<string, string | number> = { skip, limit: size, ...f };
      const [logsRes, tasksRes, projectsRes] = await Promise.all([
        workLogApi.list(params),
        taskApi.list({ limit: 100 }),
        projectApi.list({ limit: 100 }),
      ]);
      const logData = logsRes.data as PaginatedResponse<WorkLog>;
      setLogs(logData.items);
      setTotal(logData.total);
      setTasks((tasksRes.data as TaskPaginatedResponse<Task>).items);
      setProjects((projectsRes.data as ProjectPaginatedResponse<Project>).items);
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

  const applyFilters = (newFilters: Record<string, string | number>) => {
    setFilters(newFilters);
    setCurrent(1);
  };

  const totalHours = logs.reduce((sum, l) => sum + l.hours, 0);
  const weekHours = logs.filter(l => dayjs(l.date).isAfter(dayjs().startOf('week'))).reduce((s, l) => s + l.hours, 0);

  const openCreate = () => { setEditing(null); form.resetFields(); setModalOpen(true); };
  const openEdit = (log: WorkLog) => {
    setEditing(log);
    form.setFieldsValue({ task_id: log.task_id, date: dayjs(log.date), hours: log.hours, description: log.description });
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const data: WorkLogCreate = { task_id: values.task_id, date: values.date.toISOString(), hours: values.hours, description: values.description };
      if (editing) { await workLogApi.update(editing.log_id, data); message.success('工时已更新'); }
      else { await workLogApi.create(data); message.success('工时录入成功'); }
      setModalOpen(false);
      fetchData();
    } catch {}
  };

  const handleDelete = async (id: number) => {
    try { await workLogApi.delete(id); message.success('删除成功'); fetchData(); }
    catch { message.error('操作失败'); }
  };

  const clearFilters = () => { setFilters({}); setCurrent(1); };

  const handleExport = (format: 'excel' | 'csv') => {
    const exportColumns: ExportColumn[] = [
      { header: '日期', dataIndex: 'date', render: (v) => dayjs(v as string).format('YYYY-MM-DD') },
      { header: '任务', dataIndex: 'task_name', render: (v) => String(v ?? '') },
      { header: '工时(h)', dataIndex: 'hours' },
      { header: '说明', dataIndex: 'description', render: (v) => String(v ?? '') },
    ];
    const data = logs as unknown as Record<string, unknown>[];
    if (format === 'excel') exportToExcel(data, exportColumns, `工时记录_${dayjs().format('YYYYMMDD')}`);
    else exportToCSV(data, exportColumns, `工时记录_${dayjs().format('YYYYMMDD')}`);
    message.success('导出成功');
  };

  const columns = [
    { title: '日期', dataIndex: 'date', key: 'date', render: (v: string) => dayjs(v).format('YYYY-MM-DD'), sorter: true },
    { title: '任务', dataIndex: 'task_name', key: 'task_name', ellipsis: true },
    { title: '工时(h)', dataIndex: 'hours', key: 'hours', sorter: true },
    { title: '说明', dataIndex: 'description', key: 'description', ellipsis: true, render: (v: string | null) => v || '-' },
    {
      title: '操作', key: 'action', render: (_: unknown, record: WorkLog) => (
        <Space>
          <Button type="link" icon={<EditOutlined />} onClick={() => openEdit(record)} size="small">修改</Button>
          <Popconfirm title="确定删除此工时记录？" onConfirm={() => handleDelete(record.log_id)}>
            <Button type="link" danger icon={<DeleteOutlined />} size="small">删除</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <QuickWorkLogPanel compact onLogged={fetchData} />

      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={8}><Card><Statistic title="总工时" value={totalHours.toFixed(1)} suffix="h" prefix={<ClockCircleOutlined />} /></Card></Col>
        <Col span={8}><Card><Statistic title="记录数" value={total} /></Card></Col>
        <Col span={8}><Card><Statistic title="本周工时" value={weekHours.toFixed(1)} suffix="h" /></Card></Col>
      </Row>

      <Tabs
        defaultActiveKey="list"
        items={[
          {
            key: 'list',
            label: <span><UnorderedListOutlined />列表视图</span>,
            children: (
              <>
                <Card size="small" style={{ marginBottom: 16 }}>
                  <Space wrap>
                    <Input placeholder="搜索任务/说明/成员" prefix={<SearchOutlined />} allowClear style={{ width: 200 }}
                      value={filters.keyword as string || ''} onChange={e => applyFilters({ ...filters, keyword: e.target.value })} />
                    <Select placeholder="所属项目" allowClear style={{ width: 160 }} value={filters.project_id as number || undefined}
                      onChange={v => applyFilters({ ...filters, project_id: v ? String(v) : '' })} options={projects.map(p => ({ value: p.project_id, label: p.name }))} />
                    <Select placeholder="关联任务" allowClear showSearch optionFilterProp="label" style={{ width: 200 }}
                      value={filters.task_id as number || undefined} onChange={v => applyFilters({ ...filters, task_id: v ? String(v) : '' })}
                      options={tasks.map(t => ({ value: t.task_id, label: t.name }))} />
                    <DatePicker.RangePicker placeholder={['开始日期', '结束日期']}
                      onChange={dates => applyFilters({ ...filters, week_start: dates?.[0]?.toISOString() || '', week_end: dates?.[1]?.toISOString() || '' })} />
                    <Button icon={<ReloadOutlined />} onClick={clearFilters}>重置</Button>
                    <Dropdown menu={{ items: [
                      { key: 'excel', label: '导出 Excel', onClick: () => handleExport('excel') },
                      { key: 'csv', label: '导出 CSV', onClick: () => handleExport('csv') },
                    ] }}>
                      <Button icon={<DownloadOutlined />}>导出</Button>
                    </Dropdown>
                    <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>录入工时</Button>
                  </Space>
                </Card>
                <Table columns={columns} dataSource={logs} rowKey="log_id" loading={loading}
                  pagination={{ current, pageSize, total, showSizeChanger: true, showTotal: (t) => `共 ${t} 条` }}
                  onChange={handleTableChange} />
              </>
            ),
          },
          {
            key: 'calendar',
            label: <span><CalendarOutlined />日历视图</span>,
            children: <WorkLogCalendar onLogged={fetchData} />,
          },
        ]}
      />

      <Modal title={editing ? '修改工时' : '录入工时'} open={modalOpen} onOk={handleSubmit} onCancel={() => setModalOpen(false)} width={480}>
        <Form form={form} layout="vertical">
          <Form.Item name="task_id" label="关联任务" rules={[{ required: true, message: '请选择任务' }]}>
            <Select showSearch optionFilterProp="label" placeholder="选择任务" options={tasks.map(t => ({ value: t.task_id, label: t.name }))} />
          </Form.Item>
          <Space style={{ width: '100%' }} size="large">
            <Form.Item name="date" label="日期" rules={[{ required: true, message: '请选择日期' }]}><DatePicker /></Form.Item>
            <Form.Item name="hours" label="工时(h)" rules={[{ required: true, message: '请输入工时' }]}><InputNumber min={0.5} max={24} step={0.5} style={{ width: 150 }} /></Form.Item>
          </Space>
          <Form.Item name="description" label="说明"><Input.TextArea rows={3} placeholder="工时说明（选填）" /></Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default WorkLogs;
