"""Local owner-only, persistent read-folder allowlist. Not a remote file service."""
import json
import os
import stat
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field
from backend.accounts import database, get_session_user, require_account_header

router = APIRouter(prefix='/api/account/folders', dependencies=[Depends(require_account_header)])
MAX_ROOTS = 8
BLOCKED = {'appdata', 'application data', 'local settings', 'cookies', 'recent', 'nethood', 'printhood', 'sendto', 'start menu', 'templates', 'programdata', 'windows', 'system32', 'node_modules', 'venv', 'env', 'jarvisenv', '__pycache__', 'site-packages', 'credentials', 'secrets', 'passwords', 'private keys', 'backend/data'}


def owner_only(request, user):
    owner = os.environ.get('JARVIS_LOCAL_FILE_OWNER', '').strip().casefold()
    if not owner or not user or str(user[1]).casefold() != owner or not request.client or request.client.host not in {'127.0.0.1', '::1'}:
        raise HTTPException(403, 'Local folder management is not enabled for this account.')


def blocked_name(name):
    return name.startswith('.') or name.casefold() in BLOCKED


def ordinary_directory(path):
    try:
        info = path.lstat()
        return stat.S_ISDIR(info.st_mode) and not (getattr(info, 'st_file_attributes', 0) & 0x400)
    except (OSError, ValueError):
        return False


def validate_root(value):
    try:
        raw = str(value).strip()
        if not raw or '\x00' in raw or raw.startswith(('\\\\', '//')):
            raise ValueError()
        path = Path(raw).expanduser()
        home = Path.home().resolve(strict=True)
        if not path.is_absolute() or '..' in path.parts or any(':' in part for part in path.parts[1:]):
            raise ValueError()
        # Only subfolders of this OS user's home, not the profile/drive itself.
        if not path.is_relative_to(home) or path == home:
            raise ValueError()
        for segment in path.relative_to(home).parts:
            if blocked_name(segment) or segment.endswith((' ', '.')):
                raise ValueError()
        # Reject directory links/junctions at every level, including the home.
        for parent in (path, *path.parents):
            if not ordinary_directory(parent):
                raise ValueError()
        if path.resolve(strict=True) != path:
            raise ValueError()
        return path
    except (OSError, ValueError, RuntimeError):
        raise HTTPException(400, 'Choose an existing ordinary folder inside your user profile, not a drive, profile root, hidden/system folder or linked directory.') from None


def _ensure(connection):
    connection.execute('CREATE TABLE IF NOT EXISTS folder_access (user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, paths_json TEXT NOT NULL)')


def saved_paths(connection, user_id):
    _ensure(connection)
    row = connection.execute('SELECT paths_json FROM folder_access WHERE user_id = ?', (user_id,)).fetchone()
    if row is not None:
        return json.loads(row[0]), True
    legacy = os.environ.get('JARVIS_LOCAL_FILE_ROOT', '').strip()
    return ([legacy] if legacy else []), False


def available_roots(connection, user_id):
    paths, _ = saved_paths(connection, user_id)
    roots = []
    unavailable = False
    for raw in paths:
        try:
            roots.append(validate_root(raw))
        except HTTPException:
            unavailable = True
    return roots, unavailable


def settings(connection, user_id):
    paths, saved = saved_paths(connection, user_id)
    items = []
    for raw in paths:
        try:
            root = validate_root(raw)
            items.append({'path': str(root), 'label': root.name, 'available': True})
        except HTTPException:
            items.append({'path': raw, 'label': Path(raw).name, 'available': False})
    presets = []
    for name in ('Documents', 'Downloads', 'Desktop', 'Pictures', 'Videos'):
        try:
            path = validate_root(Path.home() / name)
            presets.append({'label': name, 'path': str(path)})
        except HTTPException:
            pass
    return {'folders': items, 'presets': presets, 'saved': saved, 'max_folders': MAX_ROOTS}


class FolderPreferences(BaseModel):
    paths: list[str] = Field(..., max_length=MAX_ROOTS)


def save_paths(connection, user_id, paths):
    roots = []
    for raw in paths:
        if len(raw) > 1024:
            raise HTTPException(400, 'Folder path is too long.')
        root = validate_root(raw)
        for existing in roots:
            if root.name.casefold() == existing.name.casefold():
                raise HTTPException(400, 'Choose folders with distinct names so file paths remain unambiguous.')
            if root.is_relative_to(existing) or existing.is_relative_to(root):
                raise HTTPException(400, 'Choose non-overlapping folders; subfolders are already included.')
        roots.append(root)
    connection.execute('INSERT INTO folder_access(user_id, paths_json) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET paths_json=excluded.paths_json', (user_id, json.dumps([str(root) for root in roots])))
    connection.commit()


def _user(request, connection):
    user = get_session_user(request, connection)
    if user is None:
        raise HTTPException(401, 'Please sign in first.')
    owner_only(request, user)
    return user


@router.get('')
def get_folders(request: Request, response: Response, connection=Depends(database)):
    user = _user(request, connection)
    response.headers['Cache-Control'] = 'no-store'
    return settings(connection, user[0])


@router.post('')
def set_folders(payload: FolderPreferences, request: Request, response: Response, connection=Depends(database)):
    user = _user(request, connection)
    save_paths(connection, user[0], payload.paths)
    response.headers['Cache-Control'] = 'no-store'
    return settings(connection, user[0])
