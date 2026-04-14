from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from app.database.crud.chat_crud import save_chat, get_chat_history, list_user_sessions
from app.api.middleware.clerk_auth import clerk_auth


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
        # Call the LLM and RAG service to process the query
        resposnse = "Hello world"
        # save the response
        await save_chat(req.user_id, req.session_id, "Assistant", resposnse)
        return {"resposne" : "Chat saved successfully..."}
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
    