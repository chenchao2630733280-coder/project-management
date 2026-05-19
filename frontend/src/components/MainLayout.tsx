import React, { useState, useEffect } from 'react';
import { Layout, Menu, Avatar, Dropdown, Badge, Space, Input, Tooltip, Switch, Button } from 'antd';
import {
  DashboardOutlined,
  ProjectOutlined,
  UnorderedListOutlined,
  ClockCircleOutlined,
  FileTextOutlined,
  BarChartOutlined,
  BellOutlined,
  SettingOutlined,
  UserOutlined,
  LogoutOutlined,
  TeamOutlined,
  FundOutlined,
  SearchOutlined,
  BulbOutlined,
  BulbFilled,
} from '@ant-design/icons';
import { useNavigate, useLocation, Outlet } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { notificationApi } from '../services/statistic';
import GlobalSearch from './GlobalSearch';

const { Header, Sider, Content } = Layout;

const positionMap: Record<string, string> = { product: '产品', design: '设计', frontend: '前端', backend: '后端', test: '测试' };

const MainLayout: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  useEffect(() => {
    const fetchUnread = async () => {
      try {
        const res = await notificationApi.unreadCount();
        setUnreadCount(res.data.unread_count);
      } catch {}
    };
    fetchUnread();
    const interval = setInterval(fetchUnread, 60000);
    return () => clearInterval(interval);
  }, []);

  const roleLabels: Record<string, string> = {
    member: '普通成员',
    leader: '产研负责人',
    manager: '管理层',
    admin: '系统管理员',
  };

  const menuItems = [
    { key: '/dashboard', icon: <DashboardOutlined />, label: '仪表盘' },
    { key: '/projects', icon: <ProjectOutlined />, label: '项目管理' },
    { key: '/tasks', icon: <UnorderedListOutlined />, label: '任务管理' },
    { key: '/worklogs', icon: <ClockCircleOutlined />, label: '工时管理' },
    { key: '/weekly-reports', icon: <FileTextOutlined />, label: '周报管理' },
    { key: '/gantt', icon: <FundOutlined />, label: '排期甘特图' },
    { key: '/statistics', icon: <BarChartOutlined />, label: '统计分析' },
    { key: '/notifications', icon: <Badge count={unreadCount} size="small"><BellOutlined /></Badge>, label: '通知' },
    ...(user?.role === 'admin' ? [
      { key: '/users', icon: <TeamOutlined />, label: '用户管理' },
      { key: '/settings', icon: <SettingOutlined />, label: '系统设置' },
    ] : []),
  ];

  const userMenu = {
    items: [
      { key: 'profile', icon: <UserOutlined />, label: '个人信息' },
      { type: 'divider' as const },
      { key: 'logout', icon: <LogoutOutlined />, label: '退出登录', danger: true },
    ],
    onClick: ({ key }: { key: string }) => {
      if (key === 'logout') {
        logout();
        navigate('/login');
      }
    },
  };

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider collapsible collapsed={collapsed} onCollapse={setCollapsed} theme="dark" breakpoint="lg" collapsedWidth={80}>
        <div style={{ height: 64, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: collapsed ? 16 : 20, fontWeight: 'bold' }}>
          {collapsed ? 'PM' : '项目管理'}
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[location.pathname]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>
      <Layout>
        <Header style={{ padding: '0 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', boxShadow: '0 1px 4px rgba(0,0,0,0.08)' }}>
          <span style={{ fontSize: 18, fontWeight: 600 }}>
            项目管理系统
          </span>
          <Space size="middle">
            <Tooltip title="全局搜索 (Ctrl+K)">
              <Input
                prefix={<SearchOutlined />}
                placeholder="搜索..."
                style={{ width: 200, cursor: 'pointer' }}
                readOnly
                onClick={() => window.dispatchEvent(new Event('open-global-search'))}
              />
            </Tooltip>
            <Tooltip title={isDark ? '切换亮色模式' : '切换暗色模式'}>
              <Button
                type="text"
                icon={isDark ? <BulbFilled /> : <BulbOutlined />}
                onClick={toggleTheme}
              />
            </Tooltip>
            <Dropdown menu={userMenu}>
              <Space style={{ cursor: 'pointer' }}>
                <Avatar icon={<UserOutlined />} />
                <span>{user?.name}</span>
                <span style={{ fontSize: 12, opacity: 0.6 }}>
                  ({roleLabels[user?.role || 'member']}{user?.position ? `·${positionMap[user.position] || user.position}` : ''})
                </span>
              </Space>
            </Dropdown>
          </Space>
        </Header>
        <Content style={{ margin: 16, padding: 24, borderRadius: 8, minHeight: 280, overflow: 'auto' }}>
          <Outlet />
        </Content>
      </Layout>
      <GlobalSearch />
    </Layout>
  );
};

export default MainLayout;
