import React, { useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, ChevronDown, ChevronUp, Scroll, Sparkles } from "lucide-react";
import VedicMarkdown from "../../components/VedicMarkdown/VedicMarkdown";
import "./ParchmentScroll.css";

/* Ornate Wooden Spindle Rod SVG matching the reference image's carved wood finials */
function WoodenSpindle({ side }) {
  return (
    <div className={`scroll-wooden-spindle spindle-${side}`} aria-hidden="true">
      {/* Top carved finial */}
      <svg className="spindle-finial finial-top" viewBox="0 0 36 70" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path
          d="M18 2C13 2 9 7 9 12C9 16 12 19 14 22C11 24 6 28 6 34C6 40 10 44 14 46C13 48 11 51 11 55C11 60 14 64 18 64C22 64 25 60 25 55C25 51 23 48 22 46C26 44 30 40 30 34C30 28 25 24 22 22C24 19 27 16 27 12C27 7 23 2 18 2Z"
          fill="url(#woodGrad)"
        />
        <ellipse cx="18" cy="66" rx="14" ry="4" fill="url(#ringGrad)" />
        <defs>
          <linearGradient id="woodGrad" x1="6" y1="2" x2="30" y2="64" gradientUnits="userSpaceOnUse">
            <stop stopColor="#693315" />
            <stop offset="0.3" stopColor="#8d4b24" />
            <stop offset="0.6" stopColor="#4e210a" />
            <stop offset="1" stopColor="#2c1103" />
          </linearGradient>
          <linearGradient id="ringGrad" x1="4" y1="64" x2="32" y2="68" gradientUnits="userSpaceOnUse">
            <stop stopColor="#431c0a" />
            <stop offset="0.5" stopColor="#a35f33" />
            <stop offset="1" stopColor="#250d03" />
          </linearGradient>
        </defs>
      </svg>

      {/* Central wooden dowel with curled parchment layer */}
      <div className="spindle-roller-core">
        <div className="spindle-rolled-paper"></div>
      </div>

      {/* Bottom carved finial */}
      <svg className="spindle-finial finial-bottom" viewBox="0 0 36 70" fill="none" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="18" cy="4" rx="14" ry="4" fill="url(#ringGradBot)" />
        <path
          d="M18 68C13 68 9 63 9 58C9 54 12 51 14 48C11 46 6 42 6 36C6 30 10 26 14 24C13 22 11 19 11 15C11 10 14 6 18 6C22 6 25 10 25 15C25 19 23 22 22 24C26 26 30 30 30 36C30 42 25 46 22 48C24 51 27 54 27 58C27 63 23 68 18 68Z"
          fill="url(#woodGradBot)"
        />
        <defs>
          <linearGradient id="woodGradBot" x1="6" y1="6" x2="30" y2="68" gradientUnits="userSpaceOnUse">
            <stop stopColor="#693315" />
            <stop offset="0.3" stopColor="#8d4b24" />
            <stop offset="0.6" stopColor="#4e210a" />
            <stop offset="1" stopColor="#2c1103" />
          </linearGradient>
          <linearGradient id="ringGradBot" x1="4" y1="2" x2="32" y2="6" gradientUnits="userSpaceOnUse">
            <stop stopColor="#431c0a" />
            <stop offset="0.5" stopColor="#a35f33" />
            <stop offset="1" stopColor="#250d03" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}

export default function ParchmentScroll({
  response,
  sources = [],
  turnMeta = null,
  timestamp,
  defaultOpen = true,
}) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [isClosing, setIsClosing] = useState(false);

  const handleClose = () => {
    setIsClosing(true);
    setTimeout(() => {
      setIsOpen(false);
      setIsClosing(false);
    }, 550); // Matches the rollUpSheetBothSides animation duration
  };

  const handleOpen = () => {
    setIsOpen(true);
  };

  // Clean preview snippet for collapsed scroll (stripping raw markdown syntax)
  const snippet = response
    ? response.replace(/[#*`_~>[\]]/g, "").replace(/\s+/g, " ").slice(0, 95).trim() + (response.length > 95 ? "…" : "")
    : "Vedic Scripture Wisdom";

  if (!isOpen) {
    return (
      <div className="collapsed-scroll-wrapper">
        <button
          className="collapsed-scroll-card"
          onClick={handleOpen}
          title="Click to unroll the scripture scroll"
          aria-expanded="false"
        >
          <div className="collapsed-scroll-icon-wrap">
            <Scroll className="collapsed-scroll-icon" size={20} />
            <span className="collapsed-scroll-seal">ॐ</span>
          </div>

          <div className="collapsed-scroll-info">
            <div className="collapsed-scroll-title-bar">
              <span className="collapsed-scroll-title">Jigyāsā • Scroll of Wisdom</span>
              {sources?.length > 0 && (
                <span className="collapsed-scroll-source-count">
                  {sources.length} {sources.length === 1 ? "verse cited" : "verses cited"}
                </span>
              )}
            </div>
            <p className="collapsed-scroll-snippet">{snippet}</p>
          </div>

          <div className="collapsed-scroll-action">
            <span>Unroll Scroll</span>
            <ChevronDown size={17} />
          </div>
        </button>
      </div>
    );
  }

  return (
    <div className={`parchment-scroll-container ${isClosing ? "scroll-collapsing" : "scroll-expanding"}`}>
      {/* Scroll Unfurled Assembly - Rolls open outwards from both sides */}
      <div className="parchment-assembly">
        {/* Left Wooden Spindle Rod */}
        <WoodenSpindle side="left" />

        {/* Center Parchment Body with expanding width and paper curl shadows */}
        <div className="parchment-sheet">
          {/* Paper curl shadow off left spindle */}
          <div className="parchment-curl-shadow curl-left"></div>

          {/* Deckled Torn Top Edge */}
          <div className="parchment-deckle-top"></div>

          {/* Inner Content Area centered so content expands from center outwards */}
          <div className="parchment-content-wrapper">
            <div className="parchment-inner">
              {/* Header with Sacred Emblem & Roll-Up Toggle */}
              <div className="parchment-header">
                <div className="parchment-sacred-seal">
                  <span className="sacred-seal-symbol">ॐ</span>
                  <div className="sacred-seal-text">
                    <span className="sacred-seal-title">जिज्ञासा • JIGYĀSĀ</span>
                    <span className="sacred-seal-subtitle">Scripture Inquiry & Revelation</span>
                  </div>
                </div>

                <button
                  className="scroll-close-button"
                  onClick={handleClose}
                  title="Roll up the scroll from both sides"
                  aria-label="Roll up the scroll"
                >
                  <span>Roll Up</span>
                  <ChevronUp size={16} />
                </button>
              </div>

              {/* Sacred Divider */}
              <div className="parchment-divider">
                <span className="divider-line"></span>
                <span className="divider-emblem">॥ श्री ॥</span>
                <span className="divider-line"></span>
              </div>

              {/* LLM Response Content with Zero-Dependency Markdown Renderer */}
              <div className="parchment-body-text">
                <VedicMarkdown content={response} />
              </div>

              {/* Referenced Shlokas / Sources Section */}
              {sources && sources.length > 0 && (
                <div className="parchment-sources-section">
                  <div className="parchment-sources-title">
                    <BookOpen size={16} />
                    <span>Referenced Shlokas & Sacred Sources</span>
                  </div>

                  <div className="parchment-sources-grid">
                    {sources.map((source, index) => (
                      <Link
                        key={source.id || index}
                        to={`/learn/${source.id}`}
                        className="parchment-source-card"
                      >
                        <div className="source-card-badge">[S{index + 1}]</div>
                        <div className="source-card-details">
                          <span className="source-card-name">
                            {source.source || "Scripture"}
                          </span>
                          {(source.chapter !== undefined && source.verse !== undefined) && (
                            <span className="source-card-verse">
                              Chapter {source.chapter}, Verse {source.verse}
                            </span>
                          )}
                        </div>
                        <Sparkles size={14} className="source-card-icon" />
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* Bottom Done Reading Action & Close */}
              <div className="parchment-footer">
                <div className="parchment-divider">
                  <span className="divider-line"></span>
                  <span className="divider-emblem">ॐ शान्तिः शान्तिः शान्तिः</span>
                  <span className="divider-line"></span>
                </div>

                <div className="parchment-footer-actions">
                  <button
                    className="parchment-done-button"
                    onClick={handleClose}
                    title="Done reading — roll up this scroll from both sides"
                  >
                    <Scroll size={17} />
                    <span>Done Reading • Roll Up Scroll</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Deckled Torn Bottom Edge */}
          <div className="parchment-deckle-bottom"></div>

          {/* Paper curl shadow off right spindle */}
          <div className="parchment-curl-shadow curl-right"></div>
        </div>

        {/* Right Wooden Spindle Rod */}
        <WoodenSpindle side="right" />
      </div>
    </div>
  );
}
