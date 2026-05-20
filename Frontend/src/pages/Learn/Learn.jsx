import React, { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { PlayCircle, Mic, ArrowLeft } from "lucide-react";
import baseUrl from "../../../env";
import "./styles/LearnStyle.css";

function Learn() {
  const { id } = useParams();
  const [shloka, setShloka] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchShloka = async () => {
      try {
        setLoading(true);
        const response = await fetch(`${baseUrl}/shloka/${id}`);
        if (!response.ok) {
          throw new Error("Failed to fetch shloka data");
        }
        const data = await response.json();
        setShloka(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchShloka();
  }, [id]);

  if (loading) {
    return (
      <div className="learn-container center-content">
        <div className="sacred-loader"></div>
        <p className="loading-text">Awakening the scriptures...</p>
      </div>
    );
  }

  if (error || !shloka) {
    return (
      <div className="learn-container center-content">
        <h2 className="error-text">Failed to load the shloka</h2>
        <p>{error}</p>
        <Link to="/library" className="back-link">
          <ArrowLeft size={16} /> Return to Library
        </Link>
      </div>
    );
  }

  return (
    <div className="learn-container fade-in">
      <div className="learn-header">
        <Link to="/library" className="back-link">
          <ArrowLeft size={16} /> Library
        </Link>
        <span className="source-badge">
          {shloka.source.replace(/([A-Z])/g, " $1").trim()} - Adhyaya {shloka.chapter}, Verse {shloka.verse}
        </span>
      </div>

      <main className="learn-main">
        {/* Main Verse Display */}
        <section className="verse-section">
          <div className="verse-card glass-panel">
            <div className="ornament top-ornament"></div>
            <h1 className="sanskrit-text">{shloka.text.sanskrit}</h1>
            <h2 className="english-text">{shloka.text.english}</h2>
            <div className="ornament bottom-ornament"></div>
          </div>

          <div className="action-buttons">
            <button className="sacred-btn listen-btn">
              <PlayCircle size={20} />
              <span>Listen</span>
            </button>
            <button className="sacred-btn speak-btn">
              <Mic size={20} />
              <span>Speak</span>
            </button>
          </div>
        </section>

        {/* Breakdown Section */}
        {shloka.breakdown && shloka.breakdown.length > 0 && (
          <section className="breakdown-section glass-panel">
            <h3 className="section-title">Word Breakdown</h3>
            <div className="breakdown-list">
              {shloka.breakdown.map((part, idx) => (
                <div key={idx} className="breakdown-part fade-in-up" style={{ animationDelay: `${idx * 0.1}s` }}>
                  <div className="part-header">
                    <span className="part-sanskrit">{part.sanskrit_chunk}</span>
                    <span className="part-english">{part.english_chunk}</span>
                  </div>
                  <div className="word-meanings">
                    {part.word_meanings.map((wm, wIdx) => (
                      <div key={wIdx} className="word-meaning-card">
                        <span className="word">{wm.word}</span>
                        <span className="meaning">{wm.meaning}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Overall Meaning Section */}
        {shloka.overall_meaning && (
          <section className="meaning-section glass-panel fade-in-up">
            <h3 className="section-title">Overall Meaning</h3>
            <p className="overall-meaning-text">{shloka.overall_meaning}</p>
          </section>
        )}
      </main>
    </div>
  );
}

export default Learn;