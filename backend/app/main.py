from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .database import engine, Base
from .models import User, Project, Task, WorkLog, WeeklyReport, Statistic, Notification
from .routers import (
    auth_router, users_router, projects_router, tasks_router,
    worklogs_router, weeklyreports_router, statistics_router,
    notifications_router, gantt_router
)

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="项目管理软件 API",
    description="项目管理、工时管理、周报管理、统计分析、甘特图排期系统",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router, prefix="/api")
app.include_router(users_router, prefix="/api")
app.include_router(projects_router, prefix="/api")
app.include_router(tasks_router, prefix="/api")
app.include_router(worklogs_router, prefix="/api")
app.include_router(weeklyreports_router, prefix="/api")
app.include_router(statistics_router, prefix="/api")
app.include_router(notifications_router, prefix="/api")
app.include_router(gantt_router, prefix="/api")


@app.get("/")
def root():
    return {"message": "项目管理软件 API 正在运行", "version": "2.0.0"}


@app.get("/api/health")
def health_check():
    return {"status": "healthy"}
