# backend/tests/test_agent_status.py
import pytest
from datetime import datetime, timezone, timedelta
from unittest.mock import MagicMock
import uuid


def _make_user(user_id=None, full_name="Agent One", email="agent@test.com"):
    u = MagicMock()
    u.id = user_id or uuid.uuid4()
    u.full_name = full_name
    u.email = email
    return u


def _make_claim(work_item_id=None, work_item_type="story", claimed_at=None):
    c = MagicMock()
    c.work_item_id = work_item_id or uuid.uuid4()
    c.work_item_type = work_item_type
    c.claimed_at = claimed_at or datetime.now(timezone.utc)
    c.last_heartbeat_at = datetime.now(timezone.utc) - timedelta(seconds=30)
    return c


def test_compute_status_active():
    from app.agent.service import compute_agent_status
    last = datetime.now(timezone.utc) - timedelta(seconds=30)
    assert compute_agent_status(last) == "active"


def test_compute_status_idle():
    from app.agent.service import compute_agent_status
    last = datetime.now(timezone.utc) - timedelta(minutes=5)
    assert compute_agent_status(last) == "idle"


def test_compute_status_offline_long():
    from app.agent.service import compute_agent_status
    last = datetime.now(timezone.utc) - timedelta(minutes=15)
    assert compute_agent_status(last) == "offline"


def test_compute_status_offline_none():
    from app.agent.service import compute_agent_status
    assert compute_agent_status(None) == "offline"
