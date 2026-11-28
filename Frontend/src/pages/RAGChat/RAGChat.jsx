import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth, useUser } from "@clerk/clerk-react";
import {
  BrainCircuit,
  Database,
  Loader2,
  MessageCircle,
  Plus,
  Send,
  Sparkles,
} from "lucide-react";

import baseUrl from "../../../env";
import VedicBookLoader from "./VedicBookLoader";
import ParchmentScroll from "./ParchmentScroll";
import "./RAGChat.css";

function createSessionId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `rag-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function RAGChat() {
  const { user, isLoaded } = useUser();
  const { getToken } = useAuth();
  const [sessionId, setSessionId] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [messages, setMessages] = useState([]);
  const [query, setQuery] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [error, setError] = useState("");
  const [turnMeta, setTurnMeta] = useState(null);
  const messagesEndRef = useRef(null);

  const storageKey = user?.id ? `swadhyay-rag-session-${user.id}` : null;

  const authorizedFetch = useCallback(
    async (url, options = {}) => {
      const token = await getToken();
      return fetch(url, {
        ...options,
        headers: {
          ...(options.headers || {}),
          Authorization: `Bearer ${token}`,
        },
      });
    },
    [getToken]
  );

  const loadSessions = useCallback(async () => {
    if (!user?.id) return;
    try {
      const response = await authorizedFetch(
        `${baseUrl}/chat/sessions?user_id=${encodeURIComponent(user.id)}`
      );
      if (response.ok) setSessions(await response.json());
    } catch (loadError) {
      console.warn("Could not load RAG sessions:", loadError);
    }
  }, [authorizedFetch, user?.id]);

  const loadHistory = useCallback(
    async (nextSessionId) => {
      if (!user?.id || !nextSessionId) return;
      setIsLoadingHistory(true);
      setError("");
      setTurnMeta(null);
      try {
        const response = await authorizedFetch(
          `${baseUrl}/chat/history/${encodeURIComponent(nextSessionId)}?user_id=${encodeURIComponent(user.id)}`
        );
        if (!response.ok) throw new Error("Could not load this conversation.");
        setMessages(await response.json());
      } catch (loadError) {
        setMessages([]);
        setError(loadError.message);
      } finally {
        setIsLoadingHistory(false);
      }
    },
    [authorizedFetch, user?.id]
  );

  useEffect(() => {
    if (!isLoaded || !user?.id || !storageKey) return;
    const activeSessionId = localStorage.getItem(storageKey) || createSessionId();
    localStorage.setItem(storageKey, activeSessionId);
    setSessionId(activeSessionId);
    loadHistory(activeSessionId);
    loadSessions();
  }, [isLoaded, loadHistory, loadSessions, storageKey, user?.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isSending]);

  const selectSession = (nextSessionId) => {
    if (!storageKey || nextSessionId === sessionId || isSending) return;
    localStorage.setItem(storageKey, nextSessionId);
    setSessionId(nextSessionId);
    loadHistory(nextSessionId);
  };

  const startNewChat = () => {
    if (!storageKey || isSending) return;
    const nextSessionId = createSessionId();
    localStorage.setItem(storageKey, nextSessionId);
    setSessionId(nextSessionId);
    setMessages([]);
    setQuery("");
    setError("");
    setTurnMeta(null);
  };

  const submitQuery = async (event) => {
    event?.preventDefault();
    const trimmedQuery = query.trim();
    if (!trimmedQuery || !user?.id || !sessionId || isSending) return;

    const optimisticMessage = {
      role: "User",
      content: trimmedQuery,
      timestamp: new Date().toISOString(),
    };
    setMessages((previous) => [...previous, optimisticMessage]);
    setQuery("");
    setError("");
    setTurnMeta(null);
    setIsSending(true);

    try {
      const response = await authorizedFetch(`${baseUrl}/chat/query`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: user.id,
          session_id: sessionId,
          query: trimmedQuery,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.detail || "The scripture assistant could not answer right now.");
      }

      setMessages((previous) => [
        ...previous,
        {
          role: "Assistant",
          content: result.response,
          referenced_shlokas: result.sources?.map((source) => source.id) || [],
          sources: result.sources || [],
          timestamp: new Date().toISOString(),
        },
      ]);
      setTurnMeta({
        retrievalPerformed: result.retrieval_performed,
        retrievedCount: result.retrieved_count,
        modelUsed: result.model_used,
        sources: result.sources || [],
      });
      loadSessions();
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setIsSending(false);
    }
  };

  if (!isLoaded) {
    return (
      <div className="rag-page rag-page-centered">
        <Loader2 className="rag-spinner" size={34} />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="rag-page rag-page-centered">
        <div className="rag-auth-card">
          <BrainCircuit size={42} />
          <h1>Jigyāsā</h1>
          <p>Sign in to begin your inquiry into the timeless wisdom of the scriptures.</p>
          <Link to="/sign-in" className="rag-primary-action">
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="rag-page">
      <div className="rag-ambient rag-ambient-one"></div>
      <div className="rag-ambient rag-ambient-two"></div>

      <aside className="rag-sidebar">
        <div className="rag-sidebar-heading">
          <div>
            <span className="rag-eyebrow">Conversations</span>
            <h2>Your Inquiries</h2>
          </div>
          <button className="rag-new-chat" onClick={startNewChat} title="New conversation">
            <Plus size={19} />
          </button>
        </div>

        <div className="rag-session-list">
          {sessions.length === 0 && (
            <p className="rag-empty-sessions">Your saved conversations will appear here.</p>
          )}
          {sessions.map((session) => (
            <button
              key={session.session_id}
              className={`rag-session-item ${session.session_id === sessionId ? "active" : ""}`}
              onClick={() => selectSession(session.session_id)}
            >
              <MessageCircle size={16} />
              <span>{session.title || "Scripture inquiry"}</span>
            </button>
          ))}
        </div>

        <div className="rag-sidebar-note">
          <Database size={16} />
          <span>Grounded in your Swadhyay scripture library</span>
        </div>
      </aside>

      <main className="rag-chat-shell">
        <div className="rag-chat-header">
          <div className="rag-guide-icon">
            <Sparkles size={22} />
          </div>
          <div className="rag-header-titles">
            <span className="rag-eyebrow">Vedic Wisdom Inquiry</span>
            <h1>Jigyāsā</h1>
            <p>Seek guidance, deeper meanings, and timeless revelations from the scriptures.</p>
          </div>
        </div>

        <section className="rag-messages" aria-live="polite">
          {isLoadingHistory ? (
            <div className="rag-loading-history">
              <Loader2 className="rag-spinner" /> Loading conversation…
            </div>
          ) : messages.length === 0 ? (
            <div className="rag-welcome-state">
              <div className="rag-welcome-symbol">ॐ</div>
              <h2>What would you like to understand?</h2>
              <p>Ask about duty, devotion, discipline, inner peace, or a teaching from the library.</p>
              <div className="rag-suggestions">
                {[
                  "What do the scriptures teach about acting without attachment?",
                  "Explain the relationship between discipline and inner peace.",
                  "Which verses can guide someone through self-doubt?",
                ].map((suggestion) => (
                  <button key={suggestion} onClick={() => setQuery(suggestion)}>
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message, index) => {
              const isAssistant = message.role === "Assistant";

              if (isAssistant) {
                return (
                  <article
                    key={`${message.timestamp || "msg"}-${index}`}
                    className="rag-message rag-message-assistant"
                  >
                    <div className="rag-message-avatar">ॐ</div>
                    <div className="rag-message-content rag-message-scroll-wrap">
                      <span className="rag-message-role">Jigyāsā • Scripture Revelation</span>
                      <ParchmentScroll
                        response={message.content}
                        sources={message.sources || (index === messages.length - 1 ? turnMeta?.sources : []) || []}
                        timestamp={message.timestamp}
                        defaultOpen={true}
                      />
                    </div>
                  </article>
                );
              }

              return (
                <article
                  key={`${message.timestamp || "msg"}-${index}`}
                  className="rag-message rag-message-user"
                >
                  <div className="rag-message-avatar">
                    {user.firstName?.[0] || "Y"}
                  </div>
                  <div className="rag-message-content">
                    <span className="rag-message-role">You</span>
                    <p>{message.content}</p>
                  </div>
                </article>
              );
            })
          )}

          {/* Side-positioned Vedic Book Loader while RAG pipeline runs */}
          {isSending && (
            <article className="rag-message rag-message-assistant rag-message-loading">
              <div className="rag-message-avatar">ॐ</div>
              <div className="rag-message-content">
                <span className="rag-message-role">Jigyāsā • Inquiring Scriptures</span>
                <VedicBookLoader />
              </div>
            </article>
          )}

          <div ref={messagesEndRef}></div>
        </section>

        {error && <div className="rag-error">{error}</div>}

        <div className="rag-composer-wrapper">
          <form className="rag-composer" onSubmit={submitQuery}>
            <textarea
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  submitQuery();
                }
              }}
              placeholder="Ask your spiritual inquiry (जिज्ञासा) about the scriptures…"
              rows={1}
              maxLength={4000}
              disabled={isSending}
            />
            <button
              type="submit"
              disabled={!query.trim() || isSending}
              aria-label="Send question"
            >
              {isSending ? <Loader2 className="rag-spinner" size={20} /> : <Send size={20} />}
            </button>
          </form>
          <p className="rag-disclaimer">
            Responses are grounded in retrieved library passages. Verify important interpretations with a trusted teacher.
          </p>
        </div>
      </main>
    </div>
  );
}

export default RAGChat;
