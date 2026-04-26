from pydantic import BaseModel
from typing import Dict, List, Optional, Any
from datetime import datetime
import uuid


class QualityMetrics(BaseModel):
    open_bugs: int
    critical_bugs: int
    done_stories: int
    in_progress_stories: int
    completion_rate: float


class DashboardStats(BaseModel):
    total_epics: int
    total_stories: int
    total_tasks: int
    total_bugs: int
    total_members: int
    total_agents: int
    stories_by_status: Dict[str, int]
    bugs_by_status: Dict[str, int]
    quality: QualityMetrics
    recent_activities: List[Any]
