import React, { useEffect, useState } from 'react';
import { Table, Button, Modal, Form, Input, Tag, Space, message, Card, Descriptions, Badge, DatePicker, Select } from 'antd';
import { EyeOutlined, EditOutlined, SendOutlined, SyncOutlined, ReloadOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { weeklyReportApi, WeeklyReport, PaginatedResponse } from '../services/worklog';

const statusMap: Record<string, { color: string; label: string }> = {
  draft: { color: 'default', label: '草稿' },
  submitted: { color: 'success', label: '已提交' },
};

const { TextArea } = Input;

const WeeklyReports: React.FC = () => {
  const [reports, setReports] = useState<WeeklyReport[]>([]);
  const [loading, setLoading] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [current, setCurrent] = useState<WeeklyReport | null>(null);
  const [editForm] = Form.useForm();
  const [generateForm] = Form.useForm();

  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined);

  const fetchReports = async (p = page, s = pageSize, status?: string) => {
    setLoading(true);
    const params: Record<string, string | number> = { skip: (p - 1) * s, limit: s };
    if (status) params.status = status;
    try {
      const res = await weeklyReportApi.list(params);
      const data = res.data as PaginatedResponse<WeeklyReport>;
      setReports(data.items);
      setTotal(data.total);
    } catch { message.error('获取周报失败'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchReports(); }, []);

  const viewDetail = async (r: WeeklyReport) => {
    try { const res = await weeklyReportApi.get(r.report_id); setCurrent(res.data); setDetailOpen(true); }
    catch { message.error('获取详情失败'); }
  };

  const openEdit = (r: WeeklyReport) => {
    setCurrent(r);
    editForm.setFieldsValue({ summary: r.summary, plan_next_week: r.plan_next_week });
    setEditOpen(true);
  };

  const handleEdit = async () => {
    if (!current) return;
    try {
      const values = await editForm.validateFields();
      await weeklyReportApi.update(current.report_id, values);
      message.success('周报已更新');
      setEditOpen(false);
      fetchReports();
    } catch {}
  };

  const handleSubmit = async (id: number) => {
    try { await weeklyReportApi.submit(id); message.success('周报已提交'); fetchReports(); }
    catch { message.error('提交失败'); }
  };

  const handleGenerate = async () => {
    try {
      const values = await generateForm.validateFields();
      const data: { week_start?: string; week_end?: string } = {};
      if (values.date_range) {
        data.week_start = values.date_range[0].toISOString();
        data.week_end = values.date_range[1].toISOString();
      }
      await weeklyReportApi.generate(data);
      message.success('周报已生成');
      setGenerateOpen(false);
      fetchReports();
    } catch {}
  };

  const handleTableChange = (pagination: { current?: number; pageSize?: number }) => {
    const newPage = pagination.current || 1;
    const newSize = pagination.pageSize || 20;
    setPage(newPage);
    setPageSize(newSize);
    fetchReports(newPage, newSize, statusFilter);
  };

  const columns = [
    { title: '周报周期', key: 'period', render: (_: unknown, r: WeeklyReport) => `${dayjs(r.week_start).format('MM-DD')} ~ ${dayjs(r.week_end).format('MM-DD')}` },
    { title: '成员', dataIndex: 'user_name', key: 'user_name' },
    { title: '状态', dataIndex: 'status', key: 'status', render: (v: string) => <Tag color={statusMap[v]?.color}>{statusMap[v]?.label || v}</Tag> },
    { title: '工时条目', key: 'log_count', render: (_: unknown, r: WeeklyReport) => r.work_logs?.length || 0 },
    { title: '总工时', key: 'total_hours', render: (_: unknown, r: WeeklyReport) => `${(r.work_logs || []).reduce((s, l) => s + l.hours, 0).toFixed(1)}h` },
    { title: '更新时间', dataIndex: 'updated_at', key: 'updated_at', render: (v: string) => v ? dayjs(v).format('MM-DD HH:mm') : '-' },
    {
      title: '操作', key: 'action', render: (_: unknown, record: WeeklyReport) => (
        <Space wrap>
          <Button type="link" icon={<EyeOutlined />} onClick={() => viewDetail(record)} size="small">查看</Button>
          {record.status === 'draft' && (
            <>
              <Button type="link" icon={<EditOutlined />} onClick={() => openEdit(record)} size="small">编辑</Button>
              <Button type="link" icon={<SendOutlined />} onClick={() => handleSubmit(record.report_id)} size="small">提交</Button>
            </>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between' }}>
        <Space>
          <Select placeholder="状态筛选" allowClear style={{ width: 120 }} value={statusFilter}
            onChange={v => { setStatusFilter(v); setPage(1); fetchReports(1, pageSize, v); }}>
            {Object.entries(statusMap).map(([k, v]) => <Select.Option key={k} value={k}>{v.label}</Select.Option>)}
          </Select>
        </Space>
        <Button type="primary" icon={<SyncOutlined />} onClick={() => { generateForm.resetFields(); setGenerateOpen(true); }}>生成周报</Button>
      </div>

      <Table
        columns={columns}
        dataSource={reports}
        rowKey="report_id"
        loading={loading}
        pagination={{
          current: page,
          pageSize,
          total,
          showSizeChanger: true,
          showTotal: (t) => `共 ${t} 条`,
        }}
        onChange={handleTableChange}
      />

      <Modal title="周报详情" open={detailOpen} onCancel={() => setDetailOpen(false)} footer={null} width={700}>
        {current && (
          <div>
            <Descriptions bordered size="small" column={2} style={{ marginBottom: 16 }}>
              <Descriptions.Item label="周期">{dayjs(current.week_start).format('YYYY-MM-DD')} ~ {dayjs(current.week_end).format('YYYY-MM-DD')}</Descriptions.Item>
              <Descriptions.Item label="状态"><Badge status={current.status === 'submitted' ? 'success' : 'processing'} text={statusMap[current.status]?.label} /></Descriptions.Item>
              <Descriptions.Item label="总工时">{(current.work_logs || []).reduce((s, l) => s + l.hours, 0).toFixed(1)}h</Descriptions.Item>
            </Descriptions>
            {current.summary && <Card size="small" title="本周总结" style={{ marginBottom: 12 }}>{current.summary}</Card>}
            {current.plan_next_week && <Card size="small" title="下周计划" style={{ marginBottom: 12 }}>{current.plan_next_week}</Card>}
            <Card size="small" title="工时明细">
              <Table size="small" pagination={false} dataSource={current.work_logs || []} rowKey="log_id"
                columns={[
                  { title: '日期', dataIndex: 'date', render: (v: string) => dayjs(v).format('MM-DD') },
                  { title: '任务', dataIndex: 'task_name', ellipsis: true },
                  { title: '工时', dataIndex: 'hours', render: (v: number) => `${v}h` },
                  { title: '说明', dataIndex: 'description', ellipsis: true },
                ]}
              />
            </Card>
          </div>
        )}
      </Modal>

      <Modal title="编辑周报" open={editOpen} onOk={handleEdit} onCancel={() => setEditOpen(false)} width={560}>
        <Form form={editForm} layout="vertical">
          <Form.Item name="summary" label="本周总结"><TextArea rows={4} placeholder="请输入本周工作总结" /></Form.Item>
          <Form.Item name="plan_next_week" label="下周计划"><TextArea rows={4} placeholder="请输入下周工作计划" /></Form.Item>
        </Form>
      </Modal>

      <Modal title="生成周报" open={generateOpen} onOk={handleGenerate} onCancel={() => setGenerateOpen(false)} width={480}>
        <Form form={generateForm} layout="vertical">
          <Form.Item name="date_range" label="选择日期区间（不选则默认本周）">
            <DatePicker.RangePicker style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default WeeklyReports;
