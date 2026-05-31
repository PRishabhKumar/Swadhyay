<p align="center">
  <img src="https://img.shields.io/badge/React-19.2-61DAFB?style=for-the-badge&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/FastAPI-0.115-009688?style=for-the-badge&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/MongoDB-Atlas-47A248?style=for-the-badge&logo=mongodb&logoColor=white" alt="MongoDB" />
  <img src="https://img.shields.io/badge/Gemini-AI-4285F4?style=for-the-badge&logo=google&logoColor=white" alt="Gemini AI" />
  <img src="https://img.shields.io/badge/Clerk-Auth-6C47FF?style=for-the-badge&logo=clerk&logoColor=white" alt="Clerk" />
  <img src="https://img.shields.io/badge/Vite-7.3-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite" />
</p>

<h1 align="center">Swadhyay</h1>

<p align="center">
  <strong>An AI-powered platform for learning, understanding, and preserving the wisdom of ancient Sanskrit scriptures.</strong>
</p>

<p align="center">
  <em>Swadhyay (स्वाध्याय) — from Sanskrit: "self-study" — is an interactive web application that bridges millennia-old Vedic wisdom with modern AI. It enables users to explore, search, learn, and contribute Sanskrit shlokas through an experience powered by Google Gemini, vector-semantic search, and a purpose-built data enrichment pipeline.</em>
</p>

---

## Table of Contents

