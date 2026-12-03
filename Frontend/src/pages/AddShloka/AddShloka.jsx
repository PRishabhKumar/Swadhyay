import { useState } from "react";
import { BookOpen, ScrollText, Hash, Send, CheckCircle, XCircle, RotateCcw, Loader } from "lucide-react";
import { useAuth } from "@clerk/clerk-react";
import "./styles/addShlokaStyles.css";
import baseUrl from "../../../env";

// The stages of the processing pipeline that appear in the loader
const PIPELINE_STAGES = [
  "Cleansing Sanskrit text...",
  "Generating English translation...",
  "Crafting philosophical meaning...",
  "Building word-by-word breakdown...",
  "Computing semantic vector embedding...",
  "Saving to the sacred library...",
];

function AddShloka() {
  const { getToken } = useAuth();
  const [sanskrit, setSanskrit] = useState("");
  const [source, setSource] = useState("");
  const [chapter, setChapter] = useState("");
  const [verse, setVerse] = useState("");

  const [status, setStatus] = useState("idle"); // idle | loading | success | error
  const [pipelineStage, setPipelineStage] = useState(0);
  const [result, setResult] = useState(null); // { id }
  const [errorMessage, setErrorMessage] = useState("");

  // Cycle through pipeline stage labels while loading
  const startStageAnimation = () => {
    let stageIndex = 0;
    const interval = setInterval(() => {
      stageIndex = (stageIndex + 1) % PIPELINE_STAGES.length;
      setPipelineStage(stageIndex);
    }, 3500);
    return interval;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!sanskrit.trim()) return;

    setStatus("loading");
    setPipelineStage(0);
    setResult(null);
    setErrorMessage("");

    const animInterval = startStageAnimation();

    try {
      const token = await getToken();
      const payload = {
        sanskrit: sanskrit.trim(),
        source: source.trim() || "User Added",
        chapter: parseInt(chapter) || 1,
        verse: parseInt(verse) || 1,
      };

      const response = await fetch(`${baseUrl}/shloka/add`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify(payload),
      });

      clearInterval(animInterval);

      if (response.ok) {
        const id = await response.json();
        setResult({ id });
        setStatus("success");
      } else {
        const err = await response.json().catch(() => ({}));
        setErrorMessage(err.detail || "The pipeline encountered an unexpected error.");
        setStatus("error");
      }
    } catch (err) {
      clearInterval(animInterval);
      setErrorMessage("Unable to reach the server. Please check your connection.");
      setStatus("error");
    }
  };

  const handleReset = () => {
    setSanskrit("");
    setSource("");
    setChapter("");
    setVerse("");
    setStatus("idle");
    setResult(null);
    setErrorMessage("");
    setPipelineStage(0);
  };

  return (
    <div className="add-shloka-container">
      {/* Background Ambience */}
      <div className="add-shloka-bg-glow" />
      <div className="add-shloka-bg-glow-2" />

      <main className="add-shloka-main">
        {/* Page Header */}
        <div className="add-shloka-header fade-in">
          <div className="add-shloka-header-icon">
            <ScrollText size={28} />
          </div>
          <div className="add-shloka-header-text">
            <h1>Contribute a Shloka</h1>
            <p className="add-shloka-subtitle">
              Offer a verse to the sacred library. Our AI pipeline will translate, analyse, and index it for all seekers.
            </p>
          </div>
        </div>

        {/* Divider with Om symbol */}
        <div className="add-shloka-divider fade-in">
          <span className="divider-line" />
          <span className="divider-symbol">ॐ</span>
          <span className="divider-line" />
        </div>

        {/* Main Card */}
        <div className="add-shloka-card glass-panel fade-in delay-1">

          {/* ── IDLE / FORM STATE ── */}
          {(status === "idle" || status === "loading") && (
            <form onSubmit={handleSubmit} className="add-shloka-form">
              {/* Sanskrit textarea */}
              <div className="form-group">
                <label className="form-label" htmlFor="sanskrit-input">
                  <BookOpen size={16} />
                  Sanskrit Verse <span className="required">*</span>
                </label>
                <textarea
                  id="sanskrit-input"
                  className="form-textarea"
                  placeholder="Paste the Sanskrit shloka here in Devanagari script…&#10;e.g. कर्मण्येवाधिकारस्ते मा फलेषु कदाचन।"
                  value={sanskrit}
                  onChange={(e) => setSanskrit(e.target.value)}
                  rows={5}
                  required
                  disabled={status === "loading"}
                />
              </div>

              {/* Metadata row */}
              <div className="form-meta-row">
                <div className="form-group">
                  <label className="form-label" htmlFor="source-input">
                    <ScrollText size={16} />
                    Scripture / Source
                  </label>
                  <input
                    id="source-input"
                    type="text"
                    className="form-input"
                    placeholder="e.g. Bhagavad Gita"
                    value={source}
                    onChange={(e) => setSource(e.target.value)}
                    disabled={status === "loading"}
                  />
                </div>
                <div className="form-group form-group-sm">
                  <label className="form-label" htmlFor="chapter-input">
                    <Hash size={16} />
                    Chapter
                  </label>
                  <input
                    id="chapter-input"
                    type="number"
                    min="1"
                    className="form-input"
                    placeholder="1"
                    value={chapter}
                    onChange={(e) => setChapter(e.target.value)}
                    disabled={status === "loading"}
                  />
                </div>
                <div className="form-group form-group-sm">
                  <label className="form-label" htmlFor="verse-input">
                    <Hash size={16} />
                    Verse
                  </label>
                  <input
                    id="verse-input"
                    type="number"
                    min="1"
                    className="form-input"
                    placeholder="1"
                    value={verse}
                    onChange={(e) => setVerse(e.target.value)}
                    disabled={status === "loading"}
                  />
                </div>
              </div>

              {/* Submit button / Pipeline Loader */}
              {status === "idle" ? (
                <button
                  id="submit-shloka-btn"
                  type="submit"
                  className="add-shloka-submit-btn"
                  disabled={!sanskrit.trim()}
                >
                  <ScrollText size={18} />
                  Begin AI Pipeline
                  <Send size={16} />
                </button>
              ) : (
                <div className="pipeline-loader">
                  <div className="pipeline-spinner-wrapper">
                    <div className="pipeline-spinner-ring" />
                    <div className="pipeline-spinner-ring ring-2" />
                    <span className="pipeline-om">ॐ</span>
                  </div>
                  <p className="pipeline-stage-label">{PIPELINE_STAGES[pipelineStage]}</p>
                  <p className="pipeline-note">
                    This may take up to a minute — Gemini is crafting the full breakdown.
                  </p>
                </div>
              )}
            </form>
          )}

          {/* ── SUCCESS STATE ── */}
          {status === "success" && result && (
            <div className="result-container result-success">
              <div className="result-icon-wrapper success">
                <CheckCircle size={48} />
              </div>
              <h2 className="result-title">Shloka Added Successfully</h2>
              <p className="result-description">
                The verse has been translated, analysed, and woven into the sacred library. It is now searchable by all seekers.
              </p>
              <div className="result-id-box">
                <span className="result-id-label">Shloka ID</span>
                <code className="result-id-value">{result.id}</code>
              </div>
              <div className="result-actions">
                <a
                  href={`/learn/${result.id}`}
                  className="add-shloka-submit-btn"
                  style={{ textDecoration: "none" }}
                >
                  <BookOpen size={18} />
                  Study This Shloka
                </a>
                <button onClick={handleReset} className="add-shloka-ghost-btn">
                  <RotateCcw size={16} />
                  Add Another
                </button>
              </div>
            </div>
          )}

          {/* ── ERROR STATE ── */}
          {status === "error" && (
            <div className="result-container result-error">
              <div className="result-icon-wrapper error">
                <XCircle size={48} />
              </div>
              <h2 className="result-title">Pipeline Failed</h2>
              <p className="result-description">{errorMessage}</p>
              <button onClick={handleReset} className="add-shloka-ghost-btn">
                <RotateCcw size={16} />
                Try Again
              </button>
            </div>
          )}
        </div>

        {/* Info Footer */}
        <div className="add-shloka-info fade-in delay-2">
          <div className="info-item">
            <CheckCircle size={14} className="info-icon" />
            <span>Gemini AI generates the full English translation</span>
          </div>
          <div className="info-item">
            <CheckCircle size={14} className="info-icon" />
            <span>Word-by-word padapatha breakdown is computed</span>
          </div>
          <div className="info-item">
            <CheckCircle size={14} className="info-icon" />
            <span>3072-dimensional semantic vector embedding is generated for search</span>
          </div>
        </div>
      </main>
    </div>
  );
}

export default AddShloka;