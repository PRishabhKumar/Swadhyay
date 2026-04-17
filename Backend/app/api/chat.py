from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from app.database.crud.chat_crud import save_chat, get_chat_history, list_user_sessions
from app.api.middleware.clerk_auth import clerk_auth
from app.services.llm_service import get_chat_response
from app.services.vector_service import get_context_for_rag

router = APIRouter(prefix="/chat", tags=["Chat"])

class ChatQueryReq(BaseModel):
    user_id : str
    session_id : str
    query : str
    
# this is the endpoint to ask a new query
@router.post("/query", dependencies=[Depends(clerk_auth)])
async def process_query(req : ChatQueryReq):
    try:
        # save the message
        await save_chat(req.user_id, req.session_id, "User", req.query)
        
        # 1. Retrieve context using Vector Search
        context = await get_context_for_rag(req.query)
        
        # 2. Get history (optional, can be passed to model)
        history = await get_chat_history(req.user_id, req.session_id)
        
        # 3. Call the LLM with context
        bot_response = await get_chat_response(req.query, context, history)
        
        # 4. save the response
        await save_chat(req.user_id, req.session_id, "Assistant", bot_response)
        
        return {
            "response": bot_response,
            "context_used": bool(context)
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"There was some server error : {str(e)}")

# function to get the chat history
@router.get("/history/{session_id}", dependencies=[Depends(clerk_auth)])
async def chat_history(session_id : str, user_id : str):
    return await get_chat_history(user_id, session_id)

# function to list all the user's sessions
@router.get("/sessions", dependencies=[Depends(clerk_auth)])
async def get_user_sessions(user_id : str):
    return await list_user_sessions(user_id)
    