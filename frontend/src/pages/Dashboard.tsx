import React, { useEffect, useState } from 'react';
import { Row, Col, Card, Statistic, Progress, Tag, Table, Space, Alert } from 'antd';
import {
  TeamOutlined,
  ProjectOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  ExclamationCircleOutlined,
  ThunderboltOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import { statisticApi, OverviewData, ProjectProgressItem } from '../services/statistic';
import { taskApi, Task, PaginatedResponse } from '../services/project';
import QuickWorkLogPanel from '../components/QuickWorkLogPanel';
import dayjs from 'dayjs';

const Dashboard: React.FC = () => {
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projectProgress, setProjectProgress] = useState<ProjectProgressItem[]>([]);
  const [distribution, setDistribution] = useState<{ type: string; count: number }[]>([]);
  const [trend, setTrend] = useState<{ date: string; hours: number }[]>([]);

  const fetchData = async () => {
    try {
      const [overviewRes, tasksRes, distRes, trendRes, progressRes] = await Promise.all([
        statisticApi.overview(),
        taskApi.list({ limit: 10 }),
        statisticApi.taskTypeDistribution(),
        statisticApi.hoursTrend(30),
        statisticApi.projectProgress(),
      ]);
      setOverview(overviewRes.data);
      setTasks((tasksRes.data as PaginatedResponse<Task>).items);
      setDistribution(distRes.data);
      setTrend(trendRes.data);
      setProjectProgress(progressRes.data);
    } catch {}
  };

  useEffect(() => { fetchData(); }, []);

  const typeMap: Record<string, string> = { product: '产研任务', personal: '个人任务', other: '其他需求' };
  const statusMap: Record<string, { color: string; label: string }> = {
    todo: { color: 'default', label: '未开始' },
    in_progress: { color: 'processing', label: '进行中' },
    done: { color: 'success', label: '已完成' },
    delayed: { color: 'error', label: '延期' },
  };

  const delayedTasks = tasks.filter(t => t.status === 'delayed');
  const dueSoonTasks = tasks.filter(t => {
    if (t.status === 'done' || !t.end_date) return false;
    const diff = dayjs(t.end_date).diff(dayjs(), 'day');
    return diff >= 0 && diff <= 3;
  });

  const pieOption = {
    tooltip: { trigger: 'item' },
    legend: { bottom: 0 },
    series: [{
      type: 'pie',
      radius: ['40%', '70%'],
      data: distribution.map(d => ({ name: typeMap[d.type] || d.type, value: d.count })),
    }],
  };

  const trendOption = {
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'category', data: trend.map(t => t.date.slice(5)) },
    yAxis: { type: 'value', name: '工时(h)' },
    series: [{ data: trend.map(t => t.hours), type: 'line', smooth: true, areaStyle: { opacity: 0.3 } }],
    grid: { left: 50, right: 20, bottom: 30, top: 20 },
  };

  const taskColumns = [
    { title: '任务名称', dataIndex: 'name', key: 'name', ellipsis: true },
    { title: '类型', dataIndex: 'type', key: 'type', render: (v: string) => <Tag>{typeMap[v] || v}</Tag> },
    { title: '状态', dataIndex: 'status', key: 'status', render: (v: string) => <Tag color={statusMap[v]?.color}>{statusMap[v]?.label || v}</Tag> },
    { title: '负责人', dataIndex: 'assignee_name', key: 'assignee_name', render: (v: string | null) => v || '-' },
    { title: '已用工时', dataIndex: 'logged_hours', key: 'logged_hours', render: (v: number) => `${v}h` },
  ];

  return (
    <div>
      <QuickWorkLogPanel onLogged={fetchData} />

      {(delayedTasks.length > 0 || dueSoonTasks.length > 0) && (
        <Space direction="vertical" style={{ width: '100%', marginBottom: 16 }}>
          {delayedTasks.length > 0 && (
            <Alert
              message={`有 ${delayedTasks.length} 个延期任务需要关注`}
              description={delayedTasks.slice(0, 3).map(t => t.name).join('、') + (delayedTasks.length > 3 ? '...' : '')}
              type="error"
              showIcon
              icon={<WarningOutlined />}
            />
          )}
          {dueSoonTasks.length > 0 && (
            <Alert
              message={`有 ${dueSoonTasks.length} 个任务即将到期（3天内）`}
              description={dueSoonTasks.slice(0, 3).map(t => t.name).join('、') + (dueSoonTasks.length > 3 ? '...' : '')}
              type="warning"
              showIcon
            />
          )}
        </Space>
      )}

      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card><Statistic title="活跃用户" value={overview?.total_users || 0} prefix={<TeamOutlined />} /></Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card><Statistic title="活跃项目" value={overview?.total_projects || 0} prefix={<ProjectOutlined />} /></Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card><Statistic title="本周工时" value={overview?.week_hours || 0} suffix="h" prefix={<ClockCircleOutlined />} /></Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card><Statistic title="任务完成率" value={overview?.task_completion_rate || 0} suffix="%" prefix={<CheckCircleOutlined />} /></Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} sm={12} lg={6}>
          <Card size="small"><Statistic title="已完成" value={overview?.done_tasks || 0} valueStyle={{ color: '#52c41a' }} prefix={<CheckCircleOutlined />} /></Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card size="small"><Statistic title="进行中" value={overview?.in_progress_tasks || 0} valueStyle={{ color: '#1890ff' }} prefix={<ThunderboltOutlined />} /></Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card size="small"><Statistic title="延期" value={overview?.delayed_tasks || 0} valueStyle={{ color: '#ff4d4f' }} prefix={<ExclamationCircleOutlined />} /></Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card size="small">
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 14, color: '#999', marginBottom: 8 }}>任务进度</div>
              <Progress type="circle" percent={overview?.task_completion_rate || 0} size={60} />
            </div>
          </Card>
        </Col>
      </Row>

      {projectProgress.length > 0 && (
        <Card title="项目进度概览" style={{ marginTop: 16 }} size="small">
          <Row gutter={[12, 12]}>
            {projectProgress.slice(0, 6).map(p => (
              <Col xs={24} sm={12} md={8} lg={6} key={p.project_id}>
                <Card size="small" hoverable style={{ borderLeft: `3px solid ${p.delayed_tasks > 0 ? '#ff4d4f' : '#1890ff'}` }}>
                  <div style={{ fontWeight: 600, marginBottom: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</div>
                  <div style={{ fontSize: 12, color: '#999', marginBottom: 8 }}>
                    {p.start_date ? `${dayjs(p.start_date).format('MM/DD')}~${p.end_date ? dayjs(p.end_date).format('MM/DD') : '?'}` : '未设置周期'}
                    {' · '}{p.total_tasks}个任务
                    {p.delayed_tasks > 0 && <span style={{ color: '#ff4d4f', marginLeft: 4 }}>{p.delayed_tasks}延期</span>}
                  </div>
                  <Progress percent={p.completion_rate} size="small" />
                </Card>
              </Col>
            ))}
          </Row>
        </Card>
      )}

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={12}>
          <Card title="任务类型分布">
            <ReactECharts option={pieOption} style={{ height: 280 }} />
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="近30天工时趋势">
            <ReactECharts option={trendOption} style={{ height: 280 }} />
          </Card>
        </Col>
      </Row>

      <Card title="最近任务" style={{ marginTop: 16 }}>
        <Table columns={taskColumns} dataSource={tasks} rowKey="task_id" pagination={false} size="small" />
      </Card>
    </div>
  );
};

export default Dashboard;
