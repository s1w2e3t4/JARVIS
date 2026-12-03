"""Account-specific permission preferences. Missing preferences deny access."""
import json
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field

from backend.accounts import database, get_session_user, require_account_header

Permission = Literal[
    "read_files", "modify_files", "access_notes", "long_term_memory",
    "desktop_automation", "terminal_access", "microphone", "daily_planning",
]
Policy = Literal["allow", "ask", "deny"]
PERMISSION_KEYS = (
    "read_files", "modify_files", "access_notes", "long_term_memory",
    "desktop_automation", "terminal_access", "microphone", "daily_planning",
)

router = APIRouter(
    prefix="/api/account/permissions",
    dependencies=[Depends(require_account_header)],
)


class PermissionPreferences(BaseModel):
    # An omitted key means that no permission has been granted.
    policies: dict[Permission, Policy] = Field(...)


def ensure_permission_table(connection):
    connection.execute("""
        CREATE TABLE IF NOT EXISTS permission_preferences (
            user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
            policies_json TEXT NOT NULL
        )
    """)


def require_user(request, connection):
    user = get_session_user(request, connection)
    if user is None:
        raise HTTPException(401, "Please sign in first.")
    return user


def read_preferences(connection, user_id):
    ensure_permission_table(connection)
    row = connection.execute(
        "SELECT policies_json FROM permission_preferences WHERE user_id = ?",
        (user_id,),
    ).fetchone()
    saved = json.loads(row[0]) if row else {}
    return {
        "configured": row is not None,
        "policies": {key: saved.get(key) for key in PERMISSION_KEYS},
    }


def require_allowed(connection, user_id, permission: Permission):
    """Call immediately before a future privileged operation.

    No action approval workflow exists yet, so 'ask' cannot authorize actions.
    This helper does not replace folder scope or operation safety checks.
    """
    if permission not in PERMISSION_KEYS:
        raise HTTPException(403, "Unknown permission.")
    policy = read_preferences(connection, user_id)["policies"][permission]
    if policy == "allow":
        return
    if policy == "ask":
        raise HTTPException(403, "Action requires approval. Approval workflow is not available yet.")
    raise HTTPException(403, "Permission not granted.")


@router.get("")
def get_preferences(request: Request, response: Response, connection=Depends(database)):
    user = require_user(request, connection)
    response.headers["Cache-Control"] = "no-store"
    return read_preferences(connection, user[0])


@router.post("")
def save_preferences(payload: PermissionPreferences, request: Request,
                     response: Response, connection=Depends(database)):
    user = require_user(request, connection)
    ensure_permission_table(connection)
    connection.execute("""
        INSERT INTO permission_preferences (user_id, policies_json)
        VALUES (?, ?)
        ON CONFLICT(user_id) DO UPDATE SET policies_json = excluded.policies_json
    """, (user[0], json.dumps(payload.policies)))
    connection.commit()
    response.headers["Cache-Control"] = "no-store"
    return read_preferences(connection, user[0])
