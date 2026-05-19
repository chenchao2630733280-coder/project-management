from .auth import router as auth_router
from .users import router as users_router
from .projects import router as projects_router
from .tasks import router as tasks_router
from .worklogs import router as worklogs_router
from .weeklyreports import router as weeklyreports_router
from .statistics import router as statistics_router
from .notifications import router as notifications_router
from .gantt import router as gantt_router

__all__ = [
    "auth_router",
    "users_router",
    "projects_router",
    "tasks_router",
    "worklogs_router",
    "weeklyreports_router",
    "statistics_router",
    "notifications_router",
    "gantt_router",
]
