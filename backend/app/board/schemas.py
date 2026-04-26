from pydantic import BaseModel
from typing import List, Any, Optional
import uuid


class BoardColumn(BaseModel):
    id: str
    label: str
    items: List[Any]


class BoardResponse(BaseModel):
    columns: List[BoardColumn]
    total: int
