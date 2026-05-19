# **项目管理软件技术开发方案**

---

## **一、总体架构**

### **1. 系统层次结构**

```text
+-------------------------------------------------------------+
|                         用户层                              |
|  浏览器/Web APP (React + TypeScript + Ant Design)          |
+-------------------------------------------------------------+
|                         前端层                              |
|  页面组件、表单、图表、甘特图排期、三级联动导航、动态周报        |
+-------------------------------------------------------------+
|                         后端服务层                           |
|  FastAPI：项目管理、任务管理、工时管理、周报、统计分析、甘特图  |
|  权限控制（RBAC + 岗位细分）、通知                            |
+-------------------------------------------------------------+
|                         数据层                               |
|  SQLite/PostgreSQL：Users、Projects、Tasks、WorkLogs、       |
|  WeeklyReports、Statistics                                  |
+-------------------------------------------------------------+
|                         第三方集成                            |
|  邮件、企业微信/钉钉通知、报表导出                            |
+-------------------------------------------------------------+
```

---

## **二、技术选型**

| 层级   | 技术方案                              | 说明                           |
| ---- | --------------------------------- | ---------------------------- |
| 前端   | React + TypeScript + Ant Design   | 页面组件、数据绑定、响应式布局              |
| 后端   | Python FastAPI + SQLAlchemy       | RESTful API，业务逻辑处理          |
| 数据库  | SQLite（开发）/ PostgreSQL（生产）      | 结构化数据，支持事务和复杂查询              |
| 可视化  | ECharts + 自定义甘特图组件               | 甘特图、折线图、柱状图、饼图、KPI雷达图        |
| 消息通知 | 站内信                               | 提醒工时录入、周报提交、任务变更             |
| 认证   | JWT + bcrypt                      | Token认证，角色+岗位权限控制            |

---

## **三、数据库设计**

### **1. 表结构设计**

| 表名            | 关键字段                                                                                             | 描述             |
| ------------- | ------------------------------------------------------------------------------------------------ | -------------- |
| Users         | user_id, name, email, hashed_password, role, **position**, department, status                    | 用户信息（含岗位细分）    |
| Projects      | project_id, name, description, start_date, end_date, status, type, created_by                    | 项目信息           |
| Tasks         | task_id, project_id, name, assignee_id, status, type, priority, start_date, end_date, tags, estimated_hours | 任务信息           |
| WorkLogs      | log_id, user_id, task_id, date, hours, description                                               | 工时记录（直接修改，无版本） |
| WeeklyReports | report_id, user_id, week_start, week_end, content, summary, plan_next_week, status, updated_at   | 周报             |
| Statistics    | stat_id, entity_id, entity_type, period, metric, value, task_type                                | 汇总数据表          |
| Notifications | notification_id, user_id, title, content, type, is_read                                          | 通知             |

### **2. 设计要点**

* **岗位细分**：`Users.position` 字段区分产品/设计/前端/后端/测试，`Users.role` 控制权限级别。
* **工时简化**：移除 `version`、`previous_log_id`、`approved` 字段，修改工时直接更新原记录。
* **周报简化**：移除 `ReportChangeLogs` 表，周报无需审核，提交即生效。
* **跨周工时**：通过 `WorkLogs.date` 自动分配到对应 `WeeklyReports`。
* **自定义日期区间**：周报生成支持自定义起止日期。

### **3. 字段详细设计**

#### Users 表

| 字段             | 类型         | 说明                                    |
| -------------- | ---------- | ------------------------------------- |
| user_id        | INTEGER PK | 自增主键                                  |
| name           | VARCHAR    | 姓名                                    |
| email          | VARCHAR    | 邮箱（唯一）                                |
| hashed_password | VARCHAR    | 加密密码                                  |
| role           | VARCHAR    | 角色：member / leader / manager / admin  |
| position       | VARCHAR    | 岗位：product / design / frontend / backend / test |
| department     | VARCHAR    | 部门                                    |
| status         | VARCHAR    | 状态：active / inactive                  |

#### WorkLogs 表（简化后）

| 字段          | 类型         | 说明       |
| ----------- | ---------- | -------- |
| log_id      | INTEGER PK | 自增主键     |
| user_id     | INTEGER FK | 关联用户     |
| task_id     | INTEGER FK | 关联任务     |
| date        | DATETIME   | 工时日期     |
| hours       | FLOAT      | 工时数      |
| description | TEXT       | 说明       |
| created_at  | DATETIME   | 创建时间     |
| updated_at  | DATETIME   | 更新时间     |

---

## **四、接口设计（REST API）**

### **1. 用户管理**

* `POST /api/auth/register` - 注册用户（含岗位）
* `POST /api/auth/login` - 登录
* `GET /api/auth/me` - 获取当前用户
* `GET /api/users` - 查询用户列表（可按岗位筛选）
* `PUT /api/users/{id}` - 更新用户信息

