"""
Unified item status machine for stories, tasks, and bugs.
All item types share the same 16-state workflow.
"""
from fastapi import HTTPException, status
from app.core.enums import ItemStatus

ITEM_TRANSITIONS: dict[ItemStatus, list[ItemStatus]] = {
    ItemStatus.CREATED: [
        ItemStatus.UNDER_REVIEW,
        ItemStatus.CLOSED,
    ],
    ItemStatus.UNDER_REVIEW: [
        ItemStatus.APPROVED,
        ItemStatus.NEEDS_CLARIFICATION,
        ItemStatus.CLOSED,
    ],
    ItemStatus.NEEDS_CLARIFICATION: [
        ItemStatus.UNDER_REVIEW,
        ItemStatus.CREATED,
    ],
    ItemStatus.APPROVED: [
        ItemStatus.READY_FOR_EXECUTION,
        ItemStatus.NEEDS_CLARIFICATION,
    ],
    ItemStatus.READY_FOR_EXECUTION: [
        ItemStatus.DEV_CLAIMED,
        ItemStatus.APPROVED,
    ],
    ItemStatus.DEV_CLAIMED: [
        ItemStatus.IN_PROGRESS,
        ItemStatus.READY_FOR_EXECUTION,   # released by agent
    ],
    ItemStatus.IN_PROGRESS: [
        ItemStatus.DEV_DONE,
        ItemStatus.DEV_CLAIMED,           # blocked → back to claimed
    ],
    ItemStatus.DEV_DONE: [
        ItemStatus.READY_FOR_QA,
        ItemStatus.IN_PROGRESS,           # needs more work
    ],
    ItemStatus.READY_FOR_QA: [
        ItemStatus.QA_CLAIMED,
        ItemStatus.IN_PROGRESS,           # send back to dev
    ],
    ItemStatus.QA_CLAIMED: [
        ItemStatus.UNDER_TESTING,
        ItemStatus.READY_FOR_QA,          # released by QA agent
    ],
    ItemStatus.UNDER_TESTING: [
        ItemStatus.TEST_PASSED,
        ItemStatus.TEST_FAILED,
    ],
    ItemStatus.TEST_PASSED: [
        ItemStatus.COMPLETED,
    ],
    ItemStatus.TEST_FAILED: [
        ItemStatus.REOPENED,
        ItemStatus.IN_PROGRESS,           # fast-track back to dev
    ],
    ItemStatus.COMPLETED: [
        ItemStatus.CLOSED,
        ItemStatus.REOPENED,
    ],
    ItemStatus.CLOSED: [
        ItemStatus.REOPENED,
    ],
    ItemStatus.REOPENED: [
        ItemStatus.READY_FOR_EXECUTION,
        ItemStatus.IN_PROGRESS,
    ],
}

# Which statuses a dev-role agent can claim from
DEV_CLAIM_FROM = {ItemStatus.READY_FOR_EXECUTION}
# Which statuses a QA-role agent can claim from
QA_CLAIM_FROM = {ItemStatus.READY_FOR_QA}


def assert_item_transition(from_status: str, to_status: str, item_type: str = "item"):
    """Raise HTTP 422 if the transition is not allowed."""
    try:
        from_enum = ItemStatus(from_status)
        to_enum = ItemStatus(to_status)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        )
    allowed = ITEM_TRANSITIONS.get(from_enum, [])
    if to_enum not in allowed:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=(
                f"Cannot transition {item_type} from '{from_status}' to '{to_status}'. "
                f"Allowed: {[s.value for s in allowed]}"
            ),
        )


def resolve_claim_status(current_status: str, role: str | None) -> ItemStatus:
    """
    Given the item's current status and optional agent role,
    return the target claimed status (dev_claimed or qa_claimed).
    Raises HTTP 422 on role/status mismatch.
    """
    try:
        cur = ItemStatus(current_status)
    except ValueError:
        raise HTTPException(status_code=422, detail=f"Unknown status: {current_status}")

    if role == "dev":
        if cur not in DEV_CLAIM_FROM:
            raise HTTPException(
                status_code=422,
                detail=f"Dev role can only claim items in 'ready_for_execution'. Item is '{current_status}'.",
            )
        return ItemStatus.DEV_CLAIMED

    if role == "qa":
        if cur not in QA_CLAIM_FROM:
            raise HTTPException(
                status_code=422,
                detail=f"QA role can only claim items in 'ready_for_qa'. Item is '{current_status}'.",
            )
        return ItemStatus.QA_CLAIMED

    # role=None: auto-detect
    if cur in DEV_CLAIM_FROM:
        return ItemStatus.DEV_CLAIMED
    if cur in QA_CLAIM_FROM:
        return ItemStatus.QA_CLAIMED

    raise HTTPException(
        status_code=422,
        detail=f"Item must be in 'ready_for_execution' or 'ready_for_qa' to be claimed. Current: '{current_status}'.",
    )
