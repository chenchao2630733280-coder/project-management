from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime
from enum import Enum


class UserRoleEnum(str, Enum):
    member = "member"
    leader = "leader"
    manager = "manager"
    admin = "admin"


class UserPositionEnum(str, Enum):
    product = "product"
    design = "design"
    frontend = "frontend"
    backend = "backend"
    test = "test"


class TaskTypeEnum(str, Enum):
    product = "product"
    personal = "personal"
    other = "other"


class TaskStatusEnum(str, Enum):
    todo = "todo"
    in_progress = "in_progress"
    done = "done"
    delayed = "delayed"


class TaskPriorityEnum(str, Enum):
    low = "low"
    medium = "medium"
    high = "high"
    urgent = "urgent"


class ProjectStatusEnum(str, Enum):
    active = "active"
    archived = "archived"
    completed = "completed"


class ReportStatusEnum(str, Enum):
    draft = "draft"
    submitted = "submitted"


class LoginRequest(BaseModel):
    email: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: "UserResponse"


class UserCreate(BaseModel):
    name: str
    email: str
    password: str
    role: UserRoleEnum = UserRoleEnum.member
    position: UserPositionEnum = UserPositionEnum.frontend
    department: Optional[str] = None


class UserUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    role: Optional[UserRoleEnum] = None
    position: Optional[UserPositionEnum] = None
    department: Optional[str] = None
    status: Optional[str] = None
    password: Optional[str] = None


class UserResponse(BaseModel):
    user_id: int
    name: str
    email: str
    role: str
    position: str
    department: Optional[str] = None
    status: str
    avatar: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class ProjectCreate(BaseModel):
    name: str
    description: Optional[str] = None
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None
    status: ProjectStatusEnum = ProjectStatusEnum.active
    type: TaskTypeEnum = TaskTypeEnum.product


class ProjectUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None
    status: Optional[ProjectStatusEnum] = None
    type: Optional[TaskTypeEnum] = None


class ProjectResponse(BaseModel):
    project_id: int
    name: str
    description: Optional[str] = None
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None
    status: str
    type: str
    created_by: Optional[int] = None
    created_at: datetime
    task_count: Optional[int] = 0

    class Config:
        from_attributes = True


class TaskCreate(BaseModel):
    project_id: Optional[int] = None
    name: str
    description: Optional[str] = None
    assignee_id: Optional[int] = None
    status: TaskStatusEnum = TaskStatusEnum.todo
    type: TaskTypeEnum = TaskTypeEnum.product
    priority: TaskPriorityEnum = TaskPriorityEnum.medium
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None
    tags: Optional[str] = None
    estimated_hours: Optional[float] = 0


class TaskUpdate(BaseModel):
    project_id: Optional[int] = None
    name: Optional[str] = None
    description: Optional[str] = None
    assignee_id: Optional[int] = None
    status: Optional[TaskStatusEnum] = None
    type: Optional[TaskTypeEnum] = None
    priority: Optional[TaskPriorityEnum] = None
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None
    tags: Optional[str] = None
    estimated_hours: Optional[float] = None


class TaskResponse(BaseModel):
    task_id: int
    project_id: Optional[int] = None
    name: str
    description: Optional[str] = None
    assignee_id: Optional[int] = None
    assignee_name: Optional[str] = None
    assignee_position: Optional[str] = None
    project_name: Optional[str] = None
    status: str
    type: str
    priority: str
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None
    tags: Optional[str] = None
    estimated_hours: Optional[float] = 0
    logged_hours: Optional[float] = 0
    created_at: datetime

    class Config:
        from_attributes = True


class WorkLogCreate(BaseModel):
    task_id: int
    date: datetime
    hours: float = Field(gt=0, le=24)
    description: Optional[str] = None


class WorkLogUpdate(BaseModel):
    date: Optional[datetime] = None
    hours: Optional[float] = Field(default=None, gt=0, le=24)
    description: Optional[str] = None


class WorkLogResponse(BaseModel):
    log_id: int
    user_id: int
    user_name: Optional[str] = None
    task_id: int
    task_name: Optional[str] = None
    date: datetime
    hours: float
    description: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class WeeklyReportResponse(BaseModel):
    report_id: int
    user_id: int
    user_name: Optional[str] = None
    week_start: datetime
    week_end: datetime
    content: Optional[str] = None
    summary: Optional[str] = None
    plan_next_week: Optional[str] = None
    status: str
    work_logs: Optional[List[WorkLogResponse]] = None
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class WeeklyReportUpdate(BaseModel):
    summary: Optional[str] = None
    plan_next_week: Optional[str] = None


class WeeklyReportGenerate(BaseModel):
    week_start: Optional[datetime] = None
    week_end: Optional[datetime] = None
    user_id: Optional[int] = None


class StatisticQuery(BaseModel):
    dimension: str = "user"
    period: str = "week"
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None
    entity_id: Optional[int] = None
    task_type: Optional[str] = None


class StatisticResponse(BaseModel):
    stat_id: Optional[int] = None
    entity_id: int
    entity_name: Optional[str] = None
    entity_type: str
    period: str
    period_start: Optional[datetime] = None
    period_end: Optional[datetime] = None
    metric: str
    value: float
    task_type: Optional[str] = None


class NotificationCreate(BaseModel):
    user_id: int
    title: str
    content: Optional[str] = None
    type: str = "system"


class NotificationResponse(BaseModel):
    notification_id: int
    user_id: int
    title: str
    content: Optional[str] = None
    type: str
    is_read: bool
    created_at: datetime

    class Config:
        from_attributes = True


class GanttTaskItem(BaseModel):
    task_id: int
    name: str
    project_name: Optional[str] = None
    assignee_name: Optional[str] = None
    assignee_position: Optional[str] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    status: str
    progress: float = 0


class GanttMemberItem(BaseModel):
    user_id: int
    name: str
    position: str
    tasks: List[GanttTaskItem] = []


class GanttProjectItem(BaseModel):
    project_id: int
    name: str
    tasks: List[GanttTaskItem] = []


class PaginatedResponse(BaseModel):
    items: list
    total: int


TokenResponse.model_rebuild()