- [Vision and Motivation](#vision-and-motivation)
- [Core Features](#core-features)
- [System Architecture](#system-architecture)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Data Model and Schema](#data-model-and-schema)
- [API Reference](#api-reference)
- [The AI Pipeline](#the-ai-pipeline)
- [Data Collection and Processing](#data-collection-and-processing)
- [Search Architecture](#search-architecture)
- [Authentication and Authorization](#authentication-and-authorization)
- [Frontend Design Language](#frontend-design-language)
- [Scripture Library](#scripture-library)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Roadmap](#roadmap)

---

## Vision and Motivation

Sanskrit scriptures like the Bhagavad Gita, Vishnu Sahasranama, and Shiva Tandava Stotram carry profound philosophical and spiritual depth — yet accessing, understanding, and learning them remains a fragmented experience scattered across books, PDFs, and disconnected websites.

**Swadhyay** was built to solve this problem through three key principles:

1. **Accessibility** — A single, searchable library of scriptures with translations, word-level breakdowns, and philosophical meanings, available to anyone with a browser.
2. **Intelligence** — An AI-driven pipeline that automatically translates, analyses, and indexes every shloka using Google Gemini, enabling semantic search and a conversational wisdom chatbot.
3. **Community** — Authenticated users can contribute new shlokas to the library. The AI pipeline processes contributions automatically, enriching them with translations, grammatical breakdowns, and vector embeddings.

The platform targets Sanskrit students, spiritual practitioners, and anyone philosophically curious about Vedic literature.

---

## Core Features

### Gyaan Kosha — The Scripture Library

A hierarchical browsing experience organized by **Scripture > Adhyaya (Chapter) > Verse**, with:

- **Three-level drill-down navigation** with breadcrumb trails
- **Paginated verse listing** with "Load More" infinite-scroll pattern (20 verses per page)
- **Source name normalization** (e.g., `shrImadbhagavadgItA` displays as "Bhagavad Gita")
- **Scripture cards** showing total verse count and chapter count per source

### Semantic and Source Search

A dual-mode search system that intelligently falls back between strategies:

1. **Source Search** — Regex-based matching against scripture names in MongoDB
2. **RAG Vector Search** — When source matching fails, the query is embedded via `gemini-embedding-001` and matched against a 3072-dimensional vector index in MongoDB Atlas

Results are debounced (500ms) for responsive search-as-you-type behaviour.

### Interactive Learn & Mastery Hub (`/learn/:id`)

The core engine of Swadhyay is the dedicated interactive shloka study workspace at `/learn/:id`. This page provides an immersive, visually rich, and highly interactive interface to learn, pronounce, and master Sanskrit verses:

- **Bilingual Verse View** — The full Sanskrit verse is displayed in high-contrast Devanagari script, complete with a clean English transliteration, separated by a custom glowing divider.
- **Syllable-Level Padapatha breakdown** — The verse is split into grammatical chunks (Padapatha) with Sandhi-Viccheda (compound splitting) mapped directly to their English meanings.
- **Contextual Meaning Cards** — Hovering or tapping on any Sanskrit chunk reveals a modular popup showing its root words, case, and dictionary definition.
- **Overall Philosophical Meaning** — A drop-cap styled spiritual and philosophical context summary generated by Google Gemini to help the user assimilate the deeper meaning.
- **Listen & Speak Practice Hooks** — Dedicated design buttons for audio-guided pronunciation practice and vocal evaluation (integration-ready).
- **Aesthetic Divine Backdrop** — Immersive floating aura spheres, custom corner scroll borders, and dynamic "Om" dust-particle animations that erupt upon button hover, offering an premium and respectful environment for scriptural study.
- **Ownership Actions** — Integrated authenticated delete functionality that allows the original contributor to securely remove the shloka.

### Shloka of the Day

The home dashboard surfaces a random shloka from the database on each visit, displayed in a premium card with the verse source, meaning, and a direct "Learn Now" link.

### AI-Powered Shloka Contribution

Authenticated users can contribute new shlokas by simply pasting raw Sanskrit (Devanagari) text. The backend triggers a multi-stage AI pipeline:

1. **Text cleansing** — Strips preambles, chapter headers, and speaker tags
2. **Translation** — Gemini generates a complete English translation
3. **Philosophical meaning** — A concise spiritual interpretation is crafted
4. **Word-by-word breakdown** — Full Padapatha analysis with Sandhi splitting
5. **Semantic embedding** — A 3072-dimensional vector is generated for search indexing
6. **Database storage** — The enriched document is persisted to MongoDB

A real-time pipeline status loader cycles through stage labels while processing.

### Jigyasa — RAG Wisdom Chat

A conversational interface where users can ask philosophical and spiritual questions. The system:

1. Embeds the user query using `gemini-embedding-001`
2. Retrieves the top-3 most relevant shlokas via MongoDB Atlas Vector Search
3. Constructs a context-aware prompt with the retrieved verses
4. Generates a response through Gemini with a "wise and compassionate guide" persona
5. Persists the full conversation history per session

### User Progress Tracking

A mastery system that tracks learning progress per shloka, per user:

- **Part-level accuracy tracking** — Each shloka part is scored independently (0–100%)
- **Three mastery tiers** — Beginner (< 50%), Intermediate (50–84%), Mastered (>= 85%)
- **85% threshold rule** — A shloka is marked "fully learned" only when all parts individually exceed 85% accuracy
- **Attempt counting** — Tracks total practice attempts and best accuracy per part
- **Aggregated statistics** — Dashboard-level mastery breakdown by tier

### Ownership-Based Deletion

Users can only delete shlokas they personally contributed. The `added_by` field (extracted from the Clerk JWT) is compared server-side before allowing deletion, preventing unauthorized removal.

---

## System Architecture

```
                                   +-------------------+
                                   |   Clerk Auth      |
                                   |   (JWT / JWKS)    |
                                   +--------+----------+
                                            |
              +-----------------------------+-----------------------------+
              |                                                           |
     +--------v---------+                                       +---------v--------+
     |   React Frontend |                                       |  FastAPI Backend  |
     |   (Vite + React  |         HTTP / REST API               |  (Python 3.10+)  |
     |    Router DOM)    | <-------------------------------->   |                   |
     +--+----+----+------+                                       +--+----+----+-----+
        |    |    |                                                 |    |    |
        |    |    |                                                 |    |    |
   Landing  Home  Library                                     Shloka  Chat  Progress
   Page    (SOTD) (Browse)                                    Routes  Routes  Routes
        |         |                                                 |    |
        |    Learn Page                                        +----+    |
        |    (Breakdown)                                       |         |
        |         |                                    +-------v---------v-------+
   Add Shloka     |                                    |                         |
   (AI Pipeline)  |                                    |  Google Gemini API      |
                  |                                    |  (gemma-4-31b-it /      |
                  |                                    |   gemma-4-26b-a4b-it /  |
                  |                                    |   gemini-embedding-001) |
                  |                                    +-------------------------+
                  |
          +-------v-------+
          |   MongoDB      |
          |   Atlas         |
          |                 |
          |  Collections:   |
          |  - shlokas      |
          |  - user_progress|
          |  - chat_history |
          |                 |
          |  Vector Index:  |
          |  - vector_index |
          +-----------------+
```

---

## Technology Stack

### Frontend

| Technology | Purpose |
|---|---|
| **React 19.2** | UI component framework |
| **Vite 7.3** | Build tool with HMR |
| **React Router DOM 7.13** | Client-side routing |
| **Clerk React SDK 5.61** | Authentication UI (SignIn, SignUp, UserButton) |
| **GSAP 3.15** | Animation library |
| **Lucide React 0.575** | Icon system |
| **Inter + Cinzel** (Fontsource) | Typography — Inter for body, Cinzel for headings |
| **Vanilla CSS** | Custom styling with CSS variables and glassmorphism |

### Backend

| Technology | Purpose |
|---|---|
| **FastAPI** | Async Python web framework |
| **Motor** (AsyncIOMotorClient) | Async MongoDB driver |
| **Pydantic** | Request/response validation and data models |
| **Google GenAI SDK** | Gemini API client for LLM inference and embeddings |
| **indic-transliteration** | Devanagari ↔ IAST script conversion |
| **fastapi-clerk-auth** | JWT verification via Clerk JWKS |
| **python-dotenv** | Environment variable management |
| **BeautifulSoup4** | HTML parsing for data scraping scripts |

### Infrastructure

| Technology | Purpose |
|---|---|
| **MongoDB Atlas** | Cloud database with Vector Search support |
| **Clerk** | Authentication and user management |
| **Google Gemini** | LLM (gemma-4-31b-it, gemma-4-26b-a4b-it) and embeddings (gemini-embedding-001) |

---

## Project Structure

```
Swadhyay/
├── Frontend/                        # React + Vite SPA
│   ├── index.html                   # HTML entry point
│   ├── env.js                       # Base URL configuration (dev/prod toggle)
│   ├── vite.config.js               # Vite build configuration
│   ├── package.json                 # Frontend dependencies
│   ├── src/
│   │   ├── main.jsx                 # React root with ClerkProvider
│   │   ├── App.jsx                  # Route definitions (BrowserRouter)
│   │   ├── App.css                  # App-level styles
│   │   ├── index.css                # Global CSS variables and base styles
│   │   ├── api/
│   │   │   └── AuthenticatedAPI.jsx # Authenticated fetch wrapper
│   │   ├── components/
│   │   │   ├── Navbar/              # Global navigation header
│   │   │   ├── AnimatedDeleteButton/# Animated delete button with loading state
│   │   │   ├── SwastikIcon.jsx      # Custom SVG Swastik icon component
│   │   │   └── protectedRoute.jsx   # Auth-gated route wrapper
│   │   └── pages/
│   │       ├── Landing Page/        # Public hero page with feature cards
│   │       ├── Home/                # Dashboard with SOTD, stats, modules
│   │       ├── BrowseShlokas/       # Library with hierarchy + search
│   │       ├── Learn/               # Individual shloka study view
│   │       ├── AddShloka/           # AI pipeline submission form
│   │       ├── Authentication/      # Clerk SignIn / SignUp pages
│   │       └── Not Found/           # 404 page
│   └── public/                      # Static assets
│
├── Backend/                         # FastAPI server
│   ├── app/
│   │   ├── main.py                  # FastAPI app, CORS, startup/shutdown
│   │   ├── api/
│   │   │   ├── shloka.py            # Shloka CRUD + enrichment + search endpoints
│   │   │   ├── chat.py              # RAG chat endpoints
│   │   │   ├── user_progress.py     # Progress tracking endpoints
│   │   │   ├── utils.py             # API utilities
│   │   │   └── middleware/
│   │   │       └── clerk_auth.py    # Clerk JWT verification dependency
│   │   ├── core/
│   │   │   ├── config.py            # (Reserved for configuration)
│   │   │   └── security.py          # (Reserved for security utilities)
│   │   ├── database/
│   │   │   ├── mongodb/
│   │   │   │   └── connection.py    # Motor client lifecycle management
│   │   │   ├── models/
│   │   │   │   ├── shloka.py        # Shloka, ShlokaText, ShlokaPart, WordMeaning, AddShlokaRequest
│   │   │   │   ├── chat.py          # ChatMessage, ChatHistory
│   │   │   │   └── user_progress.py # UserProgress, PartProgress
│   │   │   └── crud/
│   │   │       ├── shloka_crud.py   # Shloka DB operations (CRUD, hierarchy, random, browse)
│   │   │       ├── chat_crud.py     # Chat persistence (save, history, sessions)
│   │   │       └── user_progress_crud.py  # Progress upsert, mastery recalculation, stats
│   │   ├── services/
│   │   │   ├── llm_service.py       # Gemini API — breakdown, translation, meaning, chat
│   │   │   ├── vector_service.py    # Embedding generation, vector search, RAG context
│   │   │   ├── transliteration_service.py  # Devanagari ↔ IAST conversion
│   │   │   └── voice_service.py     # (Reserved for TTS/STT integration)
│   │   └── utils/
│   │       ├── audio_helper.py      # (Reserved for audio processing)
│   │       └── text_cleaner.py      # (Reserved for text normalization)
│   ├── scripts/
│   │   ├── fetch_data.py            # Web scraper for Sanskrit document sites
│   │   ├── full_shloka_processing_pipeline.py  # Batch enrichment pipeline
│   │   ├── push_to_db.py            # Direct MongoDB insertion script
│   │   ├── populate_breakdown_in_db.py  # Backfill breakdowns for existing shlokas
│   │   ├── populate_overall_meaning.py  # Backfill meanings for existing shlokas
│   │   ├── fix_gita_chapters.py     # Chapter number correction for Gita verses
│   │   ├── add_added_by_to_existing_shlokas.py  # Migration: add added_by field
│   │   └── test_*.py                # Test scripts for embeddings and breakdowns
│   ├── data/
│   │   └── processed/               # Scraped and structured JSON files
│   │       ├── Bhagwad Gita.json    # 426KB — full Gita corpus
│   │       ├── Vishnu Sahasranaam.json
│   │       ├── Shiv Tandav Stotram.json
│   │       ├── Shiv Mahimna Stotram.json
│   │       ├── Mahishasur Mardini Stotram.json
│   │       ├── Rudrashtakam.json
│   │       ├── Suryashtakam.json
│   │       └── Aaditya Hridayam.json
│   └── requirements.txt             # Python dependencies
│
├── krishna_gpt_data_source/         # Upstream reference data (Krishna GPT project)
│   └── krishna-gpt/                 # Jekyll-based verse reference site
│
├── planning docs/                   # Design documents and implementation notes
│   ├── prd.md                       # Product Requirements Document
│   ├── trd.md                       # Technical Requirements Document
│   ├── DB_design_plan.md            # Database schema design
│   ├── backend implementation.md    # Backend architecture notes
│   ├── frontend_implementation.md   # Frontend architecture notes
│   ├── clerk_integration_plan.md    # Authentication integration guide
│   ├── data_collection.md           # Data sourcing strategy
│   ├── shloka_adding_pipeline_plan.md  # AI pipeline design
│   ├── shloka_search_implementation.md # Search architecture notes
│   ├── listening(tts)_implementation.md # TTS implementation plan
│   ├── speaking_implementation.md   # STT/pronunciation plan
│   ├── transliteration and shloka breakdown.md
│   ├── redis_implementation.md      # Caching plan
│   ├── pagination_load_more_logic.md
│   ├── fixing_searching_issues.md
│   ├── gita_verse_number_problem_and_solution.md
│   ├── key_issues_faced.md
│   ├── system_design_issues.md
│   └── Library_UI_polish.md
│
└── .gitignore                       # Environment, cache, data exclusions
```

---

## Data Model and Schema

### `shlokas` Collection

The core document structure storing every verse in the system:

```
┌─────────────────────────────────────────────────────────────────────┐
│  Shloka Document                                                    │
├──────────────┬──────────────────────────────────────────────────────┤
│ _id          │ ObjectId (MongoDB auto-generated)                    │
│ source       │ string — Scripture name (e.g. "shrImadbhagavadgItA") │
│ chapter      │ int — Chapter / Adhyaya number                       │
│ verse        │ int — Verse number within the chapter                │
│ text         │ { sanskrit: string, english: string }                │
│ breakdown    │ Array<ShlokaPart>  (see below)                       │
│ overall_meaning │ string — Philosophical interpretation             │
│ embedding    │ Array<float> — 3072-dimensional vector               │
│ added_by     │ string (nullable) — Clerk username or user ID        │
└──────────────┴──────────────────────────────────────────────────────┘

ShlokaPart:
  ├── part: int              (sequential index starting from 1)
  ├── sanskrit_chunk: string (Devanagari chunk of the verse)
  ├── english_chunk: string  (English translation of the chunk)
  └── word_meanings: Array<{ word: string, meaning: string }>
```

### `user_progress` Collection

Tracks per-user, per-shloka learning progress:

```
┌──────────────────┬─────────────────────────────────────────────┐
│ user_id          │ string — Clerk User ID                      │
│ shloka_id        │ string — Reference to shloka document       │
│ parts_completed  │ Array<PartProgress>                         │
│ is_fully_learned │ boolean — True when all parts >= 85%        │
│ mastery_level    │ "Beginner" | "Intermediate" | "Mastered"    │
└──────────────────┴─────────────────────────────────────────────┘

PartProgress:
  ├── part_index: int
  ├── best_accuracy: int (0–100)
  ├── attempts: int
  └── last_practiced: datetime
```

### `chat_history` Collection

Stores conversational sessions for the Jigyasa chat:

```
┌──────────────────┬─────────────────────────────────────────────┐
│ user_id          │ string — Clerk User ID                      │
│ session_id       │ string — Unique session identifier          │
│ messages         │ Array<ChatMessage>                          │
│ updated_at       │ datetime                                    │
└──────────────────┴─────────────────────────────────────────────┘

ChatMessage:
  ├── role: "User" | "Assistant"
  ├── content: string
  ├── referenced_shlokas: Array<string> (nullable)
  └── timestamp: datetime
```

## Frontend Routes & Client Pages

Swadhyay is designed as a single-page application (SPA) built with React 19 and React Router DOM. Below is a detailed mapping of client-side paths, accessibility scopes, and their structural roles:

| Route Path | Access | Component | Primary Purpose |
|------------|--------|-----------|-----------------|
| `/` | Public | `LandingPage` | Welcome screen featuring the hero presentation and product value propositions. |
| `/home` | Public | `Home` | User dashboard hosting the **Shloka of the Day**, quick navigation modules, and study guides. |
| `/library` | Public | `BrowseShlokas` | **Gyaan Kosha** repository. Interactive directory with paginated search and category filters. |
| `/learn/:id` | Public | `Learn` | **Main study workspace**. The core page that helps users learn individual shlokas with word breakdowns, meanings, and play buttons. |
| `/add-shloka` | Auth Required | `AddShloka` | Contribution form to submit a new shloka and trigger the background AI processing pipeline. |
| `/sign-in/*` | Public | Clerk `SignIn` | Clerk single sign-in interface. |
| `/sign-up/*` | Public | Clerk `SignUp` | Clerk single registration interface. |

---

## API Reference

### Shloka Endpoints (`/shloka`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/shloka/` | No | List shlokas with pagination (`skip`, `limit`) |
| `GET` | `/shloka/search?query=...` | No | Dual-mode search (source regex → vector fallback) |
| `GET` | `/shloka/browse?source=...&chapter=...` | No | Browse verses by source and chapter |
| `GET` | `/shloka/hierarchy` | No | Get scripture → chapter → verse count tree |
| `GET` | `/shloka/random` | No | Get a random shloka (Shloka of the Day) |
| `GET` | `/shloka/{id}` | No | Get full shloka details including breakdown |
| `POST` | `/shloka/add` | Yes | Add a new shloka (supports raw Sanskrit or pre-compiled data) |
| `PUT` | `/shloka/{id}` | No | Update an existing shloka |
| `DELETE` | `/shloka/{id}` | Yes | Delete a shloka (ownership-verified) |
| `POST` | `/shloka/{id}/enrich` | No | Backfill breakdown and embedding for an existing shloka |

### Chat Endpoints (`/chat`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/chat/query` | Yes | Send a query, receive a RAG-powered response |
| `GET` | `/chat/history/{session_id}?user_id=...` | Yes | Retrieve conversation history for a session |
| `GET` | `/chat/sessions?user_id=...` | Yes | List all chat sessions for a user |

### Progress Endpoints (`/progress`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/progress/update` | Yes | Record accuracy for a shloka part (upsert with mastery recalculation) |
| `GET` | `/progress/{user_id}` | Yes | Get all progress records for a user |
| `GET` | `/progress/{user_id}/stats` | Yes | Get aggregated mastery statistics |

---

## The AI Pipeline

The system uses three distinct Gemini capabilities, with intelligent model alternation to maximize API throughput:

### 1. Shloka Breakdown (Padapatha Analysis)

- **Model:** `gemma-4-31b-it` with Thinking mode (`HIGH`)
- **Temperature:** 0.1 (deterministic output)
- **Input:** Cleaned Sanskrit text (preambles and speaker tags stripped)
- **Output:** JSON array of `ShlokaPart` objects with word-level Sandhi-Viccheda

### 2. Full Shloka Data Generation

- **Models:** Alternates between `gemma-4-31b-it` and `gemma-4-26b-a4b-it` across retries to double RPM/TPM allowances
- **Temperature:** 0.15
- **Output:** Complete JSON with `english_translation`, `overall_meaning`, and `breakdown`
- **Retry strategy:** 4 attempts with exponential backoff (5s → 10s → 20s)
- **JSON extraction:** Robust parser that handles markdown fences, raw JSON, and mixed output

### 3. Semantic Embedding

- **Model:** `gemini-embedding-001`
- **Task type:** `RETRIEVAL_DOCUMENT`
- **Dimensionality:** 3072
- **Input:** Concatenation of Sanskrit text + English translation + overall meaning

### Text Preprocessing

Before any LLM call, Sanskrit text passes through `clean_shloka_text()` which strips:

- Scripture preambles (e.g., `श्रीमद्भगवद्गीता ॥`)
- Invocation lines (e.g., `ॐ श्री परमात्मने नमः ॥`)
- Chapter headers (e.g., `अथ प्रथमोऽध्यायः`)
- Speaker attribution is preserved from the `uvāca` tag forward

---

## Data Collection and Processing

### Web Scraping (`scripts/fetch_data.py`)

The scraper collects verses from two primary sources:

- **sanskritdocuments.org** — Bhagavad Gita, Vishnu Sahasranama, Shiva Tandava, Shiva Mahimna, Mahishasur Mardini, Rudrashtakam
- **vignanam.org** — Suryashtakam, Aaditya Hridayam

The parser uses a state machine (`SEARCHING → COLLECTING_SHLOKA → COLLECTING_MEANING`) to segment raw HTML text into structured verse objects. It auto-detects whether the source is in Devanagari or IAST and generates the complementary script using `indic-transliteration`.

### Batch Processing Pipeline (`scripts/full_shloka_processing_pipeline.py`)

A standalone CLI pipeline that processes JSON files through:

1. Load from `data/processed/*.json`
2. For each shloka: generate breakdown → generate meaning → generate embedding
3. Store enriched document in MongoDB
4. Rate-limited with configurable delays between API calls

### Processed Data Corpus

| Scripture | File Size | Content |
|-----------|-----------|---------|
| Bhagavad Gita | 426 KB | Complete 18 chapters, 700 verses |
| Vishnu Sahasranama | 122 KB | 1000 names with translations |
| Shiv Mahimna Stotram | 60 KB | Pushpadanta's hymn to Shiva |
| Mahishasur Mardini Stotram | 31 KB | Devotional hymn to Durga |
| Rudrashtakam | 22 KB | Tulasidasa's hymn to Shiva |
| Shiv Tandav Stotram | 18 KB | Ravana's hymn to Shiva |
| Aaditya Hridayam | 17 KB | Solar hymn from Ramayana |
| Suryashtakam | 5 KB | Eight verses to Surya |

---

## Search Architecture

Search operates in two tiers, executed sequentially with an automatic fallback:

### Tier 1 — Source Search (Regex)

```
User query → MongoDB regex match on `source` field (case-insensitive)
```

Fast, exact-ish matching. Works well for queries like "Gita", "Vishnu", "Shiva".

### Tier 2 — Vector Search (RAG)

```
User query → gemini-embedding-001 → 3072-dim vector
           → MongoDB Atlas $vectorSearch (cosine similarity)
           → Top-K results with pagination
```

The `$vectorSearch` aggregation pipeline:

1. **numCandidates:** `(skip + limit) * 10` — ensures deep candidate pool
2. **limit:** `skip + limit` — fetches enough for pagination window
3. **$skip / $limit** — Applied post-search for pagination
4. **$project** — Excludes the large embedding array from results, includes `vectorSearchScore`

---

## Authentication and Authorization

### Frontend

- **ClerkProvider** wraps the entire React app, injecting authentication context
- **SignIn / SignUp** pages use Clerk's pre-built React components
- **UserButton** provides profile management and sign-out
- **ProtectedRoute** component redirects unauthenticated users to `/sign-in`
- **Bearer tokens** are attached to API requests via `useAuth().getToken()`

### Backend

- **Clerk JWKS verification** via `fastapi-clerk-auth` library
- **`clerk_auth` dependency** injected into protected routes using FastAPI's `Depends()`
- **User identity extraction** from JWT claims: `username` or `sub` field
- **Ownership enforcement** on delete: server-side comparison of `requesting_user` vs `added_by`

---

## Frontend Design Language

The UI follows a **modern-minimalist aesthetic with Vedic undertones**:

### Color Palette

| Token | Value | Usage |
|-------|-------|-------|
| `--bg-dark` | `#0f0a0a` | Page background |
| `--bg-gradient` | `#1f0d06 → #0a0402` | 135° gradient overlay |
| `--saffron-primary` | `#ff9933` | Primary accent (buttons, glows) |
| `--saffron-light` | `#ffb866` | Hover states, secondary accent |
| `--gold-accent` | `#ffd700` | Highlights, badges |
| `--red-deep` | `#8b0000` | Deep accent tones |
| `--text-primary` | `#f8f0e3` | Primary text (warm off-white) |
| `--text-muted` | `#c2b5a3` | Secondary text |

### Typography

- **Body:** Inter (400, 500, 600, 700) — clean, modern sans-serif
- **Headings:** Cinzel (400, 600, 700) — classical serif evoking ancient manuscripts

### Visual Effects

- **Glassmorphism panels** (`glass-panel`, `premium-glass`) with semi-transparent backgrounds
- **Saffron glow animations** (`pulseGlow`) on cards and interactive elements
- **Float animations** for badges and decorative elements
- **Staggered fade-in** on page load for sequential content reveal
- **"Om" particle effects** on the Learn page with animated dust particles
- **Corner ornaments** on verse display cards
- **Custom SVG Swastik icon** as the brand identity element

---

## Scripture Library

The platform currently hosts verses from the following scriptures:

| Scripture | Language | Tradition |
|-----------|----------|-----------|
| Bhagavad Gita | Sanskrit (Devanagari + IAST) | Vaishnavism / Universal |
| Vishnu Sahasranama Stotram | Sanskrit | Vaishnavism |
| Shiva Tandava Stotram | Sanskrit | Shaivism |
| Shiva Mahimna Stotram | Sanskrit | Shaivism |
| Mahishasur Mardini Stotram | Sanskrit | Shaktism |
| Rudrashtakam | Sanskrit | Shaivism |
| Suryashtakam | Sanskrit | Solar worship |
| Aaditya Hridayam | Sanskrit | Solar worship (Ramayana) |

Users can add shlokas from any scripture — the AI pipeline handles translation and analysis automatically.

---

## Getting Started

### Prerequisites

- **Node.js** 18+ and **npm**
- **Python** 3.10+
- **MongoDB Atlas** account with a cluster configured
- **Clerk** account for authentication
- **Google AI Studio** API key for Gemini access

### Backend Setup

```bash
# Navigate to the backend directory
cd Backend

# Create and activate a virtual environment
python -m venv venv
.\venv\Scripts\activate          # Windows
# source venv/bin/activate       # macOS / Linux

# Install dependencies
pip install -r requirements.txt

# Create .env file (see Environment Variables section)

# Start the development server
uvicorn app.main:app --reload
```

The API will be available at `http://localhost:8000`. Interactive docs at `http://localhost:8000/docs`.

### Frontend Setup

```bash
# Navigate to the frontend directory
cd Frontend

# Install dependencies
npm install

# Create .env file with your Clerk publishable key
# VITE_CLERK_PUBLISHABLE_KEY=pk_test_...

# Start the development server
npm run dev
```

The frontend will be available at `http://localhost:5173`.

### MongoDB Atlas Vector Search Index

To enable semantic search, create a vector search index named `vector_index` on the `shlokas` collection:

```json
{
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 3072,
      "similarity": "cosine"
    }
  ]
}
```

### Data Ingestion (Optional)

To populate the database with the included scripture data:

```bash
cd Backend
python scripts/full_shloka_processing_pipeline.py
```

> **Note:** This requires a valid Gemini API key and will make API calls for each shloka. The pipeline includes rate limiting (3-second delays) to respect API quotas.

---

## Environment Variables

### Backend (`Backend/.env`)

| Variable | Description |
|----------|-------------|
| `MONGODB_URL` | MongoDB Atlas connection string |
| `DB_NAME` | Database name (default: `Swadhyay`) |
| `GEMINI_API` | Google AI Studio API key |
| `CLERK_JWKS_URL` | Clerk JWKS endpoint for JWT verification |

### Frontend (`Frontend/.env`)

| Variable | Description |
|----------|-------------|
| `VITE_CLERK_PUBLISHABLE_KEY` | Clerk publishable key for frontend SDK |

---

## Roadmap

The following features are designed and partially scaffolded but not yet fully implemented:

- **Svara-Siddhi (Pronunciation Trainer)** — Voice recording via WebRTC, speech-to-text comparison using accuracy scoring, per-word pronunciation feedback
- **Text-to-Speech** — AI-generated audio playback of Sanskrit verses with syllable-level pacing
- **Redis Caching** — Response caching for frequently accessed shlokas and search results
- **Transliteration Toggle** — Real-time switching between Devanagari and IAST display modes in the UI (backend service is implemented)
- **Chat Session Management** — Full UI for managing multiple Jigyasa conversation threads
- **User Profile Dashboard** — Visual progress charts, streak tracking, and mastery badges
- **Mobile-First Responsive Design** — Full touch-optimized layouts for mobile practice sessions

---

<p align="center">
  <em>ॐ — Built with reverence for the ancient, and curiosity for the modern.</em>
</p>