### **2. 项目与任务管理**

* `POST /api/projects` - 创建项目
* `GET /api/projects` - 查询项目列表
* `GET /api/projects/{id}` - 查询项目详情（含任务列表）
* `GET /api/projects/{id}/tasks` - 查询项目下的任务列表
* `POST /api/tasks` - 创建任务
* `PUT /api/tasks/{id}` - 更新任务
* `GET /api/tasks/{id}` - 查询任务详情（含工时列表）
* `GET /api/tasks/{id}/worklogs` - 查询任务的工时列表

### **3. 工时管理**

* `POST /api/worklogs` - 新增工时
* `PUT /api/worklogs/{id}` - 修改工时（直接更新原记录）
* `GET /api/worklogs` - 查询工时列表
* `DELETE /api/worklogs/{id}` - 删除工时

### **4. 周报管理**

* `GET /api/weeklyreports` - 查询周报列表（管理员可查看所有）
* `GET /api/weeklyreports/{id}` - 查询周报详情
* `POST /api/weeklyreports/generate` - 生成周报（支持自定义日期区间）
* `PUT /api/weeklyreports/{id}` - 编辑周报
* `POST /api/weeklyreports/{id}/submit` - 提交周报（无需审核）

### **5. 甘特图数据**

* `GET /api/gantt/by-member` - 按人员维度获取甘特图数据
* `GET /api/gantt/by-project` - 按项目维度获取甘特图数据

### **6. 统计分析**

* `GET /api/statistics/overview` - 总览数据
* `GET /api/statistics` - 多维度统计查询
* `GET /api/statistics/hours-trend` - 工时趋势
* `GET /api/statistics/task-type-distribution` - 任务类型分布

### **7. 通知管理**

* `GET /api/notifications` - 查询通知
* `PUT /api/notifications/{id}/read` - 标记已读
* `GET /api/notifications/unread-count` - 未读数

---

## **五、工时-周报同步机制**

1. **工时录入/修改**

   * 新增/修改工时 → `WorkLogs` 直接更新
   * 无版本管理，无审核流程

2. **周报自动同步**

   * 根据 `WorkLogs.date` 动态生成对应周报条目
   * 若跨周，自动分配到对应周报
   * 同步更新 `WeeklyReports.content`

3. **自定义日期区间**

   * 生成周报时可指定 `week_start` 和 `week_end`
   * 系统根据日期区间汇总工时

---

## **六、甘特图数据结构**

### 按人员维度

```json
{
  "members": [
    {
      "user_id": 1,
      "name": "张三",
      "position": "frontend",
      "tasks": [
        {
          "task_id": 10,
          "name": "用户管理页面",
          "project_name": "项目A",
          "start_date": "2026-05-10",
          "end_date": "2026-05-20",
          "status": "in_progress",
          "progress": 60
        }
      ]
    }
  ]
}
```

### 按项目维度

```json
{
  "projects": [
    {
      "project_id": 1,
      "name": "项目A",
      "tasks": [
        {
          "task_id": 10,
          "name": "用户管理页面",
          "assignee_name": "张三",
          "assignee_position": "frontend",
          "start_date": "2026-05-10",
          "end_date": "2026-05-20",
          "status": "in_progress",
          "progress": 60
        }
      ]
    }
  ]
}
```

---

## **七、权限与安全策略**

1. **权限控制**

   * RBAC：`role` 字段控制权限级别（member/leader/manager/admin）
   * `position` 字段标识岗位（product/design/frontend/backend/test）
   * 权限可精细到任务、工时、周报和统计模块

2. **数据安全**

   * 数据库加密敏感字段
   * HTTPS 接口传输
   * JWT Token 认证

3. **操作审计**

   * 工时修改 → 记录更新时间
   * 周报提交 → 状态变更记录

---

## **八、部署与运维**

1. **部署方案**

   * Docker 容器化
   * SQLite 开发环境 / PostgreSQL 生产环境

2. **运维策略**

   * 日志收集与监控
   * 自动备份数据库
   * 系统升级滚动发布

---

## **九、可扩展性**

1. **移动端和多平台支持**

   * React Native 或小程序

2. **KPI和预测分析**

   * 支持自定义指标和趋势预测

3. **跨项目依赖和关键路径分析**

   * 对任务间依赖关系建模，计算关键路径

4. **多租户支持**

   * 支持不同部门或子公司使用同一系统

---

## **十、总结**

* 角色细分为产品/设计/前端/后端/测试岗位，满足产研团队精细化管理需求。
* 工时和周报流程简化，无需审核，提高使用效率。
* 项目→任务→工时三级联动，操作路径清晰。
* 人力排期甘特图直观展示人员工作安排。
* 自定义日期区间生成周报，灵活适配不同周期需求。
* 系统架构灵活，可扩展、可维护。
