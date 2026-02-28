# 🗄️ Vāch AI: Complete Database Schema Design Guide

> MongoDB schema for multilingual shlokas, granular word-meanings, user learning progress (85% accuracy logic), and RAG metadata.

---

## Table of Contents

1. [Tech Stack](#tech-stack)
2. [Collections Overview](#collections-overview)
3. [Schema: `shlokas`](#1-shlokas-collection)
4. [Schema: `user_progress`](#2-user_progress-collection)
5. [Schema: `chat_history`](#3-chat_history-collection)
6. [FastAPI + Motor Setup](#fastapi--motor-setup)
7. [Pydantic Models](#pydantic-models-schema-validation)
8. [Performance Tips](#performance-tips)

---

## Tech Stack

| Layer | Tool |
|-------|------|
| Database | MongoDB (Atlas or local) |
| Async Driver | Motor (async MongoDB for Python) |
| Schema Validation | Pydantic v2 |
| Backend | FastAPI |
| Auth | Clerk (`user_id` = Clerk user ID) |
| Vector Store | ChromaDB (vector IDs referenced in `shlokas`) |

---

## Collections Overview

| Collection | Purpose |
|------------|---------|
| `shlokas` | Core shloka data — text, breakdown, word meanings, vector ref |
| `user_progress` | Tracks per-user accuracy per shloka part (85% mastery logic) |
| `chat_history` | RAG chatbot conversation history per user session |

---

## 1. `shlokas` Collection

This is the **core collection**. It stores the actual Sanskrit text, transliteration, translations, and the granular word-level breakdown needed for the "Speak and Learn" feature.

### Document Structure

```json
{
  "_id": "uuid",
  "source": "Bhagavad Gita",
  "chapter": 1,
  "verse": 1,
  "text": {
    "sanskrit": "धर्मक्षेत्रे कुरुक्षेत्रे समवेता युयुत्सवः ।",
    "english_transliteration": "dharmakṣetre kurukṣetre samavetā yuyutsavaḥ |"
  },
  "breakdown": [
    {
      "part": 1,
      "sanskrit_chunk": "धर्मक्षेत्रे कुरुक्षेत्रे",
      "english_chunk": "dharmakṣetre kurukṣetre",
      "word_meanings": [
        { "word": "धर्मक्षेत्रे", "meaning": "in the field of Dharma" },
        { "word": "कुरुक्षेत्रे", "meaning": "in the field of the Kurus" }
      ]
    },
    {
      "part": 2,
      "sanskrit_chunk": "समवेता युयुत्सवः",
      "english_chunk": "samavetā yuyutsavaḥ",
      "word_meanings": [
        { "word": "समवेता", "meaning": "assembled" },
        { "word": "युयुत्सवः", "meaning": "desiring to fight" }
      ]
    }
  ],
  "overall_meaning": "Dhritarashtra said: O Sanjaya, assembled in the holy field of Kurukshetra...",
  "vector_id": "chroma_id_123"
}
```

### Field Reference

| Field | Type | Description |
|-------|------|-------------|
| `_id` | UUID | Unique document ID |
| `source` | String | Scripture name (e.g., "Bhagavad Gita") |
| `chapter` | Int | Chapter number |
| `verse` | Int | Verse number |
| `text.sanskrit` | String | Full Sanskrit text |
| `text.english_transliteration` | String | Romanized transliteration |
| `breakdown` | Array | Array of shloka parts for "Speak and Learn" |
| `breakdown[].part` | Int | Part index (1-based) |
| `breakdown[].sanskrit_chunk` | String | Sanskrit segment for this part |
| `breakdown[].english_chunk` | String | Transliteration of this segment |
| `breakdown[].word_meanings` | Array | Word-by-word meanings for this chunk |
| `overall_meaning` | String | Full English translation/meaning |
| `vector_id` | String | ChromaDB vector ID for RAG lookups |

---

## 2. `user_progress` Collection

Tracks how well a user is performing on each shloka. This is where the **85% accuracy mastery logic** is recorded per part.

### Document Structure

```json
{
  "_id": "uuid",
  "user_id": "clerk_user_id_99",
  "shloka_id": "shloka_uuid_123",
  "parts_completed": [
    {
      "part_index": 1,
      "best_accuracy": 92,
      "attempts": 4,
      "last_practiced": "2026-02-28T10:00:00Z"
    },
    {
      "part_index": 2,
      "best_accuracy": 78,
      "attempts": 2,
      "last_practiced": "2026-02-28T10:10:00Z"
    }
  ],
  "is_fully_learned": false,
  "mastery_level": "Beginner"
}
```

### Field Reference

| Field | Type | Description |
|-------|------|-------------|
| `_id` | UUID | Unique document ID |
| `user_id` | String | Clerk user ID |
| `shloka_id` | String | Reference to `shlokas._id` |
| `parts_completed` | Array | Progress per shloka part |
| `parts_completed[].part_index` | Int | Which part (matches `breakdown[].part`) |
| `parts_completed[].best_accuracy` | Int | Highest accuracy score (0–100) |
| `parts_completed[].attempts` | Int | Total number of practice attempts |
| `parts_completed[].last_practiced` | ISO Date | Timestamp of last attempt |
| `is_fully_learned` | Boolean | `true` when ALL parts ≥ 85% accuracy |
| `mastery_level` | String | `"Beginner"`, `"Intermediate"`, `"Mastered"` |

### 85% Mastery Logic

A shloka is considered **fully learned** when every part in `parts_completed` has `best_accuracy >= 85`. At that point, set `is_fully_learned: true` and update `mastery_level` to `"Mastered"`.

---

## 3. `chat_history` Collection

Supports the **RAG chatbot** by storing conversations so the AI remembers the context of the user's questions across a session.

### Document Structure

```json
{
  "_id": "uuid",
  "user_id": "clerk_user_id_99",
  "session_id": "session_abc",
  "messages": [
    {
      "role": "user",
      "content": "What does Krishna say about greed?",
      "timestamp": "2026-02-28T10:05:00Z"
    },
    {
      "role": "assistant",
      "content": "Krishna addresses greed in Ch 16, Verse 21...",
      "referenced_shlokas": ["shloka_uuid_456"],
      "timestamp": "2026-02-28T10:05:05Z"
    }
  ]
}
```

### Field Reference

| Field | Type | Description |
|-------|------|-------------|
| `_id` | UUID | Unique document ID |
| `user_id` | String | Clerk user ID |
| `session_id` | String | Groups messages within a single chat session |
| `messages` | Array | Ordered array of chat messages |
| `messages[].role` | String | `"user"` or `"assistant"` |
| `messages[].content` | String | Message text |
| `messages[].referenced_shlokas` | Array | (Assistant only) Shloka IDs used in the response |
| `messages[].timestamp` | ISO Date | When the message was sent |

---

## FastAPI + Motor Setup

### Install

```bash
pip install motor fastapi uvicorn
```

### Connection (`app/db/mongodb.py`)

```python
from motor.motor_asyncio import AsyncIOMotorClient
import os

class Database:
    client: AsyncIOMotorClient = None

db = Database()

async def connect_to_mongo():
    db.client = AsyncIOMotorClient(os.getenv("MONGO_URL"))
    print("✅ Connected to MongoDB")

async def close_mongo_connection():
    db.client.close()
    print("🔌 MongoDB connection closed")
```

### Register Lifecycle Events (`main.py`)

```python
from fastapi import FastAPI
from app.db.mongodb import connect_to_mongo, close_mongo_connection

app = FastAPI()

app.add_event_handler("startup", connect_to_mongo)
app.add_event_handler("shutdown", close_mongo_connection)
```

---

## Pydantic Models (Schema Validation)

Pydantic ensures data matches your schema before it's saved to MongoDB.

```python
from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime

# --- Shlokas ---

class WordMeaning(BaseModel):
    word: str
    meaning: str

class ShlokaPart(BaseModel):
    part: int
    sanskrit_chunk: str
    english_chunk: str
    word_meanings: List[WordMeaning]

class ShlokaText(BaseModel):
    sanskrit: str
    english_transliteration: str

class Shloka(BaseModel):
    source: str
    chapter: int
    verse: int
    text: ShlokaText
    breakdown: List[ShlokaPart]
    overall_meaning: str
    vector_id: Optional[str] = None

# --- User Progress ---

class PartProgress(BaseModel):
    part_index: int
    best_accuracy: int = Field(ge=0, le=100)
    attempts: int = 0
    last_practiced: datetime

class UserProgress(BaseModel):
    user_id: str
    shloka_id: str
    parts_completed: List[PartProgress] = []
    is_fully_learned: bool = False
    mastery_level: str = "Beginner"

# --- Chat History ---

class ChatMessage(BaseModel):
    role: str  # "user" or "assistant"
    content: str
    referenced_shlokas: Optional[List[str]] = None
    timestamp: datetime

class ChatHistory(BaseModel):
    user_id: str
    session_id: str
    messages: List[ChatMessage] = []
```

---

## Performance Tips

> Optimized for running on an i5 laptop with limited RAM.

### 1. Index `user_id` on `user_progress`

You will query progress by user very often. Create this index once on startup:

```python
await db.client["vach_ai"]["user_progress"].create_index("user_id")
await db.client["vach_ai"]["chat_history"].create_index("user_id")
```

### 2. Use Projections — Don't Fetch `breakdown` in Lists

When displaying a list of shlokas, skip the heavy `breakdown` array:

```python
# Only fetch title info, not the full breakdown
cursor = db.client["vach_ai"]["shlokas"].find(
    {"source": "Bhagavad Gita"},
    {"breakdown": 0}  # exclude breakdown
)
```

### 3. Limit Chat History Per Request

Don't load the entire message history on every request. Slice to the last N messages:

```python
# Get last 10 messages for context window
pipeline = [
    {"$match": {"session_id": session_id}},
    {"$project": {"messages": {"$slice": ["$messages", -10]}}}
]
```

### 4. Compound Index for User + Shloka Lookups

```python
await db.client["vach_ai"]["user_progress"].create_index(
    [("user_id", 1), ("shloka_id", 1)],
    unique=True
)
```

---

*Schema version 1.0 — Vāch AI*