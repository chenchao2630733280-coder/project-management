from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional
from ..database import get_db
from ..models import Notification, User
from ..schemas import NotificationCreate, NotificationResponse
from ..auth import get_current_user, require_role

router = APIRouter(prefix="/notifications", tags=["通知管理"])


@router.post("", response_model=NotificationResponse)
def create_notification(data: NotificationCreate, db: Session = Depends(get_db), current_user: User = Depends(require_role("admin", "leader"))):
    notification = Notification(
        user_id=data.user_id,
        title=data.title,
        content=data.content,
        type=data.type,
    )
    db.add(notification)
    db.commit()
    db.refresh(notification)
    return notification


@router.get("")
def list_notifications(
    is_read: Optional[bool] = None,
    type: Optional[str] = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Notification).filter(Notification.user_id == current_user.user_id)
    if is_read is not None:
        query = query.filter(Notification.is_read == is_read)
    if type:
        query = query.filter(Notification.type == type)
    total = query.count()
    notifications = query.order_by(Notification.created_at.desc()).offset(skip).limit(limit).all()
    return {"items": notifications, "total": total}


@router.put("/{notification_id}/read", response_model=NotificationResponse)
def mark_as_read(notification_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    notification = db.query(Notification).filter(Notification.notification_id == notification_id).first()
    if not notification:
        raise HTTPException(status_code=404, detail="通知不存在")
    if notification.user_id != current_user.user_id:
        raise HTTPException(status_code=403, detail="权限不足")
    notification.is_read = True
    db.commit()
    db.refresh(notification)
    return notification


@router.put("/read-all")
def mark_all_as_read(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    db.query(Notification).filter(
        Notification.user_id == current_user.user_id,
        Notification.is_read == False,
    ).update({"is_read": True})
    db.commit()
    return {"message": "所有通知已标记为已读"}


@router.get("/unread-count")
def get_unread_count(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    count = db.query(Notification).filter(
        Notification.user_id == current_user.user_id,
        Notification.is_read == False,
    ).count()
    return {"unread_count": count}
