import React, { useEffect, useState } from 'react';
import { Select, Card, Row, Col, Table, Space, Button, Dropdown, message, Tabs } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import { statisticApi, StatisticItem, ProjectProgressItem, HoursDeviationItem, BurndownItem } from '../services/statistic';
import { projectApi, Project, PaginatedResponse } from '../services/project';
import { exportToExcel, ExportColumn } from '../utils/export';

const Statistics: React.FC = () => {
  const [dimension, setDimension] = useState('user');
  const [period, setPeriod] = useState('week');
  const [data, setData] = useState<StatisticItem[]>([]);
  const [distribution, setDistribution] = useState<{ type: string; count: number }[]>([]);
  const [trend, setTrend] = useState<{ date: string; hours: number }[]>([]);
  const [deviation, setDeviation] = useState<HoursDeviationItem[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [burndownProject, setBurndownProject] = useState<number | undefined>(undefined);
  const [burndown, setBurndown] = useState<BurndownItem[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [statsRes, distRes, trendRes, deviationRes, projectsRes] = await Promise.all([
          statisticApi.get({ dimension, period }),
          statisticApi.taskTypeDistribution(),
          statisticApi.hoursTrend(30),
          statisticApi.hoursDeviation(),
          projectApi.list({ limit: 100 }),
        ]);
        setData(statsRes.data);
        setDistribution(distRes.data);
        setTrend(trendRes.data);
        setDeviation(deviationRes.data);
        setProjects((projectsRes.data as PaginatedResponse<Project>).items);
      } catch {}
    };
    fetchData();
  }, [dimension, period]);

  useEffect(() => {
    if (burndownProject) {
      statisticApi.projectBurndown(burndownProject).then(res => setBurndown(res.data)).catch(() => {});
    }
  }, [burndownProject]);

  const typeMap: Record<string, string> = { product: '产研任务', personal: '个人任务', other: '其他需求' };
  const positionMap: Record<string, string> = { product: '产品', design: '设计', frontend: '前端', backend: '后端', test: '测试' };

  const barOption = {
    tooltip: { trigger: 'axis' },
    legend: {},
    xAxis: {
      type: 'category' as const,
      data: [...new Set(data.map(d => d.entity_name || `ID:${d.entity_id}`))],
    },
    yAxis: { type: 'value' as const },
    series: [
      {
        name: '总工时(h)',
        type: 'bar' as const,
        data: data.filter(d => d.metric === 'total_hours').map(d => d.value),
        itemStyle: { color: '#1890ff' },
      },
      ...(data.some(d => d.metric === 'completed_tasks') ? [{
        name: '完成任务数',
        type: 'bar' as const,
        data: data.filter(d => d.metric === 'completed_tasks').map(d => d.value),
        itemStyle: { color: '#52c41a' },
      }] : []),
      ...(data.some(d => d.metric === 'delayed_tasks') ? [{
        name: '延期任务数',
        type: 'bar' as const,
        data: data.filter(d => d.metric === 'delayed_tasks').map(d => d.value),
        itemStyle: { color: '#ff4d4f' },
      }] : []),
    ],
    grid: { left: 60, right: 20, bottom: 30, top: 40 },
  };

  const pieOption = {
    tooltip: { trigger: 'item' as const },
    legend: { bottom: 0 },
    series: [{
      type: 'pie' as const,
      radius: ['40%', '70%'],
      data: distribution.map(d => ({ name: typeMap[d.type] || d.type, value: d.count })),
      emphasis: { itemStyle: { shadowBlur: 10, shadowOffsetX: 0, shadowColor: 'rgba(0, 0, 0, 0.5)' } },
    }],
  };

  const trendOption = {
    tooltip: { trigger: 'axis' as const },
    xAxis: { type: 'category' as const, data: trend.map(t => t.date.slice(5)) },
    yAxis: { type: 'value' as const, name: '工时(h)' },
    series: [{
      data: trend.map(t => t.hours),
      type: 'line' as const,
      smooth: true,
      areaStyle: { opacity: 0.3 },
      itemStyle: { color: '#722ed1' },
    }],
    grid: { left: 50, right: 20, bottom: 30, top: 20 },
  };

  const radarOption = {
    tooltip: {},
    legend: { bottom: 0 },
    radar: {
      indicator: [
        { name: '任务完成率', max: 100 },
        { name: '工时投入', max: 200 },
        { name: '延期率', max: 100 },
        { name: '任务数量', max: 50 },
        { name: '效率(完成/工时)', max: 5 },
      ],
    },
    series: [{
      type: 'radar',
      data: (() => {
        const entities = [...new Set(data.map(d => d.entity_name || `ID:${d.entity_id}`))];
        const colors = ['#1890ff', '#52c41a', '#faad14', '#722ed1', '#eb2f96'];
        return entities.slice(0, 5).map((name, i) => {
          const entityData = data.filter(d => (d.entity_name || `ID:${d.entity_id}`) === name);
          const totalHours = entityData.find(d => d.metric === 'total_hours')?.value || 0;
          const completedTasks = entityData.find(d => d.metric === 'completed_tasks')?.value || 0;
          const taskCount = entityData.find(d => d.metric === 'task_count')?.value || 0;
          const delayedTasks = entityData.find(d => d.metric === 'delayed_tasks')?.value || 0;
          const completionRate = taskCount > 0 ? (completedTasks / taskCount) * 100 : 0;
          const delayRate = taskCount > 0 ? (delayedTasks / taskCount) * 100 : 0;
          const efficiency = totalHours > 0 ? completedTasks / totalHours : 0;
          return {
            value: [completionRate, totalHours, delayRate, taskCount, efficiency],
            name,
            itemStyle: { color: colors[i % colors.length] },
          };
        });
      })(),
    }],
  };

  const deviationOption = {
    tooltip: { trigger: 'axis' as const },
    legend: { data: ['预估工时', '实际工时'] },
    xAxis: {
      type: 'category' as const,
      data: deviation.slice(0, 20).map(d => d.task_name.length > 8 ? d.task_name.slice(0, 8) + '...' : d.task_name),
      axisLabel: { rotate: 30 },
    },
    yAxis: { type: 'value' as const, name: '工时(h)' },
    series: [
      {
        name: '预估工时',
        type: 'bar' as const,
        data: deviation.slice(0, 20).map(d => d.estimated_hours),
        itemStyle: { color: '#1890ff' },
      },
      {
        name: '实际工时',
        type: 'bar' as const,
        data: deviation.slice(0, 20).map(d => d.logged_hours),
        itemStyle: { color: '#52c41a' },
      },
    ],
    grid: { left: 50, right: 20, bottom: 60, top: 30 },
  };

  const burndownOption = burndown.length > 0 ? {
    tooltip: { trigger: 'axis' as const },
    legend: { data: ['理想剩余', '实际剩余'] },
    xAxis: { type: 'category' as const, data: burndown.map(b => b.date.slice(5)) },
    yAxis: { type: 'value' as const, name: '剩余任务数' },
    series: [
      {
        name: '理想剩余',
        type: 'line' as const,
        data: burndown.map(b => b.ideal_remaining),
        lineStyle: { type: 'dashed' as const },
        itemStyle: { color: '#999' },
      },
      {
        name: '实际剩余',
        type: 'line' as const,
        data: burndown.map(b => b.actual_remaining),
        itemStyle: { color: '#1890ff' },
        areaStyle: { opacity: 0.1 },
      },
    ],
    grid: { left: 50, right: 20, bottom: 30, top: 30 },
  } : null;

  const columns = [
    { title: '名称', dataIndex: 'entity_name', key: 'entity_name', render: (v: string | null, r: StatisticItem) => v || `ID:${r.entity_id}` },
    { title: '维度', dataIndex: 'entity_type', key: 'entity_type', render: (v: string) => ({ user: '用户', project: '项目', team: '团队' }[v] || v) },
    { title: '指标', dataIndex: 'metric', key: 'metric', render: (v: string) => ({ total_hours: '总工时', completed_tasks: '完成任务', task_count: '任务数', delayed_tasks: '延期任务' }[v] || v) },
    { title: '数值', dataIndex: 'value', key: 'value', render: (v: number, r: StatisticItem) => r.metric === 'total_hours' ? `${v.toFixed(1)}h` : v },
    { title: '任务类型', dataIndex: 'task_type', key: 'task_type', render: (v: string | null) => v ? typeMap[v] || v : '-' },
  ];

  const handleExport = () => {
    const exportColumns: ExportColumn[] = [
      { header: '名称', dataIndex: 'entity_name', render: (v) => String(v ?? '') },
      { header: '维度', dataIndex: 'entity_type', render: (v) => ({ user: '用户', project: '项目', team: '团队' }[v as string] || String(v)) },
      { header: '指标', dataIndex: 'metric', render: (v) => ({ total_hours: '总工时', completed_tasks: '完成任务', task_count: '任务数', delayed_tasks: '延期任务' }[v as string] || String(v)) },
      { header: '数值', dataIndex: 'value' },
      { header: '任务类型', dataIndex: 'task_type', render: (v) => v ? typeMap[v as string] || String(v) : '-' },
    ];
    exportToExcel(data as unknown as Record<string, unknown>[], exportColumns, `统计数据_${dimension}_${period}`);
    message.success('导出成功');
  };

  return (
    <div>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0 }}>统计分析</h2>
        <Space>
          <Select value={dimension} onChange={setDimension} style={{ width: 120 }} options={[
            { value: 'user', label: '按用户' },
            { value: 'project', label: '按项目' },
            { value: 'team', label: '按团队' },
          ]} />
          <Select value={period} onChange={setPeriod} style={{ width: 120 }} options={[
            { value: 'week', label: '本周' },
            { value: 'month', label: '本月' },
            { value: 'year', label: '本年' },
          ]} />
          <Button icon={<DownloadOutlined />} onClick={handleExport}>导出</Button>
        </Space>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Card title={`${dimension === 'user' ? '用户' : dimension === 'project' ? '项目' : '团队'}统计`}>
            <ReactECharts option={barOption} style={{ height: 320 }} />
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="任务类型分布">
            <ReactECharts option={pieOption} style={{ height: 320 }} />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={12}>
          <Card title="近30天工时趋势">
            <ReactECharts option={trendOption} style={{ height: 280 }} />
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="KPI 雷达图">
            <ReactECharts option={radarOption} style={{ height: 280 }} />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={12}>
          <Card title="工时偏差分析（预估 vs 实际）">
            <ReactECharts option={deviationOption} style={{ height: 320 }} />
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="项目燃尽图" extra={
            <Select
              placeholder="选择项目"
              style={{ width: 180 }}
              value={burndownProject}
              onChange={setBurndownProject}
              options={projects.filter(p => p.status === 'active').map(p => ({ value: p.project_id, label: p.name }))}
            />
          }>
            {burndownOption ? (
              <ReactECharts option={burndownOption} style={{ height: 280 }} />
            ) : (
              <div style={{ textAlign: 'center', padding: 40, color: '#999' }}>请选择一个项目查看燃尽图</div>
            )}
          </Card>
        </Col>
      </Row>

      <Card title="统计数据明细" style={{ marginTop: 16 }}>
        <Table columns={columns} dataSource={data} rowKey={(r) => `${r.entity_id}-${r.metric}`} size="small" pagination={{ pageSize: 20, showTotal: (t) => `共 ${t} 条` }} />
      </Card>
    </div>
  );
};

export default Statistics;
