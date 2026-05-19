import React, { useEffect, useState } from 'react';
import { List, Button, Badge, Card, Space, message, Empty, Select } from 'antd';
import { BellOutlined, CheckOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { notificationApi, PaginatedResponse } from '../services/statistic';

interface NotificationItem {
  notification_id: number;
  title: string;
  content: string | null;
  type: string;
  is_read: boolean;
  created_at: string;
}

const typeMap: Record<string, string> = {
  system: '系统',
  task: '任务',
  report: '周报',
  reminder: '提醒',
};

const Notifications: React.FC = () => {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [typeFilter, setTypeFilter] = useState<string | undefined>(undefined);
  const [readFilter, setReadFilter] = useState<boolean | undefined>(undefined);

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number | boolean> = {};
      if (typeFilter) params.type = typeFilter;
      if (readFilter !== undefined) params.is_read = readFilter;
      const res = await notificationApi.list(params);
      const data = res.data as PaginatedResponse<NotificationItem>;
      setNotifications(data.items);
    } catch { message.error('获取通知失败'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchNotifications(); }, [typeFilter, readFilter]);

  const markRead = async (id: number) => {
    try {
      await notificationApi.markRead(id);
      setNotifications(prev => prev.map(n => n.notification_id === id ? { ...n, is_read: true } : n));
    } catch { message.error('操作失败'); }
  };

  const markAllRead = async () => {
    try {
      await notificationApi.markAllRead();
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
      message.success('全部已读');
    } catch { message.error('操作失败'); }
  };

  return (
    <div>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between' }}>
        <Space>
          <Select placeholder="类型筛选" allowClear style={{ width: 120 }} value={typeFilter}
            onChange={v => setTypeFilter(v)}>
            {Object.entries(typeMap).map(([k, v]) => <Select.Option key={k} value={k}>{v}</Select.Option>)}
          </Select>
          <Select placeholder="已读/未读" allowClear style={{ width: 120 }} value={readFilter}
            onChange={v => setReadFilter(v)}>
            <Select.Option value={false}>未读</Select.Option>
            <Select.Option value={true}>已读</Select.Option>
          </Select>
        </Space>
        <Button icon={<CheckOutlined />} onClick={markAllRead}>全部已读</Button>
      </div>
      <Card>
        {notifications.length === 0 ? (
          <Empty description="暂无通知" image={Empty.PRESENTED_IMAGE_SIMPLE} />
        ) : (
          <List
            loading={loading}
            dataSource={notifications}
            renderItem={(item) => (
              <List.Item
                actions={[
                  !item.is_read && <Button type="link" size="small" onClick={() => markRead(item.notification_id)}>标为已读</Button>,
                ].filter(Boolean)}
                style={{ background: item.is_read ? 'transparent' : '#f0f5ff', padding: '12px 16px', borderRadius: 8, marginBottom: 8 }}
              >
                <List.Item.Meta
                  avatar={<Badge dot={!item.is_read}><BellOutlined style={{ fontSize: 20, color: item.is_read ? '#999' : '#1890ff' }} /></Badge>}
                  title={<span style={{ fontWeight: item.is_read ? 400 : 600 }}>{item.title}</span>}
                  description={
                    <div>
                      {item.content && <div style={{ color: '#666', marginBottom: 4 }}>{item.content}</div>}
                      <Space size={8}>
                        <span style={{ fontSize: 12, color: '#999' }}>{typeMap[item.type] || item.type}</span>
                        <span style={{ fontSize: 12, color: '#999' }}>{dayjs(item.created_at).format('YYYY-MM-DD HH:mm')}</span>
                      </Space>
                    </div>
                  }
                />
              </List.Item>
            )}
          />
        )}
      </Card>
    </div>
  );
};

export default Notifications;
