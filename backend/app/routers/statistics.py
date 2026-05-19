from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import Optional
from datetime import datetime, timedelta
from ..database import get_db
from ..models import WorkLog, Task, User, Project, Statistic
from ..schemas import StatisticQuery, StatisticResponse
from ..auth import get_current_user, require_role

router = APIRouter(prefix="/statistics", tags=["统计分析"])


@router.get("")
def get_statistics(
    dimension: str = Query("user"),
    period: str = Query("week"),
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    entity_id: Optional[int] = None,
    task_type: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not end_date:
        end_date = datetime.utcnow()
    if not start_date:
        if period == "week":
            start_date = end_date - timedelta(weeks=1)
        elif period == "month":
            start_date = end_date - timedelta(days=30)
        elif period == "year":
            start_date = end_date - timedelta(days=365)
        else:
            start_date = end_date - timedelta(weeks=1)

    results = []

    if dimension == "user":
        query = db.query(
            WorkLog.user_id,
            User.name,
            func.sum(WorkLog.hours).label("total_hours"),
            func.count(WorkLog.log_id).label("log_count"),
        ).join(User, WorkLog.user_id == User.user_id)

        if start_date:
            query = query.filter(WorkLog.date >= start_date)
        if end_date:
            query = query.filter(WorkLog.date <= end_date)
        if entity_id:
            query = query.filter(WorkLog.user_id == entity_id)

        query = query.group_by(WorkLog.user_id, User.name)
        rows = query.all()

        for row in rows:
            total_tasks = db.query(Task).filter(Task.assignee_id == row.user_id).count()
            done_tasks = db.query(Task).filter(Task.assignee_id == row.user_id, Task.status == "done").count()
            delayed_tasks = db.query(Task).filter(Task.assignee_id == row.user_id, Task.status == "delayed").count()
            results.append(StatisticResponse(
                entity_id=row.user_id, entity_name=row.name, entity_type="user",
                period=period, period_start=start_date, period_end=end_date,
                metric="total_hours", value=row.total_hours or 0, task_type=task_type,
            ))
            results.append(StatisticResponse(
                entity_id=row.user_id, entity_name=row.name, entity_type="user",
                period=period, period_start=start_date, period_end=end_date,
                metric="completed_tasks", value=done_tasks, task_type=task_type,
            ))
            results.append(StatisticResponse(
                entity_id=row.user_id, entity_name=row.name, entity_type="user",
                period=period, period_start=start_date, period_end=end_date,
                metric="task_count", value=total_tasks, task_type=task_type,
            ))
            results.append(StatisticResponse(
                entity_id=row.user_id, entity_name=row.name, entity_type="user",
                period=period, period_start=start_date, period_end=end_date,
                metric="delayed_tasks", value=delayed_tasks, task_type=task_type,
            ))

    elif dimension == "project":
        query = db.query(
            Task.project_id,
            Project.name,
            func.sum(WorkLog.hours).label("total_hours"),
        ).join(Task, WorkLog.task_id == Task.task_id).join(Project, Task.project_id == Project.project_id)

        if start_date:
            query = query.filter(WorkLog.date >= start_date)
        if end_date:
            query = query.filter(WorkLog.date <= end_date)
        if entity_id:
            query = query.filter(Task.project_id == entity_id)

        query = query.group_by(Task.project_id, Project.name)
        rows = query.all()

        for row in rows:
            total_tasks = db.query(Task).filter(Task.project_id == row.project_id).count()
            done_tasks = db.query(Task).filter(Task.project_id == row.project_id, Task.status == "done").count()
            delayed_tasks = db.query(Task).filter(Task.project_id == row.project_id, Task.status == "delayed").count()
            results.append(StatisticResponse(
                entity_id=row.project_id, entity_name=row.name, entity_type="project",
                period=period, period_start=start_date, period_end=end_date,
                metric="total_hours", value=row.total_hours or 0, task_type=task_type,
            ))
            results.append(StatisticResponse(
                entity_id=row.project_id, entity_name=row.name, entity_type="project",
                period=period, period_start=start_date, period_end=end_date,
                metric="task_count", value=total_tasks, task_type=task_type,
            ))
            results.append(StatisticResponse(
                entity_id=row.project_id, entity_name=row.name, entity_type="project",
                period=period, period_start=start_date, period_end=end_date,
                metric="completed_tasks", value=done_tasks, task_type=task_type,
            ))
            results.append(StatisticResponse(
                entity_id=row.project_id, entity_name=row.name, entity_type="project",
                period=period, period_start=start_date, period_end=end_date,
                metric="delayed_tasks", value=delayed_tasks, task_type=task_type,
            ))

    elif dimension == "team":
        query = db.query(
            User.department,
            func.sum(WorkLog.hours).label("total_hours"),
        ).join(WorkLog, User.user_id == WorkLog.user_id)

        if start_date:
            query = query.filter(WorkLog.date >= start_date)
        if end_date:
            query = query.filter(WorkLog.date <= end_date)

        query = query.group_by(User.department)
        rows = query.all()

        for row in rows:
            dept_users = db.query(User.user_id).filter(User.department == row.department).subquery()
            total_tasks = db.query(Task).filter(Task.assignee_id.in_(dept_users)).count()
            done_tasks = db.query(Task).filter(Task.assignee_id.in_(dept_users), Task.status == "done").count()
            delayed_tasks = db.query(Task).filter(Task.assignee_id.in_(dept_users), Task.status == "delayed").count()
            results.append(StatisticResponse(
                entity_id=0, entity_name=row.department or "未分配", entity_type="team",
                period=period, period_start=start_date, period_end=end_date,
                metric="total_hours", value=row.total_hours or 0, task_type=task_type,
            ))
            results.append(StatisticResponse(
                entity_id=0, entity_name=row.department or "未分配", entity_type="team",
                period=period, period_start=start_date, period_end=end_date,
                metric="task_count", value=total_tasks, task_type=task_type,
            ))
            results.append(StatisticResponse(
                entity_id=0, entity_name=row.department or "未分配", entity_type="team",
                period=period, period_start=start_date, period_end=end_date,
                metric="completed_tasks", value=done_tasks, task_type=task_type,
            ))
            results.append(StatisticResponse(
                entity_id=0, entity_name=row.department or "未分配", entity_type="team",
                period=period, period_start=start_date, period_end=end_date,
                metric="delayed_tasks", value=delayed_tasks, task_type=task_type,
            ))

    return results


@router.get("/overview")
def get_overview(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    total_users = db.query(User).filter(User.status == "active").count()
    total_projects = db.query(Project).filter(Project.status == "active").count()
    total_tasks = db.query(Task).count()
    done_tasks = db.query(Task).filter(Task.status == "done").count()
    in_progress_tasks = db.query(Task).filter(Task.status == "in_progress").count()
    delayed_tasks = db.query(Task).filter(Task.status == "delayed").count()

    today = datetime.utcnow()
    week_start = today - timedelta(days=today.weekday())
    week_end = week_start + timedelta(days=6)
    week_hours = db.query(func.sum(WorkLog.hours)).filter(
        WorkLog.date >= week_start,
        WorkLog.date <= week_end,
    ).scalar() or 0

    return {
        "total_users": total_users,
        "total_projects": total_projects,
        "total_tasks": total_tasks,
        "done_tasks": done_tasks,
        "in_progress_tasks": in_progress_tasks,
        "delayed_tasks": delayed_tasks,
        "week_hours": week_hours,
        "task_completion_rate": round(done_tasks / total_tasks * 100, 1) if total_tasks > 0 else 0,
    }


@router.get("/project-progress")
def get_project_progress(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    projects = db.query(Project).filter(Project.status == "active").all()
    result = []
    for p in projects:
        total = db.query(Task).filter(Task.project_id == p.project_id).count()
        done = db.query(Task).filter(Task.project_id == p.project_id, Task.status == "done").count()
        delayed = db.query(Task).filter(Task.project_id == p.project_id, Task.status == "delayed").count()
        result.append({
            "project_id": p.project_id,
            "name": p.name,
            "total_tasks": total,
            "done_tasks": done,
            "delayed_tasks": delayed,
            "completion_rate": round(done / total * 100, 1) if total > 0 else 0,
            "start_date": p.start_date.isoformat() if p.start_date else None,
            "end_date": p.end_date.isoformat() if p.end_date else None,
        })
    return result


@router.get("/workload-heatmap")
def get_workload_heatmap(
    days: int = Query(30, ge=7, le=90),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    end_date = datetime.utcnow()
    start_date = end_date - timedelta(days=days)

    data = db.query(
        WorkLog.user_id,
        User.name,
        func.date(WorkLog.date).label("date"),
        func.sum(WorkLog.hours).label("hours"),
    ).join(User, WorkLog.user_id == User.user_id).filter(
        WorkLog.date >= start_date,
        WorkLog.date <= end_date,
    ).group_by(WorkLog.user_id, User.name, func.date(WorkLog.date)).all()

    return [{"user_id": r.user_id, "user_name": r.name, "date": str(r.date), "hours": r.hours or 0} for r in data]


@router.get("/position-hours")
def get_position_hours(
    days: int = Query(30, ge=7, le=365),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    end_date = datetime.utcnow()
    start_date = end_date - timedelta(days=days)

    data = db.query(
        User.position,
        func.date(WorkLog.date).label("date"),
        func.sum(WorkLog.hours).label("hours"),
    ).join(User, WorkLog.user_id == User.user_id).filter(
        WorkLog.date >= start_date,
        WorkLog.date <= end_date,
    ).group_by(User.position, func.date(WorkLog.date)).all()

    return [{"position": r.position, "date": str(r.date), "hours": r.hours or 0} for r in data]


@router.get("/hours-deviation")
def get_hours_deviation(
    project_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(
        Task.task_id,
        Task.name,
        Task.estimated_hours,
        Task.project_id,
        Project.name.label("project_name"),
        func.coalesce(func.sum(WorkLog.hours), 0).label("logged_hours"),
    ).outerjoin(WorkLog, Task.task_id == WorkLog.task_id).join(Project, Task.project_id == Project.project_id, isouter=True)

    if project_id:
        query = query.filter(Task.project_id == project_id)

    query = query.group_by(Task.task_id, Task.name, Task.estimated_hours, Task.project_id, Project.name)
    rows = query.all()

    return [{
        "task_id": r.task_id,
        "task_name": r.name,
        "project_name": r.project_name,
        "estimated_hours": r.estimated_hours or 0,
        "logged_hours": r.logged_hours,
        "deviation": r.logged_hours - (r.estimated_hours or 0),
    } for r in rows]


@router.get("/project-burndown")
def get_project_burndown(
    project_id: int = Query(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.project_id == project_id).first()
    if not project:
        return []

    total_tasks = db.query(Task).filter(Task.project_id == project_id).count()
    if total_tasks == 0:
        return []

    start = project.start_date or datetime.utcnow()
    end = project.end_date or datetime.utcnow() + timedelta(days=30)
    total_days = max((end - start).days, 1)

    done_data = db.query(
        func.date(Task.updated_at).label("date"),
        func.count(Task.task_id).label("count"),
    ).filter(
        Task.project_id == project_id,
        Task.status == "done",
    ).group_by(func.date(Task.updated_at)).all()

    done_by_date = {str(r.date): r.count for r in done_data}

    result = []
    cumulative_done = 0
    for i in range(total_days + 1):
        current_date = start + timedelta(days=i)
        date_str = current_date.strftime("%Y-%m-%d")
        cumulative_done += done_by_date.get(date_str, 0)
        ideal_remaining = total_tasks * (1 - i / total_days)
        result.append({
            "date": date_str,
            "ideal_remaining": round(ideal_remaining, 1),
            "actual_remaining": total_tasks - cumulative_done,
        })
    return result


@router.get("/task-type-distribution")
def get_task_type_distribution(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    distribution = db.query(
        Task.type,
        func.count(Task.task_id).label("count"),
    ).group_by(Task.type).all()

    return [{"type": row.type, "count": row.count} for row in distribution]


@router.get("/hours-trend")
def get_hours_trend(
    days: int = Query(30, ge=7, le=365),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    end_date = datetime.utcnow()
    start_date = end_date - timedelta(days=days)

    daily_hours = db.query(
        func.date(WorkLog.date).label("date"),
        func.sum(WorkLog.hours).label("hours"),
    ).filter(
        WorkLog.date >= start_date,
        WorkLog.date <= end_date,
    ).group_by(func.date(WorkLog.date)).all()

    return [{"date": str(row.date), "hours": row.hours or 0} for row in daily_hours]
