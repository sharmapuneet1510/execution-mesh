# backend/tests/test_agent_access.py
import uuid
import pytest
from unittest.mock import MagicMock, patch
from datetime import datetime


def test_get_next_work_item_filters_by_project():
    """get_next_work_item only returns items from the given project"""
    from app.agent.service import get_next_work_item
    db = MagicMock()
    project_id = uuid.uuid4()

    # Mock Story, Task, Bug queries to return empty
    mock_query = MagicMock()
    db.query.return_value = mock_query
    mock_query.filter.return_value = mock_query
    mock_query.all.return_value = []

    result = get_next_work_item(db, project_id)
    assert result is None


def test_get_work_item_project_id_returns_none_for_unknown_type():
    """get_work_item_project_id returns None for unrecognized work_item_type"""
    from app.agent.service import get_work_item_project_id
    db = MagicMock()
    result = get_work_item_project_id(db, uuid.uuid4(), "unknown_type")
    assert result is None


def test_get_work_item_project_id_returns_none_when_not_found():
    """get_work_item_project_id returns None if item doesn't exist"""
    from app.agent.service import get_work_item_project_id
    db = MagicMock()
    db.query.return_value.filter.return_value.first.return_value = None
    result = get_work_item_project_id(db, uuid.uuid4(), "story")
    assert result is None
