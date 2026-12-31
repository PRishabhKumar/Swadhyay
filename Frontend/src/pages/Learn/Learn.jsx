import React, { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useUser, useAuth } from "@clerk/clerk-react";
import {
  PlayCircle, PauseCircle, Loader2, Mic, ArrowLeft,
  Volume2, VolumeX, RotateCcw, X, Square, Sparkles, CheckCircle2,
  AlertCircle, RefreshCw, Award
} from "lucide-react";
import AnimatedDeleteButton from "../../components/AnimatedDeleteButton/AnimatedDeleteButton";
import baseUrl from "../../../env";
import { getSelectedLanguage, getLocalizedShlokaContent } from "../../utils/language";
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

  const [selectedLang] = useState(getSelectedLanguage);

  // Listen (TTS) Modal States
  const [showAudioModal, setShowAudioModal] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isAudioLoading, setIsAudioLoading] = useState(false);
  const [activePartIndex, setActivePartIndex] = useState(-1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);

  // Speak (Pronunciation Assessment) States
  const [showChantModal, setShowChantModal] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [assessmentResult, setAssessmentResult] = useState(null);
  const [assessmentError, setAssessmentError] = useState(null);
  const [assessmentErrorTitle, setAssessmentErrorTitle] = useState("Microphone Error");
  const [selectedWordIndex, setSelectedWordIndex] = useState(null);

  const audioRef = useRef(null);
  const progressRef = useRef(null);
  const shlokaRef = useRef(null);
  shlokaRef.current = shloka;

  // MediaRecorder Refs
  const mediaRecorderRef = useRef(null);
  const audioStreamRef = useRef(null);
  const audioChunksRef = useRef([]);
  const timerIntervalRef = useRef(null);
  const resultsRef = useRef(null);

  // Lock background scroll while Listen or Speak modal is open
  useEffect(() => {
    if (!showAudioModal && !showChantModal) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [showAudioModal, showChantModal]);

  // Cleanup on unmount
  useEffect(() => {
    const audio = audioRef.current;
    return () => {
      if (audio) {
        audio.pause();
        audio.src = "";
      }
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
      }
      if (audioStreamRef.current) {
        audioStreamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  // --- Listen Handlers ---
  const handleTimeUpdate = useCallback(() => {
    const audio = audioRef.current;
    const sk = shlokaRef.current;
    const { breakdown: activeList } = getLocalizedShlokaContent(sk, selectedLang);
    if (!audio || !audio.duration || !activeList?.length) return;
    setCurrentTime(audio.currentTime);
    const percent = audio.currentTime / audio.duration;
    const index = Math.min(
      Math.floor(percent * activeList.length),
      activeList.length - 1
    );
    setActivePartIndex(index);
  }, [selectedLang]);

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
      const token = await getToken();
      const response = await fetch(`${baseUrl}/voice/listen/${id}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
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

  // --- Speak (Chanting & Evaluation) Handlers ---
  const handleOpenChantStudio = async () => {
    setAssessmentError(null);
    setAssessmentErrorTitle("Microphone Error");
    setShowChantModal(true);
    setRecordingSeconds(0);
    setIsAnalyzing(false);

    const token = await getToken().catch(() => null);
    if (!token) {
      setAssessmentErrorTitle("Sign In Required");
      setAssessmentError("Please sign in to record and evaluate your chanting.");
      setIsRecording(false);
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setAssessmentErrorTitle("Microphone Unavailable");
      setAssessmentError(
        "Microphone recording is not supported in this browser or requires a secure (HTTPS) connection."
      );
      setIsRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioStreamRef.current = stream;

      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : (MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "");

      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || "audio/webm"
        });
        submitChantingAudio(audioBlob);
      };

      recorder.start(200);
      mediaRecorderRef.current = recorder;
      setIsRecording(true);

      timerIntervalRef.current = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      console.error("Microphone access error:", err);
      setAssessmentErrorTitle("Microphone Error");
      if (err?.name === "NotFoundError" || err?.name === "DevicesNotFoundError") {
        setAssessmentError(
          "No microphone was found on your device. Please connect a microphone and try again."
        );
      } else if (err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError") {
        setAssessmentError(
          "Microphone permission was denied. Please allow microphone access in your browser settings to practice chanting."
        );
      } else {
        setAssessmentError(
          "Could not access your microphone. Please check your browser permissions and audio device."
        );
      }
      setIsRecording(false);
    }
  };

  const handleStopRecording = () => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }

    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }

    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((track) => track.stop());
      audioStreamRef.current = null;
    }
  };

  const handleCancelRecording = () => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }

    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.onstop = null;
      if (mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
      mediaRecorderRef.current = null;
    }

    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((track) => track.stop());
      audioStreamRef.current = null;
    }

    setIsRecording(false);
    setIsAnalyzing(false);
    setShowChantModal(false);
    setRecordingSeconds(0);
  };

  const submitChantingAudio = async (blob) => {
    setIsAnalyzing(true);
    setAssessmentError(null);

    try {
      const token = await getToken();
      if (!token) {
        setAssessmentErrorTitle("Sign In Required");
        throw new Error("Please sign in to evaluate your pronunciation.");
      }

      const formData = new FormData();
      formData.append("audio", blob, "chanting.webm");
      formData.append("shloka_id", id);

      const response = await fetch(`${baseUrl}/voice/assess`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`
        },
        body: formData
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        setAssessmentErrorTitle(
          response.status === 401 || response.status === 403
            ? "Authentication Error"
            : "Evaluation Error"
        );
        throw new Error(errData.detail || "Pronunciation evaluation failed on server.");
      }

      const result = await response.json();
      setAssessmentResult(result);
      setShowChantModal(false);
      setSelectedWordIndex(null);

      // Auto-sync with User Progress API if authenticated
      if (currentUserId && result.overall_accuracy !== undefined) {
        try {
          const token = await getToken();
          const progressResponse = await fetch(`${baseUrl}/progress/update`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
              user_id: currentUserId,
              shloka_id: id,
              part_index: 0,
              accuracy: Math.round(result.overall_accuracy)
            })
          });
          if (!progressResponse.ok) {
            const progressError = await progressResponse.json().catch(() => ({}));
            throw new Error(progressError.detail || "Could not save recitation progress.");
          }
        } catch (syncErr) {
          console.warn("Could not sync user progress score:", syncErr);
        }
      }

      // Smooth scroll to results HUD
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 250);

    } catch (err) {
      console.error("Evaluation error:", err);
      setAssessmentError(err.message || "Failed to process audio recording.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  useEffect(() => {
    const fetchShloka = async () => {
      try {
        setLoading(true);
        const token = await getToken();
        const response = await fetch(`${baseUrl}/shloka/${id}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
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
  }, [id, getToken]);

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
  const radius = 45;
  const circumference = 2 * Math.PI * radius;
  const accuracyScore = assessmentResult ? assessmentResult.overall_accuracy : 0;
  const strokeOffset = circumference - (accuracyScore / 100) * circumference;

  const selectedEvaluation = selectedWordIndex !== null && assessmentResult?.evaluations
    ? assessmentResult.evaluations[selectedWordIndex]
    : null;

  const {
    breakdown: activeBreakdown,
    overallMeaning: activeOverallMeaning,
    verseSubtitle,
  } = getLocalizedShlokaContent(shloka, selectedLang);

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
                  <h2 className="english-text">{verseSubtitle}</h2>
                </div>
              </div>

              <div className="action-buttons">
                {/* Listen (TTS) Button */}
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

                {/* Speak (Chanting Evaluation) Button */}
                <div className="btn-wrapper">
                  <button
                    className="divine-btn speak-btn"
                    onClick={handleOpenChantStudio}
                  >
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

            {/* Vedic Pronunciation Assessment Results HUD */}
            {assessmentResult && (
              <section
                className="premium-glass fade-in"
                style={{ marginTop: "24px", padding: "28px", scrollMarginTop: "90px" }}
                ref={resultsRef}
              >
                <div className="vedic-assessment-hud">
                  {/* Top Score Panel */}
                  <div className="hud-score-panel">
                    <div className="circular-gauge-wrapper">
                      <svg className="circular-gauge-svg" viewBox="0 0 100 100">
                        <circle
                          className="gauge-bg-circle"
                          cx="50"
                          cy="50"
                          r={radius}
                        />
                        <circle
                          className={`gauge-progress-circle ${accuracyScore >= 85
                              ? "status-mastered"
                              : accuracyScore >= 60
                                ? "status-developing"
                                : "status-practice"
                            }`}
                          cx="50"
                          cy="50"
                          r={radius}
                          strokeDasharray={circumference}
                          strokeDashoffset={strokeOffset}
                        />
                      </svg>
                      <div className="gauge-center-text">
                        <span className="gauge-percent">{Math.round(accuracyScore)}%</span>
                        <span className="gauge-label">Accuracy</span>
                      </div>
                    </div>

                    <div className="hud-verdict-info">
                      <div className={`verdict-badge ${accuracyScore >= 85
                          ? "badge-mastered"
                          : accuracyScore >= 60
                            ? "badge-developing"
                            : "badge-practice"
                        }`}>
                        <Award size={14} />
                        <span>
                          {accuracyScore >= 85
                            ? "Shuddha • Pure Chanting"
                            : accuracyScore >= 60
                              ? "Madhyama • Minor Corrections"
                              : "Abhyasa • Keep Practicing"}
                        </span>
                      </div>
                      <h4 className="verdict-title">
                        {accuracyScore >= 85
                          ? "Divine Phonetic Harmony"
                          : accuracyScore >= 60
                            ? "Commendable Recitation"
                            : "Daily Abhyasa Recommended"}
                      </h4>
                      <p className="verdict-desc">
                        {accuracyScore >= 85
                          ? "Sanskrit phonemes and sandhi conjuncts pronounced with pristine clarity."
                          : accuracyScore >= 60
                            ? "Good chanting cadence. Tap highlighted syllables below to polish nuances."
                            : "Regular recitation strengthens breath control (pranayama) and phonetic precision."}
                      </p>

                      <div className="hud-stat-pills">
                        <span className="stat-pill pill-correct">
                          Pure: {assessmentResult.correct_count ?? assessmentResult.evaluations?.filter(e => e.status === "correct").length}
                        </span>
                        <span className="stat-pill pill-mispronounced">
                          Minor: {assessmentResult.mispronounced_count ?? assessmentResult.evaluations?.filter(e => e.status === "mispronounced").length}
                        </span>
                        <span className="stat-pill pill-incorrect">
                          Needs Work: {assessmentResult.incorrect_count ?? assessmentResult.evaluations?.filter(e => e.status === "incorrect").length}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Word-by-Word Heatmap */}
                  <div className="heatmap-section">
                    <div className="heatmap-header">
                      <h4 className="heatmap-title">Word-by-Word Chanting Heatmap</h4>
                      <span className="heatmap-hint">Tap any word to inspect phonetic accuracy &amp; comparison</span>
                    </div>

                    <div className="heatmap-words-grid">
                      {assessmentResult.evaluations?.map((ev, idx) => {
                        const isSelected = selectedWordIndex === idx;
                        return (
                          <div
                            key={idx}
                            className={`heatmap-word-pill status-${ev.status} ${isSelected ? "active-pill" : ""}`}
                            onClick={() => setSelectedWordIndex(isSelected ? null : idx)}
                          >
                            <span>{ev.word}</span>
                            <span style={{ fontSize: "0.74rem", opacity: 0.75, fontWeight: 700 }}>
                              {Math.round(ev.score)}%
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Word Detail Card (When a word is tapped) */}
                    {selectedEvaluation && (
                      <div className="word-detail-card">
                        <div className="word-detail-header">
                          <span className="detail-word-sanskrit">{selectedEvaluation.word}</span>
                          <span className={`detail-score-badge status-${selectedEvaluation.status}`}>
                            {selectedEvaluation.score}% Phonetic Match
                          </span>
                        </div>

                        <div className="word-detail-comparison">
                          <div className="comparison-box">
                            <span className="comparison-label">Scripture Target</span>
                            <span className="comparison-val">{selectedEvaluation.word}</span>
                            {selectedEvaluation.target_iast && (
                              <span className="comparison-iast">/{selectedEvaluation.target_iast}/</span>
                            )}
                          </div>

                          <div className="comparison-box">
                            <span className="comparison-label">Detected from Voice</span>
                            <span className="comparison-val">
                              {selectedEvaluation.spoken || "— (Omitted / Skipped)"}
                            </span>
                            {selectedEvaluation.spoken_iast && (
                              <span className="comparison-iast">/{selectedEvaluation.spoken_iast}/</span>
                            )}
                          </div>
                        </div>

                        <div className="detail-feedback-note">
                          {selectedEvaluation.status === "correct"
                            ? " Flawless Vedic articulation."
                            : selectedEvaluation.status === "mispronounced"
                              ? " Near pure recitation. Check vowel elongation or nasalisation (anusvara/visarga)."
                              : " Syllable missed or substituted. Listen to the audio model above to master its cadence."}
                        </div>
                      </div>
                    )}

                    {/* Recognized Speech Transcription */}
                    {assessmentResult.transcription && (
                      <div className="recognized-voice-box">
                        <span className="recognized-label">Sanskrit Speech Recognizer Output:</span>
                        <p className="recognized-text">&ldquo;{assessmentResult.transcription}&rdquo;</p>
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="hud-actions">
                    <button className="hud-btn hud-btn-retry" onClick={handleOpenChantStudio}>
                      <RefreshCw size={16} />
                      <span>Chant Again</span>
                    </button>
                    <button className="hud-btn hud-btn-close" onClick={() => setAssessmentResult(null)}>
                      Dismiss Analysis
                    </button>
                  </div>
                </div>
              </section>
            )}

            {activeBreakdown && activeBreakdown.length > 0 && (
              <section className="breakdown-section premium-glass">
                <div className="section-title-wrapper">
                  <h3 className="section-title">Word Breakdown</h3>
                  <div className="title-underline"></div>
                </div>
                <div className="breakdown-list">
                  {activeBreakdown.map((part, idx) => (
                    <div
                      key={idx}
                      className={`breakdown-part ${activePartIndex === idx ? "highlight-active" : ""}`}
                    >
                      <div className="part-header">
                        <span className="part-sanskrit">{stripBrackets(part.sanskrit_chunk)}</span>
                        <span className="part-english">{part.chunk_meaning || part.english_chunk}</span>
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

            {activeOverallMeaning && (
              <section className="meaning-section premium-glass stagger-up" style={{ animationDelay: "0.5s" }}>
                <div className="section-title-wrapper">
                  <h3 className="section-title">Overall Meaning</h3>
                  <div className="title-underline"></div>
                </div>
                <p className="overall-meaning-text">
                  <span className="first-letter">{activeOverallMeaning.charAt(0)}</span>
                  {activeOverallMeaning.slice(1)}
                </p>
              </section>
            )}
          </main>
        </div>
      </div>

      {/* Listen Modal */}
      {showAudioModal && createPortal(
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

            {activePartIndex >= 0 && activeBreakdown?.[activePartIndex] && (
              <div className="modal-active-chunk">
                <span className="chunk-sanskrit">
                  {stripBrackets(activeBreakdown[activePartIndex].sanskrit_chunk)}
                </span>
                <span className="chunk-english">
                  {activeBreakdown[activePartIndex].chunk_meaning || activeBreakdown[activePartIndex].english_chunk}
                </span>
              </div>
            )}
          </div>
        </div>,
        document.body
      )}

      {/* Speak / Chanting Studio Modal */}
      {showChantModal && createPortal(
        <div
          className="speak-modal-overlay"
          onClick={(e) => e.target === e.currentTarget && !isAnalyzing && handleCancelRecording()}
        >
          <div className="speak-modal-glass fade-in">
            {!isAnalyzing && (
              <button className="modal-close-btn" onClick={handleCancelRecording}>
                <X size={20} />
              </button>
            )}

            <div className="studio-header">
              <div className="studio-om">&#x950;</div>
              <h3 className="studio-title">Svara-Siddhi &bull; Chanting Studio</h3>
              <p className="studio-subtitle">
                Recite the shloka into your microphone with devotion and clarity
              </p>
            </div>

            {/* In-Studio Shloka Prompter */}
            <div className="studio-verse-card">
              <div className="studio-verse-sanskrit">{stripBrackets(shloka.text.sanskrit)}</div>
              <div className="studio-verse-ref">
                {shloka.source.replace(/([A-Z])/g, " $1").trim()} &bull; Adhyaya {shloka.chapter}, Verse {shloka.verse}
              </div>
            </div>

            {/* Error notice if mic or evaluation failed */}
            {assessmentError && (
              <div className="speak-error-banner">
                <div className="error-icon-wrapper">
                  <AlertCircle size={24} />
                </div>
                <div>
                  <h5 className="error-title">{assessmentErrorTitle}</h5>
                  <p className="error-message">{assessmentError}</p>
                </div>
              </div>
            )}

            {/* State A: Recording Live */}
            {isRecording && (
              <div className="studio-recording-session">
                <div className="recording-live-indicator">
                  <span className="pulse-dot"></span>
                  <span>Chanting &bull; {formatTime(recordingSeconds)}</span>
                </div>

                <div className="soundwave-visualizer">
                  <div className="soundwave-bar"></div>
                  <div className="soundwave-bar"></div>
                  <div className="soundwave-bar"></div>
                  <div className="soundwave-bar"></div>
                  <div className="soundwave-bar"></div>
                  <div className="soundwave-bar"></div>
                  <div className="soundwave-bar"></div>
                  <div className="soundwave-bar"></div>
                  <div className="soundwave-bar"></div>
                  <div className="soundwave-bar"></div>
                </div>

                <div className="recording-controls">
                  <button
                    className="studio-finish-btn"
                    onClick={handleStopRecording}
                  >
                    <Square size={16} fill="currentColor" />
                    <span>Finish &amp; Evaluate</span>
                  </button>
                  <button
                    className="studio-cancel-btn"
                    onClick={handleCancelRecording}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* State B: Analyzing Chanting */}
            {isAnalyzing && (
              <div className="studio-analyzing-container">
                <div className="mandala-spinner-wrapper">
                  <div className="mandala-spinner-ring"></div>
                  <span className="mandala-spinner-om">&#x950;</span>
                </div>
                <h4 className="analyzing-title">Analyzing Vedic Phonetics...</h4>
                <p className="analyzing-text">
                  Transcribing Sanskrit voice via Bhashini ASR &bull; Computing Needleman-Wunsch sequence alignment
                </p>
              </div>
            )}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}

export default Learn;
