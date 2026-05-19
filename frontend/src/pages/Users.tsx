import React, { useEffect, useState } from 'react';
import { Table, Button, Modal, Form, Input, Select, Tag, Space, message, Popconfirm, Card } from 'antd';
import { PlusOutlined, EditOutlined, StopOutlined, SearchOutlined, ReloadOutlined } from '@ant-design/icons';
import { userApi, User, RegisterData, PaginatedResponse } from '../services/auth';
import { useAuth } from '../contexts/AuthContext';

const roleMap: Record<string, { color: string; label: string }> = {
  member: { color: 'default', label: '普通成员' },
  leader: { color: 'blue', label: '产研负责人' },
  manager: { color: 'orange', label: '管理层' },
  admin: { color: 'red', label: '系统管理员' },
};
const positionMap: Record<string, string> = { product: '产品', design: '设计', frontend: '前端', backend: '后端', test: '测试' };

const Users: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [form] = Form.useForm();
  const { user: currentUser } = useAuth();

  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [filters, setFilters] = useState<Record<string, string>>({});

  const fetchUsers = async (p = page, s = pageSize, f = filters) => {
    setLoading(true);
    const params: Record<string, string | number> = { skip: (p - 1) * s, limit: s, ...f };
    try {
      const res = await userApi.list(params);
      const data = res.data as PaginatedResponse<User>;
      setUsers(data.items);
      setTotal(data.total);
    } catch { message.error('获取用户列表失败'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchUsers(); }, []);

  const openCreate = () => { setEditing(null); form.resetFields(); setModalOpen(true); };
  const openEdit = (u: User) => {
    setEditing(u);
    form.setFieldsValue({ name: u.name, email: u.email, role: u.role, position: u.position, department: u.department, status: u.status });
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      if (editing) {
        await userApi.update(editing.user_id, values);
        message.success('更新成功');
      } else {
        const data: RegisterData = { ...values };
        await userApi.create(data);
        message.success('创建成功');
      }
      setModalOpen(false);
      fetchUsers();
    } catch {}
  };

  const handleDisable = async (id: number) => {
    try { await userApi.delete(id); message.success('已禁用'); fetchUsers(); }
    catch { message.error('操作失败'); }
  };

  const handleTableChange = (pagination: { current?: number; pageSize?: number }) => {
    const newPage = pagination.current || 1;
    const newSize = pagination.pageSize || 20;
    setPage(newPage);
    setPageSize(newSize);
    fetchUsers(newPage, newSize);
  };

  const applyFilters = (newFilters: Record<string, string>) => {
    setFilters(newFilters);
    setPage(1);
    fetchUsers(1, pageSize, newFilters);
  };

  const columns = [
    { title: '姓名', dataIndex: 'name', key: 'name' },
    { title: '邮箱', dataIndex: 'email', key: 'email' },
    { title: '角色', dataIndex: 'role', key: 'role', render: (v: string) => <Tag color={roleMap[v]?.color}>{roleMap[v]?.label || v}</Tag> },
    { title: '岗位', dataIndex: 'position', key: 'position', render: (v: string) => <Tag>{positionMap[v] || v || '-'}</Tag> },
    { title: '部门', dataIndex: 'department', key: 'department', render: (v: string | null) => v || '-' },
    { title: '状态', dataIndex: 'status', key: 'status', render: (v: string) => <Tag color={v === 'active' ? 'green' : 'red'}>{v === 'active' ? '正常' : '禁用'}</Tag> },
    {
      title: '操作', key: 'action', render: (_: unknown, record: User) => (
        <Space>
          <Button type="link" icon={<EditOutlined />} onClick={() => openEdit(record)} size="small">编辑</Button>
          {record.user_id !== currentUser?.user_id && (
            <Popconfirm title="确定禁用此用户？" onConfirm={() => handleDisable(record.user_id)}>
              <Button type="link" danger icon={<StopOutlined />} size="small">禁用</Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Card size="small" style={{ marginBottom: 16 }}>
        <Space wrap style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
          <Space wrap>
            <Input
              placeholder="搜索姓名/邮箱/部门"
              prefix={<SearchOutlined />}
              allowClear
              style={{ width: 200 }}
              value={filters.keyword}
              onChange={e => applyFilters({ ...filters, keyword: e.target.value })}
            />
            <Select placeholder="角色" allowClear style={{ width: 120 }} value={filters.role || undefined}
              onChange={v => applyFilters({ ...filters, role: v || '' })}>
              {Object.entries(roleMap).map(([k, v]) => <Select.Option key={k} value={k}>{v.label}</Select.Option>)}
            </Select>
            <Select placeholder="岗位" allowClear style={{ width: 120 }} value={filters.position || undefined}
              onChange={v => applyFilters({ ...filters, position: v || '' })}>
              {Object.entries(positionMap).map(([k, v]) => <Select.Option key={k} value={k}>{v}</Select.Option>)}
            </Select>
            <Select placeholder="状态" allowClear style={{ width: 100 }} value={filters.status || undefined}
              onChange={v => applyFilters({ ...filters, status: v || '' })}>
              <Select.Option value="active">正常</Select.Option>
              <Select.Option value="inactive">禁用</Select.Option>
            </Select>
            <Button icon={<ReloadOutlined />} onClick={() => { setFilters({}); setPage(1); fetchUsers(1, pageSize, {}); }}>重置</Button>
          </Space>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>添加用户</Button>
        </Space>
      </Card>

      <Table
        columns={columns}
        dataSource={users}
        rowKey="user_id"
        loading={loading}
        pagination={{
          current: page,
          pageSize,
          total,
          showSizeChanger: true,
          showTotal: (t) => `共 ${t} 条`,
        }}
        onChange={handleTableChange}
      />

      <Modal title={editing ? '编辑用户' : '添加用户'} open={modalOpen} onOk={handleSubmit} onCancel={() => setModalOpen(false)} width={480}>
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="姓名" rules={[{ required: true, message: '请输入姓名' }]}><Input /></Form.Item>
          <Form.Item name="email" label="邮箱" rules={[{ required: true, message: '请输入邮箱' }, { type: 'email', message: '请输入有效邮箱' }]}><Input /></Form.Item>
          {!editing && <Form.Item name="password" label="密码" rules={[{ required: true, message: '请输入密码' }, { min: 6, message: '至少6位' }]}><Input.Password /></Form.Item>}
          <Form.Item name="role" label="角色" initialValue="member">
            <Select options={Object.entries(roleMap).map(([k, v]) => ({ value: k, label: v.label }))} />
          </Form.Item>
          <Form.Item name="position" label="岗位" initialValue="frontend">
            <Select options={Object.entries(positionMap).map(([k, v]) => ({ value: k, label: v }))} />
          </Form.Item>
          <Form.Item name="department" label="部门"><Input placeholder="部门（选填）" /></Form.Item>
          {editing && <Form.Item name="status" label="状态"><Select options={[{ value: 'active', label: '正常' }, { value: 'inactive', label: '禁用' }]} /></Form.Item>}
        </Form>
      </Modal>
    </div>
  );
};

export default Users;
