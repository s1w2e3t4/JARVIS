"""Explicit local-only creation/append of text files in a dedicated workspace."""
import hashlib
import os
import re
import secrets
import stat
import threading
import time
from pathlib import Path
from fastapi import HTTPException
from backend.accounts import cookie_name
from backend.folder_access import owner_only, available_roots, validate_root, saved_paths
from backend.permissions import read_preferences

TTL = 60
MAX_SIZE = 128 * 1024
_lock = threading.Lock()
_pending = {}


def parse_write(message):
    # Voice-friendly typed-file commands: the explicit type determines extension.
    spoken = re.fullmatch(
        r'(?:please\s+)?(create|append\s+to)\s+(?:(?:a|the)\s+)?'
        r'(text|markdown)\s+file\s+(?:named|called|name)\s*,?\s+(.+?)\s+'
        r'(?:containing|with\s+(?:the\s+)?(?:text|sentence|content))'
        r'(?:\s*[:,]\s*|\s+)(.+)', message, re.I | re.S)
    if spoken:
        operation, kind, stem, body = spoken.groups()
        stem = stem.strip()
        if len(stem) >= 2 and stem[0] == stem[-1] and stem[0] in ('"', "'"):
            stem = stem[1:-1]
        if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9 _-]{0,79}', stem):
            raise HTTPException(400, 'Say a simple filename without an extension or path, for example: Create a text file named sample containing Hello.')
        extension = '.txt' if kind.lower() == 'text' else '.md'
        # Reuse the original validation of reserved names, content and length.
        # Only this local parser input changes; the approval still binds the original message.
        message = f'{operation} file {stem}{extension} with text {body}'
    elif re.match(r'^(?:please\s+)?(?:create|append\s+to)\s+(?:(?:a|the)\s+)?(?:text|markdown)\s+file\b', message, re.I):
        raise HTTPException(400, 'Say: Create a text file named sample containing Hello, or Append to the text file named sample with the sentence Hello.')
    # Explicit generic create: a missing extension means a text file.
    # Never guess the extension of an existing file for append.
    generic = re.fullmatch(
        r'(?:please\s+)?create\s+(?:a\s+)?file\s+(?:(?:named|called|name)\s*,?\s+)?'
        r'(.+?)\s+(?:containing|with\s+(?:the\s+)?(?:text|sentence|content))'
        r'(?:\s*[:,]\s*|\s+)(.+)', message, re.I | re.S)
    if generic:
        name, body = generic.groups()
        name = name.strip()
        if len(name) >= 2 and name[0] == name[-1] and name[0] in ('"', "'"):
            name = name[1:-1]
        name = re.sub(r'\s+dot\s+(txt|md)$', r'.\1', name, flags=re.I)
        if re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9 _-]{0,79}', name):
            name += '.txt'
        message = f'create file {name} with text {body}'
    # Recognize explicit creation/append requests, not general writing requests.
    prefix = r'^(?:please\s+)?'
    explicit = re.match(prefix + r'(?:create\s+(?:a\s+)?file|append\s+to\s+(?:the\s+)?file)\b', message, re.I)
    match = re.fullmatch(
        prefix + r'(create|append\s+to)\s+(?:(?:a\s+|the\s+)?file\s+(?:(?:named|called)\s+)?)?'
        r'(.+?)\s+with\s+(?:the\s+)?(?:text|sentence|content)(?:\s*:\s*|\s+)(.+)',
        message, re.I | re.S)
    if not match:
        if explicit:
            raise HTTPException(400, 'Specify a filename and text, for example: Create a file named notes.txt with the sentence Hello.')
        return None
    action, name, content = match.groups()
    name = name.strip()
    if len(name) >= 2 and name[0] == name[-1] and name[0] in ('"', "'"):
        name = name[1:-1]
    # Only normalize spoken punctuation within the filename, never the content.
    name = re.sub(r'\s+dot\s+(txt|md)\s*$', r'.\1', name, flags=re.I)
    if not explicit and '.' not in name:
        return None
    if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9 _-]{0,79}\.(?:txt|md)', name, re.I):
        raise HTTPException(400, 'Use a simple filename ending in .txt or .md. If you said .t or .text, please repeat the filename ending in dot txt.')
    if re.fullmatch(r'(?:CON|PRN|AUX|NUL|COM[0-9]|LPT[0-9])', name.split('.')[0].rstrip(), re.I) or re.search(r'password|credential|secret|token|private[_ -]?key|api[_ -]?key', name, re.I):
        raise HTTPException(400, 'That filename is not supported.')
    if not content.strip() or len(content) > 1800 or '\x00' in content:
        raise HTTPException(400, 'Provide between 1 and 1800 characters of plain text.')
    return ('create' if action.lower() == 'create' else 'append', name, content)


