from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware 
from app.database.mongodb.connection import connect_to_db, close_connection

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],            
    allow_credentials=True,
    allow_methods=["*"],             
    allow_headers=["*"],           
)


app.add_event_handler("startup", connect_to_db)
app.add_event_handler("shutdown", close_connection)
