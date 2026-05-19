from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_
from typing import Optional
from datetime import datetime
from ..database import get_db
from ..models import WorkLog, Task, User
from ..schemas import WorkLogCreate, WorkLogUpdate, WorkLogResponse
from ..auth import get_current_user

router = APIRouter(prefix="/worklogs", tags=["工时管理"])


def _log_to_response(log: WorkLog) -> WorkLogResponse:
    resp = WorkLogResponse.model_validate(log)
    if log.user:
        resp.user_name = log.user.name
    if log.task:
        resp.task_name = log.task.name
    return resp


@router.post("", response_model=WorkLogResponse)
def create_worklog(data: WorkLogCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    task = db.query(Task).filter(Task.task_id == data.task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="任务不存在")
    log = WorkLog(
        user_id=current_user.user_id,
        task_id=data.task_id,
        date=data.date,
        hours=data.hours,
        description=data.description,
    )
    db.add(log)
    db.commit()
    db.refresh(log)
    return _log_to_response(log)


@router.put("/{log_id}", response_model=WorkLogResponse)
def update_worklog(log_id: int, data: WorkLogUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    log = db.query(WorkLog).filter(WorkLog.log_id == log_id).first()
    if not log:
        raise HTTPException(status_code=404, detail="工时记录不存在")
    if log.user_id != current_user.user_id and current_user.role not in ("admin", "leader"):
        raise HTTPException(status_code=403, detail="权限不足")
    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(log, key, value)
    db.commit()
    db.refresh(log)
    return _log_to_response(log)


@router.get("")
def list_worklogs(
    user_id: Optional[int] = None,
    task_id: Optional[int] = None,
    project_id: Optional[int] = None,
    week_start: Optional[datetime] = None,
    week_end: Optional[datetime] = None,
    keyword: Optional[str] = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(WorkLog)
    if user_id:
        query = query.filter(WorkLog.user_id == user_id)
    if task_id:
        query = query.filter(WorkLog.task_id == task_id)
    if week_start:
        query = query.filter(WorkLog.date >= week_start)
    if week_end:
        query = query.filter(WorkLog.date <= week_end)
    if project_id:
        query = query.join(Task, WorkLog.task_id == Task.task_id).filter(Task.project_id == project_id)
    if keyword:
        kw = f"%{keyword}%"
        query = query.join(Task, WorkLog.task_id == Task.task_id, isouter=True).join(User, WorkLog.user_id == User.user_id, isouter=True)
        query = query.filter(
            or_(
                Task.name.ilike(kw),
                WorkLog.description.ilike(kw),
                User.name.ilike(kw),
            )
        )
    total = query.count()
    logs = query.order_by(WorkLog.date.desc()).offset(skip).limit(limit).all()
    return {"items": [_log_to_response(l) for l in logs], "total": total}


@router.get("/{log_id}", response_model=WorkLogResponse)
def get_worklog(log_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    log = db.query(WorkLog).filter(WorkLog.log_id == log_id).first()
    if not log:
        raise HTTPException(status_code=404, detail="工时记录不存在")
    return _log_to_response(log)


@router.delete("/{log_id}")
def delete_worklog(log_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    log = db.query(WorkLog).filter(WorkLog.log_id == log_id).first()
    if not log:
        raise HTTPException(status_code=404, detail="工时记录不存在")
    if log.user_id != current_user.user_id and current_user.role not in ("admin", "leader"):
        raise HTTPException(status_code=403, detail="权限不足")
    db.delete(log)
    db.commit()
    return {"message": "工时记录已删除"}
