import React, { useEffect, useState } from 'react';
import { Card, Modal, Form, Select, InputNumber, Input, Button, Space, message, Tooltip } from 'antd';
import { Calendar, Badge } from 'antd';
import { PlusOutlined, ThunderboltOutlined } from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import { workLogApi, WorkLogCreate, WorkLog, PaginatedResponse } from '../services/worklog';
import { taskApi, Task, PaginatedResponse as TaskPaginatedResponse } from '../services/project';

interface WorkLogCalendarProps {
  onLogged?: () => void;
}

const WorkLogCalendar: React.FC<WorkLogCalendarProps> = ({ onLogged }) => {
  const [logs, setLogs] = useState<WorkLog[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs());
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [logsRes, tasksRes] = await Promise.all([
          workLogApi.list({ limit: 500 }),
          taskApi.list({ limit: 100 }),
        ]);
        setLogs((logsRes.data as PaginatedResponse<WorkLog>).items);
        setTasks((tasksRes.data as TaskPaginatedResponse<Task>).items.filter(t => t.status !== 'done'));
      } catch {}
    };
    fetchData();
  }, []);

  const dateCellRender = (value: Dayjs) => {
    const dateStr = value.format('YYYY-MM-DD');
    const dayLogs = logs.filter(l => dayjs(l.date).format('YYYY-MM-DD') === dateStr);
    const totalHours = dayLogs.reduce((s, l) => s + l.hours, 0);
    if (totalHours === 0) return null;
    return (
      <div style={{ padding: '0 4px' }}>
        <Badge
          status={totalHours >= 8 ? 'success' : totalHours >= 4 ? 'warning' : 'default'}
          text={`${totalHours}h`}
          style={{ fontSize: 11 }}
        />
      </div>
    );
  };

  const handleDateSelect = (date: Dayjs) => {
    setSelectedDate(date);
    form.setFieldsValue({ date, hours: 8 });
    setModalOpen(true);
  };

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
      setModalOpen(false);
      onLogged?.();
      const logsRes = await workLogApi.list({ limit: 500 });
      setLogs((logsRes.data as PaginatedResponse<WorkLog>).items);
    } catch {} finally { setLoading(false); }
  };

  const templates = [
    { name: '站会', hours: 0.5, description: '每日站会' },
    { name: '代码评审', hours: 1, description: '代码评审' },
    { name: '需求评审', hours: 1.5, description: '需求评审' },
    { name: '开发工作', hours: 8, description: '日常开发' },
    { name: '测试', hours: 4, description: '功能测试' },
  ];

  const applyTemplate = (template: { name: string; hours: number; description: string }) => {
    form.setFieldsValue({ hours: template.hours, description: template.description });
  };

  return (
    <Card title={<Space><ThunderboltOutlined />工时日历</Space>} size="small">
      <Calendar cellRender={(current, info) => {
        if (info.type === 'date') return dateCellRender(current);
        return null;
      }} onSelect={handleDateSelect} />

      <Modal
        title={`录入工时 - ${selectedDate.format('YYYY-MM-DD')}`}
        open={modalOpen}
        onOk={handleSubmit}
        onCancel={() => setModalOpen(false)}
        width={480}
      >
        <Form form={form} layout="vertical">
          <Form.Item label="快捷模板">
            <Space wrap>
              {templates.map(t => (
                <Button key={t.name} size="small" onClick={() => applyTemplate(t)}>
                  {t.name}({t.hours}h)
                </Button>
              ))}
            </Space>
          </Form.Item>
          <Form.Item name="task_id" label="关联任务" rules={[{ required: true, message: '请选择任务' }]}>
            <Select showSearch optionFilterProp="label" placeholder="选择任务"
              options={tasks.map(t => ({ value: t.task_id, label: t.name }))} />
          </Form.Item>
          <Space style={{ width: '100%' }} size="large">
            <Form.Item name="date" label="日期" rules={[{ required: true }]}>
              <Input type="date" value={selectedDate.format('YYYY-MM-DD')} readOnly style={{ width: 180 }} />
            </Form.Item>
            <Form.Item name="hours" label="工时(h)" rules={[{ required: true, message: '请输入工时' }]}>
              <InputNumber min={0.5} max={24} step={0.5} style={{ width: 150 }} />
            </Form.Item>
          </Space>
          <Form.Item name="description" label="说明">
            <Input.TextArea rows={2} placeholder="工时说明（选填）" />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
};

export default WorkLogCalendar;
