from sqlalchemy.orm import Session
from app.core.enums import ItemStatus, WorkItemType, AuthorType

BugStatus = ItemStatus
StoryStatus = ItemStatus

# States where a story should be considered "closed" and eligible for reopen
STORY_CLOSEABLE_STATES = {
    ItemStatus.COMPLETED,
    ItemStatus.TEST_PASSED,
    ItemStatus.DEV_DONE,
    ItemStatus.CLOSED,
}


def maybe_reopen_parent_story(
    db: Session,
    bug,
    actor_id,
    actor_type: AuthorType = AuthorType.SYSTEM,
):
    """
    When a bug transitions to READY_FOR_EXECUTION and is linked to a story,
    reopen the story if it's in a closed/near-closed state.
    """
    if bug.story_id is None:
        return

    from app.stories.model import Story
    from app.activities.service import log_activity

    story = db.get(Story, bug.story_id)
    if story is None:
        return

    current_story_status = StoryStatus(story.status)
    if current_story_status in STORY_CLOSEABLE_STATES:
        old_status = story.status
        story.status = StoryStatus.REOPENED.value
        db.add(story)

        # Log activity on story
        log_activity(
            db=db,
            work_item_id=story.id,
            work_item_type=WorkItemType.STORY,
            actor_id=actor_id,
            actor_type=actor_type,
            action="status_changed",
            from_value=old_status,
            to_value=StoryStatus.REOPENED.value,
            metadata={
                "triggered_by_bug_id": str(bug.id),
                "reason": "linked_bug_ready_for_execution",
            },
        )

        # Log activity on bug
        log_activity(
            db=db,
            work_item_id=bug.id,
            work_item_type=WorkItemType.BUG,
            actor_id=actor_id,
            actor_type=actor_type,
            action="triggered_story_reopen",
            from_value=None,
            to_value=str(story.id),
            metadata={
                "story_id": str(story.id),
                "story_previous_status": old_status,
            },
        )
