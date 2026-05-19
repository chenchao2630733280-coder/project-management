from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from typing import Optional
from ..database import get_db
from ..models import Task, User, Project, WorkLog
from ..schemas import GanttMemberItem, GanttProjectItem, GanttTaskItem
from ..auth import get_current_user

router = APIRouter(prefix="/gantt", tags=["甘特图"])


def _calc_progress(task: Task, db: Session) -> float:
    if task.status == "done":
        return 100.0
    if task.estimated_hours and task.estimated_hours > 0:
        logged = db.query(WorkLog).filter(WorkLog.task_id == task.task_id).all()
        total = sum(w.hours for w in logged)
        return min(round(total / task.estimated_hours * 100, 1), 99.0)
    return 0.0


@router.get("/by-member", response_model=list[GanttMemberItem])
def gantt_by_member(
    position: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(User).filter(User.status == "active")
    if position:
        query = query.filter(User.position == position)
    users = query.all()

    result = []
    for u in users:
        tasks = db.query(Task).filter(Task.assignee_id == u.user_id).all()
        task_items = []
        for t in tasks:
            task_items.append(GanttTaskItem(
                task_id=t.task_id,
                name=t.name,
                project_name=t.project.name if t.project else None,
                assignee_name=u.name,
                assignee_position=u.position,
                start_date=t.start_date.strftime("%Y-%m-%d") if t.start_date else None,
                end_date=t.end_date.strftime("%Y-%m-%d") if t.end_date else None,
                status=t.status,
                progress=_calc_progress(t, db),
            ))
        result.append(GanttMemberItem(
            user_id=u.user_id,
            name=u.name,
            position=u.position,
            tasks=task_items,
        ))
    return result


@router.get("/by-project", response_model=list[GanttProjectItem])
def gantt_by_project(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    projects = db.query(Project).filter(Project.status == "active").all()

    result = []
    for p in projects:
        tasks = db.query(Task).filter(Task.project_id == p.project_id).all()
        task_items = []
        for t in tasks:
            assignee = db.query(User).filter(User.user_id == t.assignee_id).first() if t.assignee_id else None
            task_items.append(GanttTaskItem(
                task_id=t.task_id,
                name=t.name,
                project_name=p.name,
                assignee_name=assignee.name if assignee else None,
                assignee_position=assignee.position if assignee else None,
                start_date=t.start_date.strftime("%Y-%m-%d") if t.start_date else None,
                end_date=t.end_date.strftime("%Y-%m-%d") if t.end_date else None,
                status=t.status,
                progress=_calc_progress(t, db),
            ))
        result.append(GanttProjectItem(
            project_id=p.project_id,
            name=p.name,
            tasks=task_items,
        ))
    return result