def _context(request, connection, user):
    owner_only(request, user)
    token = request.cookies.get(cookie_name)
    if not token:
        raise HTTPException(401, 'Please sign in again.')
    policy = read_preferences(connection, user[0])['policies']['modify_files']
    if policy not in {'ask', 'allow'}:
        raise HTTPException(403, 'Modify files permission is not granted.')
    workspace = validate_root(Path.home() / 'Documents' / 'JARVIS_Workspace')
    roots, _ = available_roots(connection, user[0])
    if not any(workspace.is_relative_to(root) for root in roots):
        raise HTTPException(403, 'Authorize Documents or JARVIS_Workspace in Files & notes first.')
    paths, _ = saved_paths(connection, user[0])
    return (user[0], hashlib.sha256(token.encode()).hexdigest(), policy, tuple(paths), str(workspace))


def _signature(info):
    return (info.st_dev, info.st_ino, info.st_size, info.st_mtime_ns, info.st_ctime_ns)


def _regular(info):
    return stat.S_ISREG(info.st_mode) and info.st_nlink == 1 and not (getattr(info, 'st_file_attributes', 0) & 0x400)


def _snapshot(path, action):
    try:
        info = path.lstat()
    except FileNotFoundError:
        if action == 'create':
            return None
        raise HTTPException(404, 'File not found in the write workspace.') from None
    except OSError:
        raise HTTPException(400, 'Cannot inspect this file.') from None
    if action == 'create':
        raise HTTPException(409, 'That file already exists. Creation never overwrites files.')
    if not _regular(info) or info.st_size > MAX_SIZE:
        raise HTTPException(403, 'Only ordinary text files up to 128 KiB can be edited.')
    return _signature(info)


def _execute(path, action, content, signature, recheck):
    # Revalidate the path and permission immediately before opening the file.
    recheck()
    if _snapshot(path, action) != signature:
        raise HTTPException(409, 'File changed since approval. Submit the command again.')
    data = (content + '\n').encode('utf-8')
    fd = None
    try:
        flags = os.O_WRONLY | getattr(os, 'O_BINARY', 0) | getattr(os, 'O_NOFOLLOW', 0)
        if action == 'create':
            fd = os.open(path, flags | os.O_CREAT | os.O_EXCL, 0o600)
        else:
            data = b'\n' + data
            fd = os.open(path, flags | os.O_APPEND)
            info = os.fstat(fd)
            if not _regular(info) or _signature(info) != signature or _snapshot(path, action) != signature:
                raise HTTPException(409, 'File changed since approval. Nothing appended.')
            if info.st_size + len(data) > MAX_SIZE:
                raise HTTPException(400, 'The resulting file would exceed 128 KiB.')
        # A single bounded write; never truncate or replace an existing file.
        written = os.write(fd, data)
        if written != len(data):
            raise HTTPException(500, 'A partial write occurred. Inspect the workspace file before retrying.')
        os.fsync(fd)
    except FileExistsError:
        raise HTTPException(409, 'That file already exists. Nothing overwritten.') from None
    except OSError:
        raise HTTPException(500, 'File operation could not be completed. Inspect the workspace before retrying.') from None
    finally:
        if fd is not None:
            os.close(fd)
    return f'{"Created" if action == "create" else "Appended text to"} {path.name} at {path}.'


def handle_write(message, request, connection, user, identifier=None, decision=None):
    operation = parse_write(message)
    if operation is None:
        return None
    action, name, content = operation
    context = _context(request, connection, user)
    path = Path(context[4]) / name
    with _lock:
        now = time.monotonic()
        for key, entry in list(_pending.items()):
            if entry[0] <= now:
                del _pending[key]
        if identifier is None and decision is None:
            signature = _snapshot(path, action)
            for key, entry in list(_pending.items()):
                if entry[1][:2] == context[:2]:
                    del _pending[key]
            if len(_pending) >= 128:
                raise HTTPException(429, 'Too many pending approvals.')
            identifier = secrets.token_urlsafe(32)
            _pending[identifier] = (now + TTL, context, message, signature)
            return {'approval': {'id': identifier, 'command': message, 'expires_in': TTL,
                                 'kind': 'write', 'action': action, 'target': str(path), 'content': content}}
        if not identifier or decision not in {'allow', 'deny'}:
            raise HTTPException(400, 'Invalid approval request.')
        entry = _pending.get(identifier)
        if not entry or entry[1] != context or entry[2] != message:
            raise HTTPException(403, 'Approval expired or does not match this operation, session or folder selection.')
        del _pending[identifier]
        if decision == 'deny':
            return {'local_file': True, 'approval_denied': True, 'reply': 'File modification denied. Nothing was written.'}
        def recheck():
            if _context(request, connection, user) != context:
                raise HTTPException(403, 'Permission or folder access changed. Request approval again.')
        return {'local_file': True, 'workspace_write': True, 'reply': _execute(path, action, content, entry[3], recheck)}
