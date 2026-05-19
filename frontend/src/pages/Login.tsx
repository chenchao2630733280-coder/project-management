import React, { useState } from 'react';
import { Form, Input, Button, Card, message, Tabs, Select } from 'antd';
import { UserOutlined, LockOutlined, MailOutlined } from '@ant-design/icons';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';

const positionOptions = [
  { value: 'product', label: '产品' },
  { value: 'design', label: '设计' },
  { value: 'frontend', label: '前端' },
  { value: 'backend', label: '后端' },
  { value: 'test', label: '测试' },
];

const LoginPage: React.FC = () => {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const onLogin = async (values: { email: string; password: string }) => {
    setLoading(true);
    try { await login(values.email, values.password); message.success('登录成功'); navigate('/dashboard'); }
    catch (err: any) { message.error(err.response?.data?.detail || '登录失败'); }
    finally { setLoading(false); }
  };

  const onRegister = async (values: { name: string; email: string; password: string; position: string; department?: string }) => {
    setLoading(true);
    try { await register(values.name, values.email, values.password, 'member', values.department, values.position); message.success('注册成功'); navigate('/dashboard'); }
    catch (err: any) { message.error(err.response?.data?.detail || '注册失败'); }
    finally { setLoading(false); }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'center', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
      <Card style={{ width: 420, borderRadius: 12, boxShadow: '0 8px 24px rgba(0,0,0,0.15)' }}>
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <h1 style={{ fontSize: 28, fontWeight: 'bold', color: '#333', margin: 0 }}>项目管理系统</h1>
          <p style={{ color: '#999', marginTop: 8 }}>工时·周报·排期·统计分析</p>
        </div>
        <Tabs centered items={[
          {
            key: 'login', label: '登录', children: (
              <Form onFinish={onLogin} size="large">
                <Form.Item name="email" rules={[{ required: true, message: '请输入邮箱' }, { type: 'email', message: '请输入有效邮箱' }]}>
                  <Input prefix={<MailOutlined />} placeholder="邮箱" />
                </Form.Item>
                <Form.Item name="password" rules={[{ required: true, message: '请输入密码' }]}>
                  <Input.Password prefix={<LockOutlined />} placeholder="密码" />
                </Form.Item>
                <Form.Item><Button type="primary" htmlType="submit" loading={loading} block>登录</Button></Form.Item>
              </Form>
            ),
          },
          {
            key: 'register', label: '注册', children: (
              <Form onFinish={onRegister} size="large">
                <Form.Item name="name" rules={[{ required: true, message: '请输入姓名' }]}>
                  <Input prefix={<UserOutlined />} placeholder="姓名" />
                </Form.Item>
                <Form.Item name="email" rules={[{ required: true, message: '请输入邮箱' }, { type: 'email', message: '请输入有效邮箱' }]}>
                  <Input prefix={<MailOutlined />} placeholder="邮箱" />
                </Form.Item>
                <Form.Item name="password" rules={[{ required: true, message: '请输入密码' }, { min: 6, message: '密码至少6位' }]}>
                  <Input.Password prefix={<LockOutlined />} placeholder="密码" />
                </Form.Item>
                <Form.Item name="position" rules={[{ required: true, message: '请选择岗位' }]}>
                  <Select placeholder="选择岗位" options={positionOptions} />
                </Form.Item>
                <Form.Item name="department"><Input placeholder="部门（选填）" /></Form.Item>
                <Form.Item><Button type="primary" htmlType="submit" loading={loading} block>注册</Button></Form.Item>
              </Form>
            ),
          },
        ]} />
      </Card>
    </div>
  );
};

export default LoginPage;
