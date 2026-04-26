from enum import Enum


class ItemStatus(str, Enum):
    """Unified status enum for all work item types (story, task, bug)."""
    CREATED = "created"
    UNDER_REVIEW = "under_review"
    NEEDS_CLARIFICATION = "needs_clarification"
    APPROVED = "approved"
    READY_FOR_EXECUTION = "ready_for_execution"
    DEV_CLAIMED = "dev_claimed"
    IN_PROGRESS = "in_progress"
    DEV_DONE = "dev_done"
    READY_FOR_QA = "ready_for_qa"
    QA_CLAIMED = "qa_claimed"
    UNDER_TESTING = "under_testing"
    TEST_PASSED = "test_passed"
    TEST_FAILED = "test_failed"
    COMPLETED = "completed"
    CLOSED = "closed"
    REOPENED = "reopened"


# Aliases for backwards-compat imports during migration
StoryStatus = ItemStatus
BugStatus = ItemStatus
TaskStatus = ItemStatus


class Priority(str, Enum):
    CRITICAL = "critical"
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"


class Criticality(str, Enum):
    CRITICAL = "critical"
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"


class Severity(str, Enum):
    CRITICAL = "critical"
    MAJOR = "major"
    MINOR = "minor"
    TRIVIAL = "trivial"


class WorkItemType(str, Enum):
    EPIC = "epic"
    STORY = "story"
    TASK = "task"
    SUBTASK = "subtask"
    BUG = "bug"


class RoleName(str, Enum):
    ADMIN = "admin"
    PO = "po"
    REVIEWER = "reviewer"
    DEVELOPER = "developer"
    QA = "qa"
    VIEWER = "viewer"
    CLAUDE_AGENT = "claude_agent"


class AuthorType(str, Enum):
    HUMAN = "human"
    CLAUDE_AGENT = "claude_agent"
    SYSTEM = "system"
