from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware 
from app.database.mongodb.connection import connect_to_db, close_connection
from app.api.shloka import router as shloka_router
from app.api.user_progress import router as progress_router
from app.api.chat import router as chat_router
from app.api.voice import router as voice_router

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],            
    allow_credentials=True,
    allow_methods=["*"],             
    allow_headers=["*"],           
)

# Startup tasks
async def startup_event():
    await connect_to_db()

# Shutdown tasks
async def shutdown_event():
    await close_connection()

app.add_event_handler("startup", startup_event)
app.add_event_handler("shutdown", shutdown_event)

# add the routers
app.include_router(shloka_router)
app.include_router(progress_router)
app.include_router(chat_router)
app.include_router(voice_router)
