import React, { useEffect, useState } from 'react';
import { Select, Radio, Card, Tooltip, Space, Spin, Segmented } from 'antd';
import dayjs from 'dayjs';
import { ganttApi, GanttMemberItem, GanttProjectItem } from '../services/statistic';

const positionMap: Record<string, string> = { product: '产品', design: '设计', frontend: '前端', backend: '后端', test: '测试' };
const statusColors: Record<string, string> = {
  todo: '#d9d9d9',
  in_progress: '#1890ff',
  done: '#52c41a',
  delayed: '#ff4d4f',
};
const statusLabels: Record<string, string> = { todo: '未开始', in_progress: '进行中', done: '已完成', delayed: '延期' };

type ZoomLevel = 'day' | 'week' | 'month';

const GanttChart: React.FC = () => {
  const [dimension, setDimension] = useState<'member' | 'project'>('member');
  const [positionFilter, setPositionFilter] = useState<string | undefined>(undefined);
  const [memberData, setMemberData] = useState<GanttMemberItem[]>([]);
  const [projectData, setProjectData] = useState<GanttProjectItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [zoom, setZoom] = useState<ZoomLevel>('day');

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        if (dimension === 'member') {
          const res = await ganttApi.byMember(positionFilter);
          setMemberData(res.data);
        } else {
          const res = await ganttApi.byProject();
          setProjectData(res.data);
        }
      } catch {}
      setLoading(false);
    };
    fetchData();
  }, [dimension, positionFilter]);

  const allTasks = dimension === 'member'
    ? memberData.flatMap(m => m.tasks)
    : projectData.flatMap(p => p.tasks);

  const dates = allTasks
    .filter(t => t.start_date && t.end_date)
    .flatMap(t => [dayjs(t.start_date), dayjs(t.end_date)]);
  const minDate = dates.length ? dates.reduce((a, b) => a.isBefore(b) ? a : b) : dayjs().subtract(7, 'day');
  const maxDate = dates.length ? dates.reduce((a, b) => a.isAfter(b) ? a : b) : dayjs().add(14, 'day');

  const zoomConfig: Record<ZoomLevel, { dayWidth: number; labelFn: (d: dayjs.Dayjs) => string; stepFn: (d: dayjs.Dayjs) => dayjs.Dayjs }> = {
    day: { dayWidth: 28, labelFn: d => d.format('MM/DD'), stepFn: d => d.add(1, 'day') },
    week: { dayWidth: 14, labelFn: d => d.format('MM/DD'), stepFn: d => d.add(7, 'day') },
    month: { dayWidth: 4, labelFn: d => d.format('YYYY/MM'), stepFn: d => d.add(1, 'month') },
  };

  const { dayWidth, labelFn, stepFn } = zoomConfig[zoom];
  const rowHeight = 40;
  const labelWidth = 200;
  const totalDays = maxDate.diff(minDate, 'day') + 1;
  const chartWidth = totalDays * dayWidth;

  const getDateIndex = (dateStr: string | null): number => {
    if (!dateStr) return 0;
    return dayjs(dateStr).diff(minDate, 'day') * dayWidth;
  };

  const getBarWidth = (start: string | null, end: string | null) => {
    if (!start || !end) return dayWidth * 3;
    return Math.max(dayjs(end).diff(dayjs(start), 'day') + 1, 1) * dayWidth;
  };

  const todayIndex = dayjs().diff(minDate, 'day') * dayWidth;

  const renderTimeline = () => {
    const headers: React.ReactNode[] = [];
    let current = minDate.startOf('month');
    while (current.isBefore(maxDate)) {
      const next = stepFn(current);
      const left = current.diff(minDate, 'day') * dayWidth;
      const width = next.diff(current, 'day') * dayWidth;
      headers.push(
        <div key={current.format('YYYY-MM-DD')} style={{
          position: 'absolute', left, top: 0, width, height: 36,
          borderRight: '1px solid #e8e8e8', background: '#fafafa',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 11, color: '#666', fontWeight: 500,
        }}>
          {labelFn(current)}
        </div>
      );
      current = next;
    }

    return (
      <div style={{ display: 'flex', borderBottom: '1px solid #e8e8e8', background: '#fafafa' }}>
        <div style={{ width: labelWidth, minWidth: labelWidth, padding: '8px 12px', fontWeight: 600, borderRight: '1px solid #e8e8e8' }}>
          {dimension === 'member' ? '成员' : '项目'}
        </div>
        <div style={{ position: 'relative', height: 36, width: chartWidth, minWidth: chartWidth }}>
          {headers}
        </div>
      </div>
    );
  };

  const renderGrid = () => {
    if (zoom !== 'day') return null;
    return Array.from({ length: totalDays }, (_, i) => {
      const d = minDate.add(i, 'day');
      const isWeekend = d.day() === 0 || d.day() === 6;
      return <div key={i} style={{ position: 'absolute', left: i * dayWidth, top: 0, width: dayWidth, height: rowHeight, borderRight: '1px solid #f5f5f5', background: isWeekend ? '#fcfcfc' : '#fff' }} />;
    });
  };

  const renderTodayLine = () => {
    if (todayIndex < 0 || todayIndex > chartWidth) return null;
    return (
      <div style={{
        position: 'absolute',
        left: todayIndex + dayWidth / 2,
        top: 0,
        width: 2,
        height: '100%',
        background: '#ff4d4f',
        opacity: 0.5,
        zIndex: 10,
        pointerEvents: 'none',
      }} />
    );
  };

  const renderTaskBar = (task: { task_id: number; name: string; project_name?: string | null; assignee_name?: string | null; assignee_position?: string | null; start_date: string | null; end_date: string | null; status: string; progress: number }) => (
    <Tooltip key={task.task_id} title={
      <div>
        <div><strong>{task.name}</strong></div>
        {task.project_name !== undefined && <div>项目: {task.project_name || '-'}</div>}
        {task.assignee_name !== undefined && <div>负责人: {task.assignee_name || '-'}{task.assignee_position ? `(${positionMap[task.assignee_position] || task.assignee_position})` : ''}</div>}
        <div>状态: {statusLabels[task.status] || task.status}</div>
        <div>周期: {task.start_date || '?'} ~ {task.end_date || '?'}</div>
        <div>进度: {task.progress}%</div>
      </div>
    }>
      <div style={{
        position: 'absolute',
        left: getDateIndex(task.start_date),
        top: 8,
        width: getBarWidth(task.start_date, task.end_date),
        height: 24,
        background: statusColors[task.status] || '#1890ff',
        borderRadius: 4,
        display: 'flex',
        alignItems: 'center',
        paddingLeft: 6,
        color: '#fff',
        fontSize: zoom === 'month' ? 9 : 11,
        fontWeight: 500,
        overflow: 'hidden',
        whiteSpace: 'nowrap',
        textOverflow: 'ellipsis',
        cursor: 'pointer',
      }}>
        {zoom !== 'month' && task.name}
      </div>
    </Tooltip>
  );

  const renderRows = () => {
    const rows: React.ReactNode[] = [];

    if (dimension === 'member') {
      memberData.forEach((member) => {
        rows.push(
          <div key={`m-${member.user_id}`} style={{ display: 'flex', borderBottom: '1px solid #f0f0f0', background: '#fafafa' }}>
            <div style={{ width: labelWidth, minWidth: labelWidth, padding: '8px 12px', borderRight: '1px solid #e8e8e8', fontWeight: 500, fontSize: 13 }}>
              {member.name} <span style={{ color: '#999', fontSize: 11 }}>({positionMap[member.position] || member.position})</span>
            </div>
            <div style={{ position: 'relative', height: rowHeight, width: chartWidth, minWidth: chartWidth }}>
              {renderGrid()}
              {renderTodayLine()}
              {member.tasks.map(task => renderTaskBar(task))}
            </div>
          </div>
        );
      });
    } else {
      projectData.forEach((project) => {
        rows.push(
          <div key={`p-${project.project_id}`} style={{ display: 'flex', borderBottom: '1px solid #f0f0f0', background: '#fafafa' }}>
            <div style={{ width: labelWidth, minWidth: labelWidth, padding: '8px 12px', borderRight: '1px solid #e8e8e8', fontWeight: 500, fontSize: 13 }}>
              {project.name}
            </div>
            <div style={{ position: 'relative', height: rowHeight, width: chartWidth, minWidth: chartWidth }}>
              {renderGrid()}
              {renderTodayLine()}
              {project.tasks.map(task => renderTaskBar(task))}
            </div>
          </div>
        );
      });
    }

    return rows;
  };

  return (
    <div>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0 }}>人力排期甘特图</h2>
        <Space>
          <Segmented
            value={zoom}
            onChange={v => setZoom(v as ZoomLevel)}
            options={[
              { label: '日视图', value: 'day' },
              { label: '周视图', value: 'week' },
              { label: '月视图', value: 'month' },
            ]}
          />
          <Radio.Group value={dimension} onChange={e => setDimension(e.target.value)} optionType="button" buttonStyle="solid">
            <Radio.Button value="member">按人员</Radio.Button>
            <Radio.Button value="project">按项目</Radio.Button>
          </Radio.Group>
          {dimension === 'member' && (
            <Select placeholder="筛选岗位" allowClear style={{ width: 120 }} value={positionFilter} onChange={setPositionFilter}>
              {Object.entries(positionMap).map(([k, v]) => <Select.Option key={k} value={k}>{v}</Select.Option>)}
            </Select>
          )}
        </Space>
      </div>

      <Card styles={{ body: { padding: 0 } }}>
        {loading ? <div style={{ padding: 48, textAlign: 'center' }}><Spin /></div> : (
          <div style={{ overflowX: 'auto' }}>
            <div style={{ minWidth: labelWidth + chartWidth }}>
              {renderTimeline()}
              {renderRows()}
              {memberData.length === 0 && projectData.length === 0 && (
                <div style={{ padding: 48, textAlign: 'center', color: '#999' }}>暂无排期数据，请先创建任务并设置起止日期</div>
              )}
            </div>
          </div>
        )}
      </Card>

      <div style={{ marginTop: 12, display: 'flex', gap: 16, alignItems: 'center' }}>
        {Object.entries(statusColors).map(([k, v]) => (
          <span key={k} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ width: 14, height: 14, borderRadius: 3, background: v, display: 'inline-block' }} />
            <span style={{ fontSize: 12, color: '#666' }}>{statusLabels[k]}</span>
          </span>
        ))}
        <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <span style={{ width: 14, height: 2, background: '#ff4d4f', display: 'inline-block', opacity: 0.5 }} />
          <span style={{ fontSize: 12, color: '#666' }}>今日</span>
        </span>
      </div>
    </div>
  );
};

export default GanttChart;
