from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional
from ..database import get_db
from ..models import Project, Task, User
from ..schemas import ProjectCreate, ProjectUpdate, ProjectResponse
from ..auth import get_current_user, require_role

router = APIRouter(prefix="/projects", tags=["项目管理"])


@router.post("", response_model=ProjectResponse)
def create_project(data: ProjectCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    project = Project(
        name=data.name,
        description=data.description,
        start_date=data.start_date,
        end_date=data.end_date,
        status=data.status,
        type=data.type,
        created_by=current_user.user_id,
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    project.task_count = 0
    return project


@router.get("")
def list_projects(
    status: Optional[str] = None,
    type: Optional[str] = None,
    keyword: Optional[str] = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Project)
    if status:
        query = query.filter(Project.status == status)
    if type:
        query = query.filter(Project.type == type)
    if keyword:
        kw = f"%{keyword}%"
        query = query.filter(Project.name.ilike(kw) | Project.description.ilike(kw))
    total = query.count()
    projects = query.order_by(Project.created_at.desc()).offset(skip).limit(limit).all()
    result = []
    for p in projects:
        resp = ProjectResponse.model_validate(p)
        resp.task_count = db.query(Task).filter(Task.project_id == p.project_id).count()
        result.append(resp)
    return {"items": result, "total": total}


@router.get("/{project_id}", response_model=ProjectResponse)
def get_project(project_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    project = db.query(Project).filter(Project.project_id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="项目不存在")
    resp = ProjectResponse.model_validate(project)
    resp.task_count = db.query(Task).filter(Task.project_id == project_id).count()
    return resp


@router.put("/{project_id}", response_model=ProjectResponse)
def update_project(project_id: int, data: ProjectUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    project = db.query(Project).filter(Project.project_id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="项目不存在")
    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(project, key, value)
    db.commit()
    db.refresh(project)
    resp = ProjectResponse.model_validate(project)
    resp.task_count = db.query(Task).filter(Task.project_id == project_id).count()
    return resp


@router.delete("/{project_id}")
def delete_project(project_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_role("admin", "leader"))):
    project = db.query(Project).filter(Project.project_id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="项目不存在")
    project.status = "archived"
    db.commit()
    return {"message": "项目已归档"}
