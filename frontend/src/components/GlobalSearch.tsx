import React, { useEffect, useState, useCallback } from 'react';
import { Modal, Input, List, Tag, Space, Typography } from 'antd';
import { SearchOutlined, ProjectOutlined, FileTextOutlined, UserOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { taskApi, Task, PaginatedResponse } from '../services/project';
import { projectApi, Project } from '../services/project';
import { userApi, User, PaginatedResponse as UserPaginatedResponse } from '../services/auth';

const { Text } = Typography;

const statusMap: Record<string, { color: string; label: string }> = {
  todo: { color: 'default', label: '未开始' },
  in_progress: { color: 'processing', label: '进行中' },
  done: { color: 'success', label: '已完成' },
  delayed: { color: 'error', label: '延期' },
};

const projectStatusMap: Record<string, { color: string; label: string }> = {
  active: { color: 'green', label: '进行中' },
  archived: { color: 'default', label: '已归档' },
  completed: { color: 'blue', label: '已完成' },
};

interface SearchResult {
  key: string;
  title: string;
  description: string;
  type: 'task' | 'project' | 'user';
  icon: React.ReactNode;
  tags: React.ReactNode[];
  path: string;
}

const GlobalSearch: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setOpen(prev => !prev);
      }
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    const handleOpenSearch = () => setOpen(true);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('open-global-search', handleOpenSearch);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('open-global-search', handleOpenSearch);
    };
  }, []);

  const search = useCallback(async (kw: string) => {
    if (!kw.trim()) { setResults([]); return; }
    setLoading(true);
    try {
      const [tasksRes, projectsRes, usersRes] = await Promise.all([
        taskApi.list({ keyword: kw, limit: 5 }),
        projectApi.list({ keyword: kw, limit: 5 }),
        userApi.list({ keyword: kw, limit: 5 }),
      ]);
      const taskData = (tasksRes.data as PaginatedResponse<Task>).items;
      const projectData = (projectsRes.data as PaginatedResponse<Project>).items;
      const userData = (usersRes.data as UserPaginatedResponse<User>).items;

      const searchResults: SearchResult[] = [
        ...projectData.map(p => ({
          key: `project-${p.project_id}`,
          title: p.name,
          description: p.description || '无描述',
          type: 'project' as const,
          icon: <ProjectOutlined style={{ color: '#1890ff' }} />,
          tags: [<Tag key="type" color="blue">{p.type === 'product' ? '产研项目' : p.type === 'personal' ? '个人项目' : '其他'}</Tag>, <Tag key="status" color={projectStatusMap[p.status]?.color}>{projectStatusMap[p.status]?.label || p.status}</Tag>],
          path: '/projects',
        })),
        ...taskData.map(t => ({
          key: `task-${t.task_id}`,
          title: t.name,
          description: t.project_name || '未关联项目',
          type: 'task' as const,
          icon: <FileTextOutlined style={{ color: '#52c41a' }} />,
          tags: [<Tag key="status" color={statusMap[t.status]?.color}>{statusMap[t.status]?.label || t.status}</Tag>, <Tag key="priority">{t.priority === 'urgent' ? '紧急' : t.priority === 'high' ? '高' : t.priority === 'medium' ? '中' : '低'}</Tag>],
          path: '/tasks',
        })),
        ...userData.map(u => ({
          key: `user-${u.user_id}`,
          title: u.name,
          description: `${u.email} · ${u.department || '无部门'}`,
          type: 'user' as const,
          icon: <UserOutlined style={{ color: '#722ed1' }} />,
          tags: [<Tag key="position">{u.position === 'product' ? '产品' : u.position === 'design' ? '设计' : u.position === 'frontend' ? '前端' : u.position === 'backend' ? '后端' : '测试'}</Tag>],
          path: '/users',
        })),
      ];
      setResults(searchResults);
    } catch {}
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => search(keyword), 300);
    return () => clearTimeout(timer);
  }, [keyword, search]);

  const handleSelect = (item: SearchResult) => {
    setOpen(false);
    setKeyword('');
    navigate(item.path);
  };

  return (
    <Modal
      open={open}
      onCancel={() => { setOpen(false); setKeyword(''); }}
      footer={null}
      closable={false}
      width={600}
      style={{ top: 120 }}
      styles={{ body: { padding: 0 } }}
    >
      <div style={{ padding: '12px 16px', borderBottom: '1px solid #f0f0f0' }}>
        <Input
          prefix={<SearchOutlined style={{ color: '#999' }} />}
          placeholder="搜索项目、任务、成员... (Ctrl+K)"
          value={keyword}
          onChange={e => setKeyword(e.target.value)}
          autoFocus
          size="large"
          variant="borderless"
          style={{ fontSize: 16 }}
        />
      </div>
      <div style={{ maxHeight: 400, overflowY: 'auto' }}>
        {results.length > 0 ? (
          <List
            loading={loading}
            dataSource={results}
            renderItem={(item) => (
              <List.Item
                style={{ padding: '10px 16px', cursor: 'pointer' }}
                onClick={() => handleSelect(item)}
                onMouseEnter={e => (e.currentTarget.style.background = '#f5f5f5')}
                onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
              >
                <List.Item.Meta
                  avatar={item.icon}
                  title={<Text strong>{item.title}</Text>}
                  description={
                    <Space size={4}>
                      <Text type="secondary" style={{ fontSize: 12 }}>{item.description}</Text>
                      {item.tags}
                    </Space>
                  }
                />
              </List.Item>
            )}
          />
        ) : keyword ? (
          <div style={{ padding: 40, textAlign: 'center', color: '#999' }}>
            {loading ? '搜索中...' : '未找到相关结果'}
          </div>
        ) : (
          <div style={{ padding: 40, textAlign: 'center', color: '#999' }}>
            输入关键词搜索项目、任务或成员
          </div>
        )}
      </div>
      <div style={{ padding: '8px 16px', borderTop: '1px solid #f0f0f0', textAlign: 'right' }}>
        <Text type="secondary" style={{ fontSize: 11 }}>ESC 关闭 · Enter 选择 · ↑↓ 导航</Text>
      </div>
    </Modal>
  );
};

export default GlobalSearch;
