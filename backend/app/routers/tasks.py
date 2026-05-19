from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional
from ..database import get_db
from ..models import Task, Project, User, WorkLog
from ..schemas import TaskCreate, TaskUpdate, TaskResponse
from ..auth import get_current_user, require_role

router = APIRouter(prefix="/tasks", tags=["任务管理"])


def _task_to_response(task: Task, db: Session) -> TaskResponse:
    resp = TaskResponse.model_validate(task)
    if task.assignee:
        resp.assignee_name = task.assignee.name
        resp.assignee_position = task.assignee.position
    if task.project:
        resp.project_name = task.project.name
    logged = db.query(WorkLog).filter(WorkLog.task_id == task.task_id).all()
    resp.logged_hours = sum(w.hours for w in logged)
    return resp


@router.post("", response_model=TaskResponse)
def create_task(data: TaskCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if data.project_id:
        project = db.query(Project).filter(Project.project_id == data.project_id).first()
        if not project:
            raise HTTPException(status_code=404, detail="项目不存在")
    task = Task(
        project_id=data.project_id,
        name=data.name,
        description=data.description,
        assignee_id=data.assignee_id,
        status=data.status,
        type=data.type,
        priority=data.priority,
        start_date=data.start_date,
        end_date=data.end_date,
        tags=data.tags,
        estimated_hours=data.estimated_hours,
    )
    db.add(task)
    db.commit()
    db.refresh(task)
    return _task_to_response(task, db)


@router.get("")
def list_tasks(
    project_id: Optional[int] = None,
    assignee_id: Optional[int] = None,
    status: Optional[str] = None,
    type: Optional[str] = None,
    priority: Optional[str] = None,
    keyword: Optional[str] = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Task)
    if project_id:
        query = query.filter(Task.project_id == project_id)
    if assignee_id:
        query = query.filter(Task.assignee_id == assignee_id)
    if status:
        query = query.filter(Task.status == status)
    if type:
        query = query.filter(Task.type == type)
    if priority:
        query = query.filter(Task.priority == priority)
    if keyword:
        kw = f"%{keyword}%"
        query = query.filter(Task.name.ilike(kw) | Task.description.ilike(kw) | Task.tags.ilike(kw))
    total = query.count()
    tasks = query.order_by(Task.created_at.desc()).offset(skip).limit(limit).all()
    return {"items": [_task_to_response(t, db) for t in tasks], "total": total}


@router.get("/{task_id}", response_model=TaskResponse)
def get_task(task_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    task = db.query(Task).filter(Task.task_id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="任务不存在")
    return _task_to_response(task, db)


@router.get("/{task_id}/worklogs")
def get_task_worklogs(task_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    task = db.query(Task).filter(Task.task_id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="任务不存在")
    logs = db.query(WorkLog).filter(WorkLog.task_id == task_id).order_by(WorkLog.date.desc()).all()
    result = []
    for log in logs:
        item = {
            "log_id": log.log_id,
            "user_id": log.user_id,
            "user_name": log.user.name if log.user else None,
            "task_id": log.task_id,
            "task_name": log.task.name if log.task else None,
            "date": log.date.isoformat(),
            "hours": log.hours,
            "description": log.description,
            "created_at": log.created_at.isoformat(),
            "updated_at": log.updated_at.isoformat() if log.updated_at else None,
        }
        result.append(item)
    return result


@router.put("/{task_id}", response_model=TaskResponse)
def update_task(task_id: int, data: TaskUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    task = db.query(Task).filter(Task.task_id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="任务不存在")
    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(task, key, value)
    db.commit()
    db.refresh(task)
    return _task_to_response(task, db)


@router.delete("/{task_id}")
def delete_task(task_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_role("admin", "leader"))):
    task = db.query(Task).filter(Task.task_id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="任务不存在")
    db.delete(task)
    db.commit()
    return {"message": "任务已删除"}
