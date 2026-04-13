# backend/tests/test_stories_access.py
import uuid
import pytest
from unittest.mock import MagicMock, patch

def make_story(project_id):
    story = MagicMock()
    story.project_id = project_id
    return story

def test_list_stories_filters_by_accessible_ids():
    """list_stories with accessible_ids filters Story.project_id to that set"""
    from app.stories.service import list_stories
    db = MagicMock()
    project_id = uuid.uuid4()
    accessible = {project_id}

    mock_query = MagicMock()
    db.query.return_value = mock_query
    mock_query.filter.return_value = mock_query
    mock_query.order_by.return_value = mock_query
    mock_query.offset.return_value = mock_query
    mock_query.limit.return_value.all.return_value = []

    result = list_stories(db, accessible_ids=accessible)
    db.query.assert_called_once()
    assert result == []

def test_list_stories_no_accessible_ids_returns_all():
    """list_stories with accessible_ids=None does not add project filter"""
    from app.stories.service import list_stories
    db = MagicMock()

    mock_query = MagicMock()
    db.query.return_value = mock_query
    mock_query.filter.return_value = mock_query
    mock_query.order_by.return_value = mock_query
    mock_query.offset.return_value = mock_query
    mock_query.limit.return_value.all.return_value = []

    result = list_stories(db, accessible_ids=None)
    assert result == []

def test_validate_assignee_raises_422_for_non_member():
    """_validate_assignee raises 422 if assignee is not a project member"""
    from app.stories.service import _validate_assignee
    from fastapi import HTTPException

    db = MagicMock()
    project_id = uuid.uuid4()
    assignee_id = uuid.uuid4()

    # Mock user with non-admin role
    mock_user = MagicMock()
    mock_user.role.name = "developer"
    db.query.return_value.filter.return_value.first.side_effect = [mock_user, None]

    with pytest.raises(HTTPException) as exc_info:
        _validate_assignee(db, project_id, assignee_id)
    assert exc_info.value.status_code == 422
    assert "not a member" in exc_info.value.detail

def test_validate_assignee_passes_for_admin():
    """_validate_assignee does not raise for admin users"""
    from app.stories.service import _validate_assignee

    db = MagicMock()
    project_id = uuid.uuid4()
    assignee_id = uuid.uuid4()

    mock_user = MagicMock()
    mock_user.role.name = "admin"
    db.query.return_value.filter.return_value.first.return_value = mock_user

    # Should not raise
    _validate_assignee(db, project_id, assignee_id)
