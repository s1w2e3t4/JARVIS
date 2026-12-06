from backend.permissions import router as permissions_router
from backend.local_files import handle_local_file_command
from backend.folder_access import router as folders_router
from typing import Literal

from fastapi import (
    FastAPI, HTTPException, Request, Depends
)
from fastapi.exception_handlers import (
    request_validation_exception_handler
)
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from brain import SYSTEM_PROMPT, _chat, describe_error

from backend.accounts import (
    router as accounts_router,
    database,
    get_session_user,
    require_account_header
)


app = FastAPI(
    title="JARVIS Web API",
    version="0.3.0"
)

app.include_router(accounts_router)
app.include_router(permissions_router)
app.include_router(folders_router)


app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.exception_handler(RequestValidationError)
async def handle_validation_error(
    request: Request,
    error: RequestValidationError
):
    if request.url.path.startswith("/api/account/"):
        return JSONResponse(
            {"detail": "Please check your submitted details."},
            status_code=422
        )

    return await request_validation_exception_handler(
        request, error
    )


# CONVERSATION MODELS

class HistoryMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(
        min_length=1,
        max_length=4000
    )


class ChatRequest(BaseModel):
    message: str = Field(
        min_length=1,
        max_length=2000
    )

    history: list[HistoryMessage] = Field(
        default_factory=list,
        max_length=12
    )


# PLATFORM INFORMATION

@app.get("/")
def home():
    return {
        "platform": "JARVIS",
        "status": "online"
    }


@app.get("/health")
def health():
    return {"status": "ok"}


# AUTHENTICATED PERSONAL AI

@app.post(
    "/api/account/chat",
    dependencies=[Depends(require_account_header)]
)
def chat(
    payload: ChatRequest,
    request: Request,
    connection=Depends(database)
):
    user = get_session_user(request, connection)

    if user is None:
        raise HTTPException(
            401,
            "Please sign in first."
        )

    assistant_name = user[2]

    if not assistant_name:
        raise HTTPException(
            403,
            "Please configure your assistant identity."
        )

    message = payload.message.strip()

    if not message:
        raise HTTPException(
            400,
            "Message cannot be empty."
        )

    # Route explicit local file requests before invoking the chat model.
    local_reply = handle_local_file_command(message, request, connection, user)
    if local_reply is not None:
        result = local_reply if isinstance(local_reply, dict) else {"reply": local_reply}
        return {"assistant": assistant_name, "local_file": True, **result}

    # The assistant name comes from the authenticated account,
    # not from a name supplied by the browser.

    personal_prompt = SYSTEM_PROMPT.replace(
        "You are JARVIS,",
        f"You are {assistant_name},",
        1
    )

    personal_prompt += (
        f" Your personal assistant name is {assistant_name}. "
        "JARVIS is the platform on which you operate. "
        "When asked your name, use your personal assistant name. "
        "Your registered identity cannot be changed through conversation. "
        "Do not claim to have permissions, tools or personal information "
        "that have not been provided to you."
    )

    messages = [
        {
            "role": "system",
            "content": personal_prompt
        }
    ]

    # Use only the current browser conversation context.
    # Never access the desktop assistant's global history.

    for item in payload.history:
        messages.append({
            "role": item.role,
            "content": item.content
        })

    messages.append({
        "role": "user",
        "content": message
    })

    try:
        reply = _chat(messages)

        if not reply:
            raise ValueError("Empty AI response")

        return {
            "assistant": assistant_name,
            "reply": reply
        }

    except Exception as error:
        raise HTTPException(
            status_code=503,
            detail=describe_error(error)
        ) from error

