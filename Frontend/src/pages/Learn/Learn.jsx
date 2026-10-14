import React, { useState, useEffect, useRef, useCallback } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useUser, useAuth } from "@clerk/clerk-react";
import {
  PlayCircle, PauseCircle, Loader2, Mic, ArrowLeft,
  Volume2, VolumeX, RotateCcw, X
} from "lucide-react";
import AnimatedDeleteButton from "../../components/AnimatedDeleteButton/AnimatedDeleteButton";
import baseUrl from "../../../env";
import "./styles/LearnStyle.css";

function stripBrackets(text) {
  if (!text) return "";
  return text
    .replace(/\([^)]*\)/g, "")
    .replace(/\[[^\]]*\]/g, "")
    .replace(/\{[^}]*\}/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const OmBackground = () => (
  <div className="divine-aura-bg">
    <div className="orb orb-1"></div>
    <div className="orb orb-2"></div>
    <div className="orb orb-3"></div>
    <div className="static-om-watermark">&#x950;</div>
  </div>
);

function formatTime(secs) {
  if (!secs || isNaN(secs)) return "0:00";
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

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

  const [showAudioModal, setShowAudioModal] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isAudioLoading, setIsAudioLoading] = useState(false);
  const [activePartIndex, setActivePartIndex] = useState(-1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);

  const audioRef = useRef(null);
  const progressRef = useRef(null);
  const shlokaRef = useRef(null);
  shlokaRef.current = shloka;

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = "";
      }
    };
  }, []);

  const handleTimeUpdate = useCallback(() => {
    const audio = audioRef.current;
    const sk = shlokaRef.current;
    if (!audio || !audio.duration || !sk?.breakdown?.length) return;
    setCurrentTime(audio.currentTime);
    const percent = audio.currentTime / audio.duration;
    const index = Math.min(
      Math.floor(percent * sk.breakdown.length),
      sk.breakdown.length - 1
    );
    setActivePartIndex(index);
  }, []);

  const handleAudioLoaded = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    setDuration(audio.duration);
    setIsAudioLoading(false);
    audio.playbackRate = playbackRate;
    audio.play().catch((e) => {
      console.error("Playback prevented:", e);
      setIsPlaying(false);
    });
    setIsPlaying(true);
  }, [playbackRate]);

  const handleAudioEnded = useCallback(() => {
    setIsPlaying(false);
    setActivePartIndex(-1);
    setCurrentTime(0);
  }, []);

  const handleOpenModal = async () => {
    setShowAudioModal(true);
    setIsAudioLoading(true);

    try {
      const response = await fetch(`${baseUrl}/voice/listen/${id}`);
      if (!response.ok) throw new Error("Failed to fetch audio url");
      const data = await response.json();
      if (audioRef.current) {
        audioRef.current.src = data.audio_url;
      }
    } catch (e) {
      console.error(e);
      setIsAudioLoading(false);
    }
  };

  const handleCloseModal = () => {
    if (audioRef.current) audioRef.current.pause();
    setIsPlaying(false);
    setShowAudioModal(false);
    setActivePartIndex(-1);
  };

  const handlePlayPause = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.play().catch(console.error);
      setIsPlaying(true);
    }
  };

  const handleRestart = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = 0;
    audio.play().catch(console.error);
    setIsPlaying(true);
  };

  const handleProgressClick = (e) => {
    const audio = audioRef.current;
    const bar = progressRef.current;
    if (!audio || !bar || !audio.duration) return;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    audio.currentTime = ratio * audio.duration;
  };

  const handleVolumeChange = (e) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    if (audioRef.current) audioRef.current.volume = val;
    setIsMuted(val === 0);
  };

  const handleMuteToggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    const next = !isMuted;
    setIsMuted(next);
    audio.muted = next;
  };

  const handleSpeedChange = (e) => {
    const val = parseFloat(e.target.value);
    setPlaybackRate(val);
    if (audioRef.current) {
      audioRef.current.playbackRate = val;
    }
  };

  useEffect(() => {
    const fetchShloka = async () => {
      try {
        setLoading(true);
        const response = await fetch(`${baseUrl}/shloka/${id}`);
        if (!response.ok) throw new Error("Failed to fetch shloka data");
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

  const progressPercent = duration ? (currentTime / duration) * 100 : 0;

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
              <AnimatedDeleteButton
                isDeleting={isDeleting}
                onClick={async (e) => {
                  e.preventDefault();
                  if (!window.confirm("Are you sure you wish to remove this verse from the library? This action cannot be undone.")) return;
                  setIsDeleting(true);
                  try {
                    const token = await getToken();
                    const response = await fetch(`${baseUrl}/shloka/${id}`, {
                      method: "DELETE",
                      headers: { Authorization: `Bearer ${token}` },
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
              />
            )}
          </div>

          <main className="learn-main">
            <section className="verse-section">
              <div className="verse-card premium-glass">
                <div className="corner-ornament top-left"></div>
                <div className="corner-ornament top-right"></div>
                <div className="corner-ornament bottom-left"></div>
                <div className="corner-ornament bottom-right"></div>
                <div className="verse-content">
                  <h1 className="sanskrit-text">{stripBrackets(shloka.text.sanskrit)}</h1>
                  <div className="verse-divider"></div>
                  <h2 className="english-text">{shloka.text.english}</h2>
                </div>
              </div>

              <div className="action-buttons">
                <div className="btn-wrapper">
                  <button className="divine-btn listen-btn" onClick={handleOpenModal}>
                    <span className="btn-content">
                      <PlayCircle size={22} className="btn-icon" />
                      <span className="btn-text">Listen</span>
                    </span>
                  </button>
                  <div className="dust-particles">
                    {[...Array(12)].map((_, i) => (
                      <span key={i} className={`om-dust dust-${i + 1}`}>&#x950;</span>
                    ))}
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
                    {[...Array(12)].map((_, i) => (
                      <span key={i} className={`om-dust dust-${i + 1}`}>&#x950;</span>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {shloka.breakdown && shloka.breakdown.length > 0 && (
              <section className="breakdown-section premium-glass">
                <div className="section-title-wrapper">
                  <h3 className="section-title">Word Breakdown</h3>
                  <div className="title-underline"></div>
                </div>
                <div className="breakdown-list">
                  {shloka.breakdown.map((part, idx) => (
                    <div
                      key={idx}
                      className={`breakdown-part ${activePartIndex === idx ? "highlight-active" : ""}`}
                    >
                      <div className="part-header">
                        <span className="part-sanskrit">{stripBrackets(part.sanskrit_chunk)}</span>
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

            {shloka.overall_meaning && (
              <section className="meaning-section premium-glass stagger-up" style={{ animationDelay: "0.5s" }}>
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

      {showAudioModal && (
        <div className="audio-modal-overlay" onClick={(e) => e.target === e.currentTarget && handleCloseModal()}>
          <div className="audio-modal-glass">
            <audio
              ref={audioRef}
              onTimeUpdate={handleTimeUpdate}
              onLoadedData={handleAudioLoaded}
              onEnded={handleAudioEnded}
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
            />

            <button className="modal-close-btn" onClick={handleCloseModal}>
              <X size={20} />
            </button>

            <div className="modal-header">
              <div className="modal-om">&#x950;</div>
              <h3 className="modal-title">Now Playing</h3>
              <p className="modal-subtitle">
                {shloka.source.replace(/([A-Z])/g, " $1").trim()} &middot; Ch {shloka.chapter}, Verse {shloka.verse}
              </p>
            </div>

            <div className={`vinyl-wrapper ${isPlaying ? "spinning" : ""}`}>
              <div className="vinyl-disc">
                <div className="vinyl-label">&#x950;</div>
              </div>
              {isPlaying && <div className="vinyl-glow-ring"></div>}
            </div>

            {isAudioLoading && (
              <div className="modal-loading">
                <Loader2 size={28} className="spin" />
                <span>Awakening the voice...</span>
              </div>
            )}

            <div className="modal-progress-section">
              <div className="progress-bar-track" ref={progressRef} onClick={handleProgressClick}>
                <div className="progress-bar-fill" style={{ width: `${progressPercent}%` }}></div>
                <div className="progress-bar-thumb" style={{ left: `${progressPercent}%` }}></div>
              </div>
              <div className="progress-times">
                <span>{formatTime(currentTime)}</span>
                <span>{formatTime(duration)}</span>
              </div>
            </div>

            <div className="modal-controls">
              <button className="ctrl-btn secondary-ctrl" onClick={handleRestart} title="Restart">
                <RotateCcw size={20} />
              </button>
              <button className="ctrl-btn primary-ctrl" onClick={handlePlayPause} disabled={isAudioLoading}>
                {isPlaying ? <PauseCircle size={44} /> : <PlayCircle size={44} />}
              </button>
              <button className="ctrl-btn secondary-ctrl" onClick={handleMuteToggle} title="Mute">
                {isMuted ? <VolumeX size={20} /> : <Volume2 size={20} />}
              </button>
              <div className="speed-control-wrapper">
                <button className="ctrl-btn secondary-ctrl speed-ctrl" title="Playback Speed">
                  {playbackRate}x
                </button>
                <div className="speed-slider-container">
                  <input
                    type="range"
                    min="0.25"
                    max="2"
                    step="0.25"
                    value={playbackRate}
                    onChange={handleSpeedChange}
                    className="speed-slider"
                    title={`Speed: ${playbackRate}x`}
                  />
                </div>
              </div>
            </div>

            <div className="modal-volume">
              <VolumeX size={14} className="volume-icon" />
              <input
                type="range" min="0" max="1" step="0.05"
                value={isMuted ? 0 : volume}
                onChange={handleVolumeChange}
                className="volume-slider"
              />
              <Volume2 size={14} className="volume-icon" />
            </div>

            {activePartIndex >= 0 && shloka.breakdown?.[activePartIndex] && (
              <div className="modal-active-chunk">
                <span className="chunk-sanskrit">
                  {stripBrackets(shloka.breakdown[activePartIndex].sanskrit_chunk)}
                </span>
                <span className="chunk-english">
                  {shloka.breakdown[activePartIndex].english_chunk}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export default Learn;
