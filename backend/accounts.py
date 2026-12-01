import hashlib
import os
from pathlib import Path
import secrets
import sqlite3
import time
import unicodedata
from contextlib import closing

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, EmailStr, Field


router = APIRouter(prefix="/api/account")

passwords = PasswordHasher()
dummy_hash = passwords.hash(secrets.token_hex(32))

cookie_name = "jarvis_session"
session_lifetime = 7 * 24 * 60 * 60


# REQUEST MODELS

class Credentials(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class Registration(Credentials):
    assistant_name: str = Field(max_length=100)


class AssistantIdentity(BaseModel):
    assistant_name: str = Field(max_length=100)


# ASSISTANT NAME VALIDATION

def validate_assistant_name(value):
    name = unicodedata.normalize("NFC", value)
    name = " ".join(name.split())

    if not 2 <= len(name) <= 32:
        raise HTTPException(
            422,
            "Assistant name must contain 2 to 32 characters."
        )

    parts = name.replace(" ", "-").split("-")

    if not all(part.isalpha() for part in parts):
        raise HTTPException(
            422,
            "Use only letters, spaces and hyphens."
        )

    return name


# DATABASE

def database():
    path = Path(os.environ.get(
        "JARVIS_ACCOUNT_DB",
        Path(__file__).resolve().parent
        / "data"
        / "accounts.sqlite3"
    ))

    path.parent.mkdir(parents=True, exist_ok=True)

    with closing(sqlite3.connect(
        path,
        check_same_thread=False
    )) as connection, connection:

        connection.execute("PRAGMA foreign_keys = ON")

        connection.executescript("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                assistant_name TEXT
            );

            CREATE TABLE IF NOT EXISTS sessions (
                token_hash TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL
                    REFERENCES users(id) ON DELETE CASCADE,
                expires_at INTEGER NOT NULL
            );
        """)

        # Upgrade existing databases without deleting accounts.

        columns = {
            row[1]
            for row in connection.execute(
                "PRAGMA table_info(users)"
            ).fetchall()
        }

        if "assistant_name" not in columns:
            connection.execute("BEGIN IMMEDIATE")

            columns = {
                row[1]
                for row in connection.execute(
                    "PRAGMA table_info(users)"
                ).fetchall()
            }

            if "assistant_name" not in columns:
                connection.execute("""
                    ALTER TABLE users
                    ADD COLUMN assistant_name TEXT
                """)

            connection.commit()

        yield connection


# ACCOUNT SECURITY

def require_account_header(request: Request):
    if request.headers.get("X-Jarvis-Account") != "1":
        raise HTTPException(
            403,
            "Account request rejected."
        )


def token_hash(token):
    return hashlib.sha256(
        token.encode()
    ).hexdigest()


def cookie_options():
    return {
        "path": "/api/account",
        "httponly": True,
        "samesite": "strict",
        "secure": (
            os.environ.get("JARVIS_SECURE_COOKIES") == "1"
        ),
    }


def start_session(connection, request, response, user_id):
    now = int(time.time())
    token = secrets.token_urlsafe(32)

    previous = request.cookies.get(cookie_name)

    if previous:
        connection.execute(
            "DELETE FROM sessions WHERE token_hash = ?",
            (token_hash(previous),)
        )

    connection.execute(
        "DELETE FROM sessions WHERE expires_at <= ?",
        (now,)
    )

    connection.execute(
        "INSERT INTO sessions VALUES (?, ?, ?)",
        (
            token_hash(token),
            user_id,
            now + session_lifetime
        )
    )

    connection.commit()

    response.set_cookie(
        cookie_name,
        token,
        max_age=session_lifetime,
        **cookie_options()
    )


def get_session_user(request, connection):
    token = request.cookies.get(cookie_name)

    if not token:
        return None

    return connection.execute("""
        SELECT
            users.id,
            users.email,
            users.assistant_name
        FROM sessions
        JOIN users ON users.id = sessions.user_id
        WHERE token_hash = ?
        AND expires_at > ?
    """, (
        token_hash(token),
        int(time.time())
    )).fetchone()


# REGISTRATION

@router.post(
    "/register",
    status_code=201,
    dependencies=[Depends(require_account_header)]
)
def register(
    credentials: Registration,
    request: Request,
    response: Response,
    connection=Depends(database)
):
    if len(credentials.password) < 15:
        raise HTTPException(
            422,
            "Use at least 15 characters for your password."
        )

    email = credentials.email.casefold()

    assistant_name = validate_assistant_name(
        credentials.assistant_name
    )

    password_hash = passwords.hash(credentials.password)

    try:
        user = connection.execute("""
            INSERT INTO users (
                email,
                password_hash,
                assistant_name
            )
            VALUES (?, ?, ?)
        """, (
            email,
            password_hash,
            assistant_name
        ))

    except sqlite3.IntegrityError as error:
        raise HTTPException(
            409,
            "Could not create this account. Try signing in."
        ) from error

    start_session(
        connection,
        request,
        response,
        user.lastrowid
    )

    return {
        "email": email,
        "assistant_name": assistant_name
    }


# LOGIN

@router.post(
    "/login",
    dependencies=[Depends(require_account_header)]
)
def login(
    credentials: Credentials,
    request: Request,
    response: Response,
    connection=Depends(database)
):
    user = connection.execute("""
        SELECT
            id,
            email,
            password_hash,
            assistant_name
        FROM users
        WHERE email = ?
    """, (
        credentials.email.casefold(),
    )).fetchone()

    try:
        passwords.verify(
            user[2] if user else dummy_hash,
            credentials.password
        )

    except VerifyMismatchError:
        raise HTTPException(
            401,
            "Email or password is incorrect."
        ) from None

    if user is None:
        raise HTTPException(
            401,
            "Email or password is incorrect."
        )

    start_session(
        connection,
        request,
        response,
        user[0]
    )

    return {
        "email": user[1],
        "assistant_name": user[3]
    }


# RESTORE SESSION

@router.get(
    "/session",
    dependencies=[Depends(require_account_header)]
)
def session(
    request: Request,
    response: Response,
    connection=Depends(database)
):
    response.headers["Cache-Control"] = "no-store"

    user = get_session_user(request, connection)

    return {
        "email": user[1] if user else None,
        "assistant_name": user[2] if user else None
    }


# ONE-TIME ASSISTANT NAMING FOR EXISTING ACCOUNTS

@router.post(
    "/assistant-name",
    dependencies=[Depends(require_account_header)]
)
def set_assistant_name(
    identity: AssistantIdentity,
    request: Request,
    connection=Depends(database)
):
    user = get_session_user(request, connection)

    if user is None:
        raise HTTPException(
            401,
            "Please sign in first."
        )

    if user[2] is not None:
        raise HTTPException(
            403,
            "Assistant name is locked. Administrator approval is required."
        )

    assistant_name = validate_assistant_name(
        identity.assistant_name
    )

    result = connection.execute("""
        UPDATE users
        SET assistant_name = ?
        WHERE id = ?
        AND assistant_name IS NULL
    """, (
        assistant_name,
        user[0]
    ))

    if result.rowcount != 1:
        raise HTTPException(
            409,
            "Assistant name has already been assigned."
        )

    connection.commit()

    return {
        "email": user[1],
        "assistant_name": assistant_name
    }


# LOGOUT

@router.post(
    "/logout",
    status_code=204,
    dependencies=[Depends(require_account_header)]
)
def logout(
    request: Request,
    response: Response,
    connection=Depends(database)
):
    token = request.cookies.get(cookie_name)

    if token:
        connection.execute(
            "DELETE FROM sessions WHERE token_hash = ?",
            (token_hash(token),)
        )

        connection.commit()

    response.delete_cookie(
        cookie_name,
        **cookie_options()
    )
