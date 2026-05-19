import React, { useEffect, useState } from 'react';
import { Card, Form, Select, DatePicker, InputNumber, Input, Button, Space, message, Row, Col, Tag, Switch, Tooltip } from 'antd';
import { ThunderboltOutlined, PlusOutlined, CopyOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { workLogApi, WorkLogCreate, WorkLog, PaginatedResponse } from '../services/worklog';
import { taskApi, Task, PaginatedResponse as TaskPaginatedResponse } from '../services/project';

const statusMap: Record<string, { color: string; label: string }> = {
  todo: { color: 'default', label: '未开始' },
  in_progress: { color: 'processing', label: '进行中' },
  done: { color: 'success', label: '已完成' },
  delayed: { color: 'error', label: '延期' },
};

interface QuickWorkLogPanelProps {
  onLogged?: () => void;
  compact?: boolean;
}

const QuickWorkLogPanel: React.FC<QuickWorkLogPanelProps> = ({ onLogged, compact }) => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm();
  const [lastTaskId, setLastTaskId] = useState<number | null>(null);
  const [continuousMode, setContinuousMode] = useState(() => {
    return localStorage.getItem('continuousMode') === 'true';
  });

  useEffect(() => {
    const fetchTasks = async () => {
      try {
        const res = await taskApi.list({ limit: 100 });
        const data = res.data as TaskPaginatedResponse<Task>;
        const activeTasks = data.items.filter(t => t.status !== 'done');
        setTasks(activeTasks);
      } catch {}
    };
    fetchTasks();

    const saved = localStorage.getItem('lastWorkLogTaskId');
    if (saved) setLastTaskId(Number(saved));
  }, []);

  useEffect(() => {
    if (lastTaskId && tasks.length > 0) {
      form.setFieldsValue({ task_id: lastTaskId });
    }
  }, [lastTaskId, tasks]);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setLoading(true);
      const data: WorkLogCreate = {
        task_id: values.task_id,
        date: values.date.toISOString(),
        hours: values.hours,
        description: values.description,
      };
      await workLogApi.create(data);
      message.success('工时录入成功');
      localStorage.setItem('lastWorkLogTaskId', String(values.task_id));
      if (continuousMode) {
        form.setFieldsValue({ hours: undefined, description: undefined });
      } else {
        form.setFieldsValue({ hours: undefined, description: undefined });
      }
      onLogged?.();
    } catch {
    } finally {
      setLoading(false);
    }
  };

  const handleCopyYesterday = async () => {
    try {
      const yesterday = dayjs().subtract(1, 'day');
      const res = await workLogApi.list({ limit: 100 });
      const data = res.data as PaginatedResponse<WorkLog>;
      const yesterdayLogs = data.items.filter(l => dayjs(l.date).format('YYYY-MM-DD') === yesterday.format('YYYY-MM-DD'));
      if (yesterdayLogs.length === 0) {
        message.info('昨天没有工时记录');
        return;
      }
      let created = 0;
      for (const log of yesterdayLogs) {
        try {
          await workLogApi.create({
            task_id: log.task_id,
            date: dayjs().toISOString(),
            hours: log.hours,
            description: log.description || undefined,
          });
          created++;
        } catch {}
      }
      message.success(`已复制 ${created} 条昨日工时到今天`);
      onLogged?.();
    } catch {
      message.error('复制失败');
    }
  };

  const toggleContinuous = (checked: boolean) => {
    setContinuousMode(checked);
    localStorage.setItem('continuousMode', String(checked));
  };

  const taskOptions = tasks.map(t => ({
    value: t.task_id,
    label: (
      <Space>
        <span>{t.name}</span>
        {t.project_name && <Tag color="blue" style={{ fontSize: 11 }}>{t.project_name}</Tag>}
        <Tag color={statusMap[t.status]?.color} style={{ fontSize: 11 }}>{statusMap[t.status]?.label}</Tag>
      </Space>
    ),
    text: `${t.name} ${t.project_name || ''}`,
  }));

  const continuousToggle = (
    <Space size={4}>
      <Tooltip title="连续录入模式：提交后保留任务和日期，仅清空工时和说明">
        <Switch size="small" checked={continuousMode} onChange={toggleContinuous} />
      </Tooltip>
      <span style={{ fontSize: 12, color: '#999' }}>连续录入</span>
    </Space>
  );

  if (compact) {
    return (
      <Card
        title={<Space><ThunderboltOutlined />快速录入工时</Space>}
        extra={<Space>{continuousToggle}<Tooltip title="复制昨日工时"><Button size="small" icon={<CopyOutlined />} onClick={handleCopyYesterday} /></Tooltip></Space>}
        size="small"
        style={{ marginBottom: 16 }}
        styles={{ body: { padding: '12px 16px' } }}
      >
        <Form form={form} layout="inline" style={{ flexWrap: 'wrap', gap: 8 }}>
          <Form.Item name="task_id" rules={[{ required: true, message: '请选择任务' }]} style={{ marginBottom: 0, minWidth: 240 }}>
            <Select
              showSearch
              optionFilterProp="text"
              placeholder="选择任务"
              options={taskOptions}
              style={{ minWidth: 240 }}
            />
          </Form.Item>
          <Form.Item name="date" initialValue={dayjs()} rules={[{ required: true }]} style={{ marginBottom: 0 }}>
            <DatePicker allowClear={false} />
          </Form.Item>
          <Form.Item name="hours" rules={[{ required: true, message: '请输入工时' }]} style={{ marginBottom: 0 }}>
            <InputNumber min={0.5} max={24} step={0.5} placeholder="工时(h)" style={{ width: 100 }} />
          </Form.Item>
          <Form.Item name="description" style={{ marginBottom: 0, minWidth: 160 }}>
            <Input placeholder="说明（选填）" />
          </Form.Item>
          <Form.Item style={{ marginBottom: 0 }}>
            <Button type="primary" icon={<PlusOutlined />} loading={loading} onClick={handleSubmit}>
              录入
            </Button>
          </Form.Item>
        </Form>
      </Card>
    );
  }

  return (
    <Card
      title={<Space><ThunderboltOutlined style={{ color: '#1890ff' }} />今日工时快速录入</Space>}
      extra={<Space>{continuousToggle}<Button icon={<CopyOutlined />} onClick={handleCopyYesterday}>复制昨日</Button></Space>}
      style={{ marginBottom: 16 }}
      styles={{ body: { paddingTop: 16 } }}
    >
      <Form form={form} layout="vertical">
        <Row gutter={16}>
          <Col xs={24} md={12}>
            <Form.Item name="task_id" label="关联任务" rules={[{ required: true, message: '请选择任务' }]}>
              <Select
                showSearch
                optionFilterProp="text"
                placeholder="搜索并选择任务"
                options={taskOptions}
              />
            </Form.Item>
          </Col>
          <Col xs={12} md={6}>
            <Form.Item name="date" label="日期" initialValue={dayjs()} rules={[{ required: true }]}>
              <DatePicker style={{ width: '100%' }} allowClear={false} />
            </Form.Item>
          </Col>
          <Col xs={12} md={6}>
            <Form.Item name="hours" label="工时(h)" rules={[{ required: true, message: '请输入工时' }]}>
              <InputNumber min={0.5} max={24} step={0.5} style={{ width: '100%' }} placeholder="0.5 ~ 24" />
            </Form.Item>
          </Col>
        </Row>
        <Row gutter={16}>
          <Col xs={24} md={18}>
            <Form.Item name="description" label="说明">
              <Input.TextArea rows={2} placeholder="工时说明（选填）" />
            </Form.Item>
          </Col>
          <Col xs={24} md={6} style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: 24 }}>
            <Button type="primary" icon={<PlusOutlined />} loading={loading} onClick={handleSubmit} block size="large">
              录入工时
            </Button>
          </Col>
        </Row>
      </Form>
    </Card>
  );
};

export default QuickWorkLogPanel;
