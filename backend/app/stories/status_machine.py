from app.core.item_status_machine import assert_item_transition, ITEM_TRANSITIONS, ItemStatus

# Keep old name so existing callers don't break
STORY_TRANSITIONS = ITEM_TRANSITIONS


def assert_story_transition(from_status, to_status):
    assert_item_transition(
        str(from_status.value if hasattr(from_status, "value") else from_status),
        str(to_status.value if hasattr(to_status, "value") else to_status),
        "story",
    )
