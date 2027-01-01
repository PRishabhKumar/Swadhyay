from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.api.middleware.clerk_auth import clerk_auth
from app.api.middleware.rate_limit import rate_limit_route, require_authenticated_user
from app.database.crud.chat_crud import (
    delete_chat_session,
    get_chat_history,
    get_chat_session,
    list_user_sessions,
    rename_chat_session,
    save_chat,
    save_retrieved_documents,
)
from app.services.llm_service import (
    ModelOverloadedError,
    decide_retrieval_action,
    get_chat_response,
)
from app.services.vector_service import (
    format_context_documents,
    merge_context_documents,
    retrieve_context_documents,
)


router = APIRouter(
    prefix="/chat",
    tags=["Chat"],
    dependencies=[Depends(require_authenticated_user)],
)


class ChatQueryReq(BaseModel):
    user_id: str = Field(..., min_length=1, max_length=200)
    session_id: str = Field(..., min_length=1, max_length=200)
    query: str = Field(..., min_length=1, max_length=4000)


class RenameSessionReq(BaseModel):
    user_id: str = Field(..., min_length=1, max_length=200)
    title: str = Field(..., min_length=1, max_length=100)


def require_matching_user(auth_data, requested_user_id: str) -> None:
    authenticated_user_id = None
    if auth_data and auth_data.decoded:
        authenticated_user_id = auth_data.decoded.get("sub")
    if not authenticated_user_id or authenticated_user_id != requested_user_id:
        raise HTTPException(status_code=403, detail="You can only access your own chat sessions.")


def public_sources(documents: list) -> list:
    return [
        {
            "id": document.get("id"),
            "source": document.get("source"),
            "chapter": document.get("chapter"),
            "verse": document.get("verse"),
            "score": document.get("score"),
        }
        for document in documents
    ]


@router.post(
    "/query",
    dependencies=[Depends(rate_limit_route([(10, 60), (100, 86400)], "chat query"))],
)
async def process_query(req: ChatQueryReq, auth_data=Depends(clerk_auth)):
    """Run one conversational RAG turn with reusable, session-scoped context."""
    require_matching_user(auth_data, req.user_id)

    try:
        session = await get_chat_session(req.user_id, req.session_id)
        history = session.get("messages", [])
        cached_documents = session.get("retrieved_documents", [])

        route = await decide_retrieval_action(
            req.query,
            cached_documents,
            history,
        )
        retrieval_performed = route == "RETRIEVE"
        new_documents = []
        if route == "DIRECT":
            active_documents = []
        elif retrieval_performed:
            new_documents = await retrieve_context_documents(req.query)
            active_documents = merge_context_documents(cached_documents, new_documents)
        else:
            active_documents = cached_documents

        print(
            f"[Chat Route] route={route} retrieval_performed={retrieval_performed} "
            f"sources={len(active_documents)}"
        )

        await save_chat(
            req.user_id,
            req.session_id,
            "User",
            req.query,
            title=req.query,
        )
        if retrieval_performed:
            await save_retrieved_documents(req.user_id, req.session_id, active_documents)

        context = format_context_documents(active_documents)
        bot_response, model_used = await get_chat_response(req.query, context, history)
        referenced_ids = [document["id"] for document in active_documents if document.get("id")]
        await save_chat(
            req.user_id,
            req.session_id,
            "Assistant",
            bot_response,
            referenced_shlokas=referenced_ids,
        )

        return {
            "response": bot_response,
            "route": route,
            "context_used": bool(active_documents),
            "retrieval_performed": retrieval_performed,
            "retrieved_count": len(new_documents),
            "model_used": model_used,
            "sources": public_sources(active_documents),
        }
    except HTTPException:
        raise
    except ModelOverloadedError as exc:
        print(f"RAG model overloaded: {exc}")
        raise HTTPException(
            status_code=503,
            detail=str(exc),
        ) from exc
    except Exception as exc:
        print(f"RAG query failed: {exc}")
        raise HTTPException(
            status_code=500,
            detail="The scripture assistant could not complete this request. Please try again.",
        ) from exc


@router.get("/history/{session_id}")
async def chat_history(
    session_id: str,
    user_id: str,
    auth_data=Depends(clerk_auth),
):
    require_matching_user(auth_data, user_id)
    return await get_chat_history(user_id, session_id)


@router.get("/sessions")
async def get_user_sessions(user_id: str, auth_data=Depends(clerk_auth)):
    require_matching_user(auth_data, user_id)
    return await list_user_sessions(user_id)


@router.delete("/sessions/{session_id}")
async def delete_session(
    session_id: str,
    user_id: str,
    auth_data=Depends(clerk_auth),
):
    require_matching_user(auth_data, user_id)
    success = await delete_chat_session(user_id, session_id)
    if not success:
        raise HTTPException(status_code=404, detail="Chat session not found.")
    return {"message": "Chat session deleted successfully."}


@router.patch("/sessions/{session_id}")
async def rename_session(
    session_id: str,
    req: RenameSessionReq,
    auth_data=Depends(clerk_auth),
):
    require_matching_user(auth_data, req.user_id)
    clean_title = req.title.strip()
    if not clean_title:
        raise HTTPException(status_code=400, detail="Title cannot be empty.")
    success = await rename_chat_session(req.user_id, session_id, clean_title)
    if not success:
        raise HTTPException(status_code=404, detail="Chat session not found.")
    return {"message": "Chat session renamed successfully.", "title": clean_title[:80]}

