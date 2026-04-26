import asyncio
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings

# Import all models to register them with Base before any router imports
import app.users.model  # noqa
import app.roles.model  # noqa
import app.projects.model  # noqa
import app.projects.membership  # noqa  # registers ProjectMember with Base
import app.epics.model  # noqa
import app.stories.model  # noqa
import app.tasks.model  # noqa
import app.subtasks.model  # noqa
import app.bugs.model  # noqa
import app.comments.model  # noqa
import app.activities.model  # noqa
import app.attachments.model  # noqa
import app.agent.model  # noqa
import app.worklogs.model  # noqa
import app.ai.enhancement.model  # noqa  # register AIEnhancementQueue with Base

from app.auth.router import router as auth_router
from app.users.router import router as users_router
from app.projects.router import router as projects_router
from app.epics.router import router as epics_router
from app.stories.router import router as stories_router
from app.tasks.router import router as tasks_router
from app.subtasks.router import router as subtasks_router
from app.bugs.router import router as bugs_router
from app.comments.router import router as comments_router
from app.activities.router import router as activities_router
from app.attachments.router import router as attachments_router
from app.agent.router import router as agent_router
from app.ai.router import router as ai_router
from app.dashboard.router import router as dashboard_router
from app.board.router import router as board_router
from app.worklogs.router import router as worklogs_router
from app.client.router import router as client_router
from app.ai.enhancement.router import router as enhancement_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    from app.ai.enhancement.worker import start_workers
    worker_task = asyncio.create_task(start_workers())
    yield
    worker_task.cancel()
    try:
        await worker_task
    except asyncio.CancelledError:
        pass


app = FastAPI(
    title="ExecPlane API",
    description="AI Delivery Tracker — Control plane for software delivery with Claude Code integration",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

PREFIX = "/api"

app.include_router(auth_router, prefix=f"{PREFIX}/auth", tags=["auth"])
app.include_router(users_router, prefix=f"{PREFIX}/users", tags=["users"])
app.include_router(projects_router, prefix=f"{PREFIX}/projects", tags=["projects"])
app.include_router(epics_router, prefix=f"{PREFIX}/epics", tags=["epics"])
app.include_router(stories_router, prefix=f"{PREFIX}/stories", tags=["stories"])
app.include_router(tasks_router, prefix=f"{PREFIX}/tasks", tags=["tasks"])
app.include_router(subtasks_router, prefix=f"{PREFIX}/subtasks", tags=["subtasks"])
app.include_router(bugs_router, prefix=f"{PREFIX}/bugs", tags=["bugs"])
app.include_router(comments_router, prefix=PREFIX, tags=["comments"])
app.include_router(activities_router, prefix=PREFIX, tags=["activities"])
app.include_router(attachments_router, prefix=PREFIX, tags=["attachments"])
app.include_router(agent_router, prefix=f"{PREFIX}/agent", tags=["agent"])
app.include_router(ai_router, prefix=f"{PREFIX}/ai", tags=["ai"])
app.include_router(dashboard_router, prefix=f"{PREFIX}/dashboard", tags=["dashboard"])
app.include_router(board_router, prefix=f"{PREFIX}/board", tags=["board"])
app.include_router(worklogs_router, prefix=PREFIX, tags=["worklogs"])
app.include_router(client_router, prefix=f"{PREFIX}/client", tags=["client"])
app.include_router(enhancement_router, prefix=f"{PREFIX}/ai/enhancement", tags=["enhancement"])


@app.get("/health", tags=["health"])
def health_check():
    return {"status": "ok", "service": "ExecPlane API", "version": "1.0.0"}
