"""unified item status workflow

Revision ID: 0007
Revises: 0006
Create Date: 2026-04-16

Migrates all story/task/bug status values to the new unified 16-state ItemStatus enum.

Old → New mapping:
  draft, new, uploaded, planning       → created
  triaged                               → under_review
  in_review, fixed                      → dev_done
  in_qa, blocked                        → under_testing
  done, test_passed                     → completed
  rejected, deferred, cancelled         → closed
  (approved, ready_for_execution,
   in_progress, reopened unchanged)
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0007"
down_revision: Union[str, None] = "0006"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

# Mapping: old value → new value  (only rows that need to change)
STORY_MAP = {
    "draft":      "created",
    "uploaded":   "created",
    "in_review":  "dev_done",
    "done":       "completed",
    "cancelled":  "closed",
}

BUG_MAP = {
    "new":        "created",
    "triaged":    "under_review",
    "fixed":      "dev_done",
    "in_qa":      "under_testing",
    "done":       "completed",
    "rejected":   "closed",
    "deferred":   "closed",
}

TASK_MAP = {
    "planning":   "created",
    "in_review":  "dev_done",
    "blocked":    "in_progress",
    "done":       "completed",
    "cancelled":  "closed",
}


def _migrate_table(conn, table: str, mapping: dict):
    for old, new in mapping.items():
        conn.execute(
            sa.text(f"UPDATE {table} SET status = :new WHERE status = :old"),
            {"old": old, "new": new},
        )


def upgrade() -> None:
    conn = op.get_bind()
    _migrate_table(conn, "stories", STORY_MAP)
    _migrate_table(conn, "bugs",    BUG_MAP)
    _migrate_table(conn, "tasks",   TASK_MAP)


def downgrade() -> None:
    # Reverse only the unambiguous mappings (many-to-one cannot be reversed perfectly)
    conn = op.get_bind()
    reverse_story = {v: k for k, v in STORY_MAP.items() if list(STORY_MAP.values()).count(v) == 1}
    reverse_bug   = {v: k for k, v in BUG_MAP.items()   if list(BUG_MAP.values()).count(v) == 1}
    reverse_task  = {v: k for k, v in TASK_MAP.items()  if list(TASK_MAP.values()).count(v) == 1}
    _migrate_table(conn, "stories", reverse_story)
    _migrate_table(conn, "bugs",    reverse_bug)
    _migrate_table(conn, "tasks",   reverse_task)
