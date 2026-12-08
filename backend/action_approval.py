"""Short-lived, session-bound, single-use grants for local read commands."""
import hashlib
import secrets
import threading
import time
from fastapi import HTTPException
from backend.accounts import cookie_name
from backend.folder_access import owner_only, saved_paths, available_roots
from backend.permissions import read_preferences

TTL = 60
_lock = threading.Lock()
_pending = {}


def _context(request, connection, user):
    owner_only(request, user)
    token = request.cookies.get(cookie_name)
    if not token:
        raise HTTPException(401, "Please sign in again.")
    policy = read_preferences(connection, user[0])["policies"]["read_files"]
    if policy != "ask":
        raise HTTPException(403, "Approval policy changed. Submit your command again.")
    paths, _ = saved_paths(connection, user[0])
    return (user[0], hashlib.sha256(token.encode()).hexdigest(), tuple(paths))


def issue(request, connection, user, message):
    context = _context(request, connection, user)
    roots, _ = available_roots(connection, user[0])
    if not roots:
        raise HTTPException(403, "No available authorized folders. Check Files & notes.")
    now = time.monotonic()
    with _lock:
        for key, entry in list(_pending.items()):
            if entry[0] <= now or entry[1][:2] == context[:2]:
                del _pending[key]
        if len(_pending) >= 128:
            raise HTTPException(429, "Too many pending approvals. Try again shortly.")
        identifier = secrets.token_urlsafe(32)
        _pending[identifier] = (now + TTL, context, message)
    return {"id": identifier, "command": message, "expires_in": TTL}


def resolve(request, connection, user, message, identifier, decision):
    context = _context(request, connection, user)
    with _lock:
        entry = _pending.get(identifier)
        if not entry or entry[0] <= time.monotonic() or entry[1] != context or entry[2] != message:
            raise HTTPException(403, "Approval expired or does not match this session, command or folder selection.")
        del _pending[identifier]
    return context[2] if decision == "allow" else None


def check_grant(request, connection, user, approved_paths):
    if _context(request, connection, user)[2] != approved_paths:
        raise HTTPException(403, "Folder access changed. Request approval again.")
