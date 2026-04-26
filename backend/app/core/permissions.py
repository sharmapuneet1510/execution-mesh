from app.core.enums import RoleName

ROLE_HIERARCHY = {
    RoleName.ADMIN: 100,
    RoleName.PO: 80,
    RoleName.REVIEWER: 60,
    RoleName.DEVELOPER: 50,
    RoleName.QA: 50,
    RoleName.CLAUDE_AGENT: 50,
    RoleName.VIEWER: 10,
}

WRITE_ROLES = [
    RoleName.ADMIN.value,
    RoleName.PO.value,
    RoleName.REVIEWER.value,
    RoleName.DEVELOPER.value,
    RoleName.QA.value,
    RoleName.CLAUDE_AGENT.value,
]

ADMIN_ROLES = [RoleName.ADMIN.value]

PO_AND_ABOVE = [RoleName.ADMIN.value, RoleName.PO.value]

REVIEWER_AND_ABOVE = [RoleName.ADMIN.value, RoleName.PO.value, RoleName.REVIEWER.value]

AGENT_ROLES = [RoleName.CLAUDE_AGENT.value, RoleName.ADMIN.value]
