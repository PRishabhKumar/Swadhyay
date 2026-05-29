import React, { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useUser, useAuth } from "@clerk/clerk-react";
import { PlayCircle, Mic, ArrowLeft, Trash2 } from "lucide-react";
import baseUrl from "../../../env";
import "./styles/LearnStyle.css";

const OmBackground = () => (
  <div className="divine-aura-bg">
    <div className="orb orb-1"></div>
    <div className="orb orb-2"></div>
    <div className="orb orb-3"></div>
    <div className="static-om-watermark">ॐ</div>
  </div>
);

function Learn() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useUser();
  const { getToken } = useAuth();
  const currentUserId = user?.id || null;

  const [shloka, setShloka] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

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
      <>
        <OmBackground />
        <div className="learn-container center-content">
          <div className="sacred-loader"></div>
          <p className="loading-text">Awakening the scriptures...</p>
        </div>
      </>
    );
  }

  if (error || !shloka) {
    return (
      <>
        <OmBackground />
        <div className="learn-container center-content">
          <h2 className="error-text">Failed to load the shloka</h2>
          <p>{error}</p>
          <Link to="/library" className="back-link">
            <ArrowLeft size={16} /> Return to Library
          </Link>
        </div>
      </>
    );
  }

  return (
    <>
      <OmBackground />
      <div className="learn-container fade-in">
        <div className="content-wrapper">
        <div className="learn-header">
          <Link to="/library" className="back-link">
            <ArrowLeft size={16} /> <span className="back-text">Library</span>
          </Link>
          <div className="source-badge-wrapper">
            <span className="source-badge">
              {shloka.source.replace(/([A-Z])/g, " $1").trim()} - Adhyaya {shloka.chapter}, Verse {shloka.verse}
            </span>
            <div className="badge-glow"></div>
          </div>
          {currentUserId && shloka.added_by === currentUserId && (
            <button
              className={`learn-delete-btn ${isDeleting ? 'deleting' : ''}`}
              disabled={isDeleting}
              onClick={async () => {
                if (!window.confirm("Are you sure you wish to remove this verse from the library? This action cannot be undone.")) return;
                setIsDeleting(true);
                try {
                  const token = await getToken();
                  const response = await fetch(`${baseUrl}/shloka/${id}`, {
                    method: "DELETE",
                    headers: { "Authorization": `Bearer ${token}` }
                  });
                  if (response.ok) {
                    navigate("/library");
                  } else {
                    const err = await response.json().catch(() => ({}));
                    alert(err.detail || "Failed to delete shloka.");
                    setIsDeleting(false);
                  }
                } catch {
                  alert("Unable to reach the server.");
                  setIsDeleting(false);
                }
              }}
            >
              <Trash2 size={15} className="learn-delete-icon" />
              <span>{isDeleting ? 'Removing...' : 'Remove Verse'}</span>
            </button>
          )}
        </div>

        <main className="learn-main">
          {/* Main Verse Display */}
          <section className="verse-section">
            <div className="verse-card premium-glass">
              <div className="corner-ornament top-left"></div>
              <div className="corner-ornament top-right"></div>
              <div className="corner-ornament bottom-left"></div>
              <div className="corner-ornament bottom-right"></div>
              
              <div className="verse-content">
                <h1 className="sanskrit-text">{shloka.text.sanskrit}</h1>
                <div className="verse-divider"></div>
                <h2 className="english-text">{shloka.text.english}</h2>
              </div>
            </div>

            <div className="action-buttons">
              <div className="btn-wrapper">
                <button className="divine-btn listen-btn">
                  <span className="btn-content">
                    <PlayCircle size={22} className="btn-icon" />
                    <span className="btn-text">Listen</span>
                  </span>
                </button>
                <div className="dust-particles">
                  {[...Array(12)].map((_, i) => <span key={i} className={`om-dust dust-${i+1}`}>ॐ</span>)}
                </div>
              </div>
              <div className="btn-wrapper">
                <button className="divine-btn speak-btn">
                  <span className="btn-content">
                    <Mic size={22} className="btn-icon" />
                    <span className="btn-text">Speak</span>
                  </span>
                </button>
                <div className="dust-particles">
                  {[...Array(12)].map((_, i) => <span key={i} className={`om-dust dust-${i+1}`}>ॐ</span>)}
                </div>
              </div>
            </div>
          </section>

          {/* Breakdown Section */}
          {shloka.breakdown && shloka.breakdown.length > 0 && (
            <section className="breakdown-section premium-glass">
              <div className="section-title-wrapper">
                <h3 className="section-title">Word Breakdown</h3>
                <div className="title-underline"></div>
              </div>
              <div className="breakdown-list">
                {shloka.breakdown.map((part, idx) => (
                  <div key={idx} className="breakdown-part stagger-up" style={{ animationDelay: `${idx * 0.15}s` }}>
                    <div className="part-header">
                      <span className="part-sanskrit">{part.sanskrit_chunk}</span>
                      <span className="part-english">{part.english_chunk}</span>
                    </div>
                    <div className="word-meanings">
                      {part.word_meanings.map((wm, wIdx) => (
                        <div key={wIdx} className="word-meaning-card">
                          <span className="word">{wm.word}</span>
                          <span className="meaning-dot">•</span>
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
            <section className="meaning-section premium-glass stagger-up" style={{ animationDelay: '0.5s' }}>
              <div className="section-title-wrapper">
                <h3 className="section-title">Overall Meaning</h3>
                <div className="title-underline"></div>
              </div>
              <p className="overall-meaning-text">
                <span className="first-letter">{shloka.overall_meaning.charAt(0)}</span>
                {shloka.overall_meaning.slice(1)}
              </p>
            </section>
          )}
        </main>
      </div>
    </div>
    </>
  );
}

export default Learn;