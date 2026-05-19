from sqlalchemy import Column, String, Integer, Float, DateTime, Boolean, Text, ForeignKey
from sqlalchemy.orm import relationship
from datetime import datetime
from ..database import Base
import enum


class UserRole(str, enum.Enum):
    member = "member"
    leader = "leader"
    manager = "manager"
    admin = "admin"


class UserPosition(str, enum.Enum):
    product = "product"
    design = "design"
    frontend = "frontend"
    backend = "backend"
    test = "test"


class TaskType(str, enum.Enum):
    product = "product"
    personal = "personal"
    other = "other"


class TaskStatus(str, enum.Enum):
    todo = "todo"
    in_progress = "in_progress"
    done = "done"
    delayed = "delayed"


class TaskPriority(str, enum.Enum):
    low = "low"
    medium = "medium"
    high = "high"
    urgent = "urgent"


class ProjectStatus(str, enum.Enum):
    active = "active"
    archived = "archived"
    completed = "completed"


class ReportStatus(str, enum.Enum):
    draft = "draft"
    submitted = "submitted"


class User(Base):
    __tablename__ = "users"

    user_id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    name = Column(String(100), nullable=False)
    email = Column(String(200), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    role = Column(String(20), default=UserRole.member)
    position = Column(String(20), default=UserPosition.frontend)
    department = Column(String(100))
    status = Column(String(20), default="active")
    avatar = Column(String(500), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    tasks = relationship("Task", back_populates="assignee", foreign_keys="Task.assignee_id")
    work_logs = relationship("WorkLog", back_populates="user")
    weekly_reports = relationship("WeeklyReport", back_populates="user")
    notifications = relationship("Notification", back_populates="user")


class Project(Base):
    __tablename__ = "projects"

    project_id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    name = Column(String(200), nullable=False)
    description = Column(Text, nullable=True)
    start_date = Column(DateTime, nullable=True)
    end_date = Column(DateTime, nullable=True)
    status = Column(String(20), default=ProjectStatus.active)
    type = Column(String(20), default=TaskType.product)
    created_by = Column(Integer, ForeignKey("users.user_id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    tasks = relationship("Task", back_populates="project")
    creator = relationship("User", foreign_keys=[created_by])


class Task(Base):
    __tablename__ = "tasks"

    task_id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    project_id = Column(Integer, ForeignKey("projects.project_id"), nullable=True)
    name = Column(String(300), nullable=False)
    description = Column(Text, nullable=True)
    assignee_id = Column(Integer, ForeignKey("users.user_id"), nullable=True)
    status = Column(String(20), default=TaskStatus.todo)
    type = Column(String(20), default=TaskType.product)
    priority = Column(String(20), default=TaskPriority.medium)
    start_date = Column(DateTime, nullable=True)
    end_date = Column(DateTime, nullable=True)
    tags = Column(String(500), nullable=True)
    estimated_hours = Column(Float, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    project = relationship("Project", back_populates="tasks")
    assignee = relationship("User", back_populates="tasks", foreign_keys=[assignee_id])
    work_logs = relationship("WorkLog", back_populates="task")


class WorkLog(Base):
    __tablename__ = "worklogs"

    log_id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.user_id"), nullable=False)
    task_id = Column(Integer, ForeignKey("tasks.task_id"), nullable=False)
    date = Column(DateTime, nullable=False)
    hours = Column(Float, nullable=False)
    description = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User", back_populates="work_logs")
    task = relationship("Task", back_populates="work_logs")


class WeeklyReport(Base):
    __tablename__ = "weeklyreports"

    report_id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.user_id"), nullable=False)
    week_start = Column(DateTime, nullable=False)
    week_end = Column(DateTime, nullable=False)
    content = Column(Text, nullable=True)
    summary = Column(Text, nullable=True)
    plan_next_week = Column(Text, nullable=True)
    status = Column(String(20), default=ReportStatus.draft)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="weekly_reports")


class Statistic(Base):
    __tablename__ = "statistics"

    stat_id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    entity_id = Column(Integer, nullable=False)
    entity_type = Column(String(20), nullable=False)
    period = Column(String(20), nullable=False)
    period_start = Column(DateTime, nullable=True)
    period_end = Column(DateTime, nullable=True)
    metric = Column(String(100), nullable=False)
    value = Column(Float, default=0)
    task_type = Column(String(20), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class Notification(Base):
    __tablename__ = "notifications"

    notification_id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.user_id"), nullable=False)
    title = Column(String(300), nullable=False)
    content = Column(Text, nullable=True)
    type = Column(String(50), default="system")
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="notifications")
