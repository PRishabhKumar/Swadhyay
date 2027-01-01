import pytest

import asyncio
from unittest.mock import AsyncMock, patch

from app.services.llm_service import (
    ModelOverloadedError,
    classify_route_with_cloudflare,
    decide_retrieval_action,
    generate_text_with_fallback,
    is_high_demand_error,
    local_route_precheck,
)


@pytest.mark.parametrize(
    "query",
    [
        "who are you and what can you do for me ??",
        "Who are you?",
        "What can you do?",
        "Hi",
        "Hello!",
        "Namaste",
        "Good morning",
        "how are you doing?",
        "Thanks a lot!",
        "dhanyavad",
        "ok, got it",
        "bye",
        "help",
        "what is swadhyay?",
        "who created you?",
    ],
)
def test_local_precheck_direct_queries(query):
    assert local_route_precheck(query) == "DIRECT"


@pytest.mark.parametrize(
    "query",
    [
        "What is the meaning of karma in the Bhagavad Gita?",
        "Explain chapter 2 verse 47",
        "Namaste, explain dharma to me",
        "Thanks for explaining that verse!",
        "Tell me about Lord Shiva",
        "What scriptures are in your library?",
        "What is life?",
        "Tell me more about that",
    ],
)
def test_local_precheck_defers_ambiguous_or_scripture_queries(query):
    assert local_route_precheck(query) is None


def test_decide_retrieval_action_skips_api_on_direct():
    with patch("app.services.llm_service.classify_route_with_cloudflare", new=AsyncMock()) as mock_cf:
        route = asyncio.run(
            decide_retrieval_action(
                "who are you and what can you do for me ??",
                context_documents=[],
                history=[],
            )
        )
    assert route == "DIRECT"
    mock_cf.assert_not_awaited()


def test_decide_retrieval_action_uses_cloudflare_result():
    with patch(
        "app.services.llm_service.classify_route_with_cloudflare",
        new=AsyncMock(return_value="DIRECT"),
    ) as mock_cf:
        route = asyncio.run(
            decide_retrieval_action(
                "I feel stressed about my exams today",
                context_documents=[],
                history=[],
            )
        )
    assert route == "DIRECT"
    mock_cf.assert_awaited_once()


def test_decide_retrieval_action_falls_back_to_retrieve_without_cache():
    with patch(
        "app.services.llm_service.classify_route_with_cloudflare",
        new=AsyncMock(return_value=None),
    ):
        route = asyncio.run(
            decide_retrieval_action(
                "What is life?",
                context_documents=[],
                history=[],
            )
        )
    assert route == "RETRIEVE"


def test_decide_retrieval_action_falls_back_to_existing_router_with_cache():
    with (
        patch(
            "app.services.llm_service.classify_route_with_cloudflare",
            new=AsyncMock(return_value=None),
        ),
        patch(
            "app.services.llm_service.should_retrieve_more_context",
            new=AsyncMock(return_value=False),
        ) as mock_fallback,
    ):
        route = asyncio.run(
            decide_retrieval_action(
                "Explain that more simply",
                context_documents=[{"source": "Bhagavad Gita", "chapter": 2, "verse": 47, "chunks": ["karma"]}],
                history=[],
            )
        )
    assert route == "REUSE"
    mock_fallback.assert_awaited_once()


def test_cloudflare_reuse_without_cache_becomes_retrieve():
    class FakeResponse:
        def raise_for_status(self):
            return None

        def json(self):
            return {"result": {"response": "REUSE"}}

    class FakeClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def post(self, *args, **kwargs):
            return FakeResponse()

    with (
        patch.dict(
            "os.environ",
            {"CLOUDFLARE_ACCOUNT_ID": "acct", "CLOUDFLARE_API_TOKEN": "tok"},
        ),
        patch("app.services.llm_service.httpx.AsyncClient", FakeClient),
    ):
        decision = asyncio.run(
            classify_route_with_cloudflare("Explain that", context_documents=[], history=[])
        )
    assert decision == "RETRIEVE"


def test_high_demand_error_raises_model_overloaded():
    err = Exception(
        "503 UNAVAILABLE. {'error': {'code': 503, 'message': "
        "'This model is currently experiencing high demand.', 'status': 'UNAVAILABLE'}}"
    )
    assert is_high_demand_error(err) is True

    with patch("app.services.llm_service.asyncio.to_thread", new=AsyncMock(side_effect=err)):
        try:
            asyncio.run(generate_text_with_fallback("hi", None, "test"))
            assert False, "Expected ModelOverloadedError"
        except ModelOverloadedError as overloaded:
            assert "high demand" in str(overloaded).lower()
            assert "not an issue with swadhyay" in str(overloaded).lower()
