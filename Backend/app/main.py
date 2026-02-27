from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app=FastAPI()

# allowing the react Frontend to send requests to this url

app.add_middleware(
    CORSMiddleware,
    allow_origins=['*'],
    allow_credentials=True,
    allow_methods=['*'],
    allow_headers=['*']
)