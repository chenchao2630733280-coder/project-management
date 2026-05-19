import React, { useState } from 'react';
import { Popover, DatePicker, InputNumber, Input, Button, Space, message } from 'antd';
import { ClockCircleOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { workLogApi } from '../services/worklog';

interface QuickWorklogProps {
  taskId: number;
  taskName: string;
  onSuccess?: () => void;
}

const QuickWorklogEntry: React.FC<QuickWorklogProps> = ({ taskId, taskName, onSuccess }) => {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(dayjs());
  const [hours, setHours] = useState<number>(8);
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);

  const quickHours = [0.5, 1, 2, 4, 6, 8];

  const handleSubmit = async () => {
    if (!hours || hours <= 0) {
      message.warning('请输入工时');
      return;
    }
    setLoading(true);
    try {
      await workLogApi.create({
        task_id: taskId,
        date: date.toISOString(),
        hours,
        description: description || undefined,
      });
      message.success(`${taskName} - 录入 ${hours}h 成功`);
      setOpen(false);
      setDescription('');
      setHours(8);
      setDate(dayjs());
      onSuccess?.();
    } catch {
      message.error('录入失败');
    } finally {
      setLoading(false);
    }
  };

  const content = (
    <div style={{ width: 280 }}>
      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 13, color: '#666', marginBottom: 4 }}>日期</div>
        <DatePicker
          value={date}
          onChange={v => v && setDate(v)}
          style={{ width: '100%' }}
          allowClear={false}
        />
      </div>
      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 13, color: '#666', marginBottom: 4 }}>工时(h)</div>
        <Space wrap style={{ marginBottom: 8 }}>
          {quickHours.map(h => (
            <Button
              key={h}
              size="small"
              type={hours === h ? 'primary' : 'default'}
              onClick={() => setHours(h)}
            >
              {h}h
            </Button>
          ))}
        </Space>
        <InputNumber
          value={hours}
          onChange={v => v && setHours(v)}
          min={0.5}
          max={24}
          step={0.5}
          style={{ width: '100%' }}
          addonAfter="h"
        />
      </div>
      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 13, color: '#666', marginBottom: 4 }}>说明（选填）</div>
        <Input
          value={description}
          onChange={e => setDescription(e.target.value)}
          placeholder="工时说明"
          onPressEnter={handleSubmit}
        />
      </div>
      <Button type="primary" onClick={handleSubmit} loading={loading} block>
        确认录入
      </Button>
    </div>
  );

  return (
    <Popover
      content={content}
      title={`快捷录入 - ${taskName}`}
      trigger="click"
      open={open}
      onOpenChange={setOpen}
      placement="left"
    >
      <Button
        type="link"
        icon={<ClockCircleOutlined />}
        size="small"
        onClick={e => e.stopPropagation()}
      >
        录工时
      </Button>
    </Popover>
  );
};

export default QuickWorklogEntry;
