from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional
from datetime import datetime, timedelta
import json
from ..database import get_db
from ..models import WeeklyReport, WorkLog, User
from ..schemas import (
    WeeklyReportResponse, WeeklyReportUpdate, WorkLogResponse,
    WeeklyReportGenerate
)
from ..auth import get_current_user

router = APIRouter(prefix="/weeklyreports", tags=["周报管理"])


def _generate_report_content(user_id: int, week_start: datetime, week_end: datetime, db: Session) -> str:
    logs = db.query(WorkLog).filter(
        WorkLog.user_id == user_id,
        WorkLog.date >= week_start,
        WorkLog.date <= week_end,
    ).all()
    content_items = []
    for log in logs:
        task_name = log.task.name if log.task else "未知任务"
        content_items.append({
            "task_name": task_name,
            "date": log.date.strftime("%Y-%m-%d"),
            "hours": log.hours,
            "description": log.description or "",
        })
    return json.dumps(content_items, ensure_ascii=False)


def _report_to_response(report: WeeklyReport, db: Session) -> WeeklyReportResponse:
    resp = WeeklyReportResponse.model_validate(report)
    if report.user:
        resp.user_name = report.user.name
    week_start = report.week_start
    week_end = report.week_end
    logs = db.query(WorkLog).filter(
        WorkLog.user_id == report.user_id,
        WorkLog.date >= week_start,
        WorkLog.date <= week_end,
    ).all()
    resp.work_logs = []
    for log in logs:
        log_resp = WorkLogResponse.model_validate(log)
        if log.user:
            log_resp.user_name = log.user.name
        if log.task:
            log_resp.task_name = log.task.name
        resp.work_logs.append(log_resp)
    return resp


@router.get("")
def list_weeklyreports(
    user_id: Optional[int] = None,
    week_start: Optional[datetime] = None,
    week_end: Optional[datetime] = None,
    status: Optional[str] = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(WeeklyReport)
    if user_id:
        query = query.filter(WeeklyReport.user_id == user_id)
    if week_start:
        query = query.filter(WeeklyReport.week_start >= week_start)
    if week_end:
        query = query.filter(WeeklyReport.week_end <= week_end)
    if status:
        query = query.filter(WeeklyReport.status == status)
    if current_user.role == "member":
        query = query.filter(WeeklyReport.user_id == current_user.user_id)
    total = query.count()
    reports = query.order_by(WeeklyReport.week_start.desc()).offset(skip).limit(limit).all()
    return {"items": [_report_to_response(r, db) for r in reports], "total": total}


@router.get("/{report_id}", response_model=WeeklyReportResponse)
def get_weeklyreport(report_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    report = db.query(WeeklyReport).filter(WeeklyReport.report_id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="周报不存在")
    if current_user.role == "member" and report.user_id != current_user.user_id:
        raise HTTPException(status_code=403, detail="权限不足")
    return _report_to_response(report, db)


@router.put("/{report_id}", response_model=WeeklyReportResponse)
def update_weeklyreport(report_id: int, data: WeeklyReportUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    report = db.query(WeeklyReport).filter(WeeklyReport.report_id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="周报不存在")
    if report.user_id != current_user.user_id and current_user.role not in ("admin", "leader"):
        raise HTTPException(status_code=403, detail="权限不足")
    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(report, key, value)
    report.content = _generate_report_content(report.user_id, report.week_start, report.week_end, db)
    db.commit()
    db.refresh(report)
    return _report_to_response(report, db)


@router.post("/{report_id}/submit", response_model=WeeklyReportResponse)
def submit_weeklyreport(report_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    report = db.query(WeeklyReport).filter(WeeklyReport.report_id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="周报不存在")
    if report.user_id != current_user.user_id:
        raise HTTPException(status_code=403, detail="只能提交自己的周报")
    report.content = _generate_report_content(report.user_id, report.week_start, report.week_end, db)
    report.status = "submitted"
    db.commit()
    db.refresh(report)
    return _report_to_response(report, db)


@router.post("/generate", response_model=WeeklyReportResponse)
def generate_weeklyreport(
    data: WeeklyReportGenerate = WeeklyReportGenerate(),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    target_user_id = data.user_id or current_user.user_id
    if data.week_start and data.week_end:
        week_start = data.week_start.replace(hour=0, minute=0, second=0, microsecond=0)
        week_end = data.week_end.replace(hour=23, minute=59, second=59, microsecond=0)
    else:
        today = datetime.utcnow()
        week_start = today - timedelta(days=today.weekday())
        week_start = week_start.replace(hour=0, minute=0, second=0, microsecond=0)
        week_end = week_start + timedelta(days=6, hours=23, minutes=59, seconds=59)

    report = db.query(WeeklyReport).filter(
        WeeklyReport.user_id == target_user_id,
        WeeklyReport.week_start == week_start,
    ).first()

    if not report:
        report = WeeklyReport(
            user_id=target_user_id,
            week_start=week_start,
            week_end=week_end,
            status="draft",
        )
        db.add(report)
        db.flush()

    report.content = _generate_report_content(target_user_id, week_start, week_end, db)
    db.commit()
    db.refresh(report)
    return _report_to_response(report, db)
