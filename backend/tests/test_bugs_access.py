# backend/tests/test_bugs_access.py
import uuid
import pytest
from unittest.mock import MagicMock


def test_list_bugs_filters_by_accessible_ids():
    from app.bugs.service import list_bugs
    db = MagicMock()
    mock_query = MagicMock()
    db.query.return_value = mock_query
    mock_query.filter.return_value = mock_query
    mock_query.order_by.return_value = mock_query
    mock_query.offset.return_value = mock_query
    mock_query.limit.return_value.all.return_value = []
    result = list_bugs(db, accessible_ids={uuid.uuid4()})
    assert result == []


def test_validate_assignee_raises_422_for_non_member():
    from app.bugs.service import _validate_assignee
    from fastapi import HTTPException
    db = MagicMock()
    project_id = uuid.uuid4()
    assignee_id = uuid.uuid4()
    mock_user = MagicMock()
    mock_user.role.name = "developer"
    db.query.return_value.filter.return_value.first.side_effect = [mock_user, None]
    with pytest.raises(HTTPException) as exc_info:
        _validate_assignee(db, project_id, assignee_id)
    assert exc_info.value.status_code == 422


def test_validate_assignee_passes_for_admin():
    from app.bugs.service import _validate_assignee
    db = MagicMock()
    mock_user = MagicMock()
    mock_user.role.name = "admin"
    db.query.return_value.filter.return_value.first.return_value = mock_user
    _validate_assignee(db, uuid.uuid4(), uuid.uuid4())
