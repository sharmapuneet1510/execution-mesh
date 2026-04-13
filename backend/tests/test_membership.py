# backend/tests/test_membership.py
import pytest
import uuid
from unittest.mock import MagicMock, patch


def _make_user(role_name="developer"):
    u = MagicMock()
    u.id = uuid.uuid4()
    u.role = MagicMock()
    u.role.name = role_name
    return u


def test_admin_gets_all_project_ids():
    from app.projects.membership import get_accessible_project_ids

    db = MagicMock()
    user = _make_user("admin")

    pid1, pid2 = uuid.uuid4(), uuid.uuid4()

    row1 = MagicMock(); row1.id = pid1
    row2 = MagicMock(); row2.id = pid2
    db.query.return_value.all.return_value = [row1, row2]

    result = get_accessible_project_ids(db, user)
    assert pid1 in result
    assert pid2 in result


def test_member_gets_own_project_ids():
    from app.projects.membership import get_accessible_project_ids, ProjectMember

    db = MagicMock()
    user = _make_user("developer")

    pid = uuid.uuid4()
    row = MagicMock(); row.project_id = pid
    db.query.return_value.filter.return_value.all.return_value = [row]

    result = get_accessible_project_ids(db, user)
    assert pid in result


def test_non_member_gets_empty_set():
    from app.projects.membership import get_accessible_project_ids

    db = MagicMock()
    user = _make_user("developer")
    db.query.return_value.filter.return_value.all.return_value = []

    result = get_accessible_project_ids(db, user)
    assert result == set()


def test_user_with_no_role_gets_empty_set():
    from app.projects.membership import get_accessible_project_ids

    db = MagicMock()
    user = MagicMock()
    user.role = None
    db.query.return_value.filter.return_value.all.return_value = []

    result = get_accessible_project_ids(db, user)
    assert result == set()
