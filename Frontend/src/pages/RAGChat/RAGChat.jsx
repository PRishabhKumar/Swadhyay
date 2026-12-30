import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth, useUser } from "@clerk/clerk-react";
import {
  BrainCircuit,
  Check,
  Database,
  Loader2,
  Menu,
  MessageCircle,
  Pencil,
  Plus,
  Send,
  Trash2,
  X,
} from "lucide-react";

import baseUrl from "../../../env";
import DiyaIcon from "../../components/DiyaIcon";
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
  const location = useLocation();
  const [sessionId, setSessionId] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [messages, setMessages] = useState([]);
  const [query, setQuery] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [error, setError] = useState("");
  const [turnMeta, setTurnMeta] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const messagesContainerRef = useRef(null);

  // States for renaming and deleting chats
  const [editingSessionId, setEditingSessionId] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [isSavingRename, setIsSavingRename] = useState(false);
  const [deletingSessionId, setDeletingSessionId] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const renameInputRef = useRef(null);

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

  // Focus and select rename input when editing starts
  useEffect(() => {
    if (editingSessionId && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [editingSessionId]);

  // Always initialize on the fresh "new chat" screen when opening Jigyasa
  useEffect(() => {
    if (!isLoaded || !user?.id) return;
    try {
      localStorage.removeItem(`swadhyay-rag-session-${user.id}`);
    } catch {
      // Ignore storage access errors
    }
    const freshSessionId = createSessionId();
    setSessionId(freshSessionId);
    setMessages([]);
    setQuery("");
    setError("");
    setTurnMeta(null);
    setEditingSessionId(null);
    setDeletingSessionId(null);
    loadSessions();
  }, [isLoaded, loadSessions, user?.id, location.key]);

  useEffect(() => {
    if (messages.length === 0 && !isSending) return;
    const container = messagesContainerRef.current;
    if (!container) return;
    container.scrollTo({
      top: container.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, isSending]);

  const selectSession = (nextSessionId) => {
    if (nextSessionId === sessionId || isSending) return;
    setEditingSessionId(null);
    setDeletingSessionId(null);
    setSessionId(nextSessionId);
    loadHistory(nextSessionId);
  };

  const startNewChat = () => {
    if (isSending) return;
    const nextSessionId = createSessionId();
    setSessionId(nextSessionId);
    setMessages([]);
    setQuery("");
    setError("");
    setTurnMeta(null);
    setEditingSessionId(null);
    setDeletingSessionId(null);
  };

  const startRenaming = (session, event) => {
    event?.stopPropagation();
    setDeletingSessionId(null);
    setEditingSessionId(session.session_id);
    setEditTitle(session.title || "Scripture inquiry");
  };

  const cancelRenaming = (event) => {
    event?.stopPropagation();
    setEditingSessionId(null);
    setEditTitle("");
  };

  const handleRenameSubmit = async (event, targetSessionId) => {
    event?.preventDefault();
    event?.stopPropagation();
    const trimmed = editTitle.trim();
    if (!trimmed || !user?.id || !targetSessionId || isSavingRename) return;

    setIsSavingRename(true);
    try {
      const response = await authorizedFetch(
        `${baseUrl}/chat/sessions/${encodeURIComponent(targetSessionId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            user_id: user.id,
            title: trimmed,
          }),
        }
      );

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.detail || "Failed to rename chat.");
      }

      setSessions((prev) =>
        prev.map((s) => (s.session_id === targetSessionId ? { ...s, title: trimmed } : s))
      );
      setEditingSessionId(null);
      setEditTitle("");
    } catch (err) {
      console.error("Error renaming chat:", err);
      setError(err.message || "Could not rename conversation.");
    } finally {
      setIsSavingRename(false);
    }
  };

  const promptDelete = (targetSessionId, event) => {
    event?.stopPropagation();
    setEditingSessionId(null);
    setDeletingSessionId(targetSessionId);
  };

  const cancelDelete = (event) => {
    event?.stopPropagation();
    setDeletingSessionId(null);
  };

  const handleDeleteSession = async (targetSessionId, event) => {
    event?.stopPropagation();
    if (!user?.id || !targetSessionId || isDeleting) return;

    setIsDeleting(true);
    try {
      const response = await authorizedFetch(
        `${baseUrl}/chat/sessions/${encodeURIComponent(targetSessionId)}?user_id=${encodeURIComponent(user.id)}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.detail || "Failed to delete chat.");
      }

      setSessions((prev) => prev.filter((s) => s.session_id !== targetSessionId));
      setDeletingSessionId(null);

      // If the deleted session was the currently opened one, reset to new chat screen
      if (sessionId === targetSessionId) {
        startNewChat();
      }
    } catch (err) {
      console.error("Error deleting chat:", err);
      setError(err.message || "Could not delete conversation.");
    } finally {
      setIsDeleting(false);
    }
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

      {sidebarOpen && (
        <div
          className="rag-sidebar-backdrop"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside className={`rag-sidebar ${sidebarOpen ? "is-open" : ""}`}>
        <div className="rag-sidebar-heading">
          <div>
            <span className="rag-eyebrow">Conversations</span>
            <h2>Your Inquiries</h2>
          </div>
          <div className="rag-sidebar-heading-actions">
            <button
              className="rag-new-chat"
              onClick={() => {
                startNewChat();
                setSidebarOpen(false);
              }}
              title="New conversation"
            >
              <Plus size={19} />
            </button>
            <button
              type="button"
              className="rag-sidebar-close"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close conversations"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="rag-session-list">
          {sessions.length === 0 && (
            <p className="rag-empty-sessions">Your saved conversations will appear here.</p>
          )}
          {sessions.map((session) => {
            const isCurrent = session.session_id === sessionId;
            const isEditing = editingSessionId === session.session_id;
            const isConfirmingDelete = deletingSessionId === session.session_id;

            return (
              <div
                key={session.session_id}
                className={`rag-session-item ${isCurrent ? "active" : ""} ${isEditing ? "editing" : ""}`}
                onClick={() => {
                  if (!isEditing && !isConfirmingDelete) {
                    selectSession(session.session_id);
                    setSidebarOpen(false);
                  }
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !isEditing && !isConfirmingDelete) {
                    selectSession(session.session_id);
                  }
                }}
              >
                {isEditing ? (
                  <form
                    className="rag-session-rename-form"
                    onSubmit={(e) => handleRenameSubmit(e, session.session_id)}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      ref={renameInputRef}
                      type="text"
                      className="rag-session-rename-input"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") cancelRenaming(e);
                      }}
                      maxLength={80}
                      disabled={isSavingRename}
                    />
                    <div className="rag-session-action-group">
                      <button
                        type="submit"
                        className="rag-item-action-btn rag-action-save"
                        title="Save title"
                        disabled={isSavingRename || !editTitle.trim()}
                      >
                        <Check size={14} />
                      </button>
                      <button
                        type="button"
                        className="rag-item-action-btn rag-action-cancel"
                        title="Cancel"
                        onClick={cancelRenaming}
                        disabled={isSavingRename}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </form>
                ) : isConfirmingDelete ? (
                  <div
                    className="rag-session-delete-prompt"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="rag-delete-label">Delete inquiry?</span>
                    <div className="rag-session-action-group">
                      <button
                        type="button"
                        className="rag-item-action-btn rag-action-delete-confirm"
                        title="Confirm delete"
                        onClick={(e) => handleDeleteSession(session.session_id, e)}
                        disabled={isDeleting}
                      >
                        <Check size={14} />
                      </button>
                      <button
                        type="button"
                        className="rag-item-action-btn rag-action-cancel"
                        title="Cancel"
                        onClick={cancelDelete}
                        disabled={isDeleting}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <MessageCircle size={16} className="rag-session-icon" />
                    <span className="rag-session-text" title={session.title || "Scripture inquiry"}>
                      {session.title || "Scripture inquiry"}
                    </span>
                    <div className="rag-session-action-group">
                      <button
                        type="button"
                        className="rag-item-action-btn rag-action-rename"
                        title="Rename inquiry"
                        onClick={(e) => startRenaming(session, e)}
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        className="rag-item-action-btn rag-action-delete"
                        title="Delete inquiry"
                        onClick={(e) => promptDelete(session.session_id, e)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>

        <div className="rag-sidebar-note">
          <Database size={16} />
          <span>Grounded in your Swadhyay scripture library</span>
        </div>
      </aside>

      <main className="rag-chat-shell">
        <div className="rag-chat-header">
          <button
            type="button"
            className="rag-sidebar-toggle"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open conversations"
          >
            <Menu size={20} />
          </button>
          <div className="rag-guide-icon">
            <DiyaIcon size={22} />
          </div>
          <div className="rag-header-titles">
            <span className="rag-eyebrow">Vedic Wisdom Inquiry</span>
            <h1>Jigyāsā</h1>
            <p>Seek guidance, deeper meanings, and timeless revelations from the scriptures.</p>
          </div>
        </div>

        <section className="rag-messages" ref={messagesContainerRef} aria-live="polite">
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
