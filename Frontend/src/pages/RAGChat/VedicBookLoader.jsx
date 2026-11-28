import React, { useEffect, useState } from "react";
import "./VedicBookLoader.css";

const PIPELINE_STAGES = [
  { label: "Opening sacred Vedic scriptures…", sub: "Connecting to Gyaan Kosha library" },
  { label: "Retrieving relevant Shlokas & verses…", sub: "Vector search & semantic retrieval" },
  { label: "Contemplating sacred context…", sub: "Jigyāsā context harmonization" },
  { label: "Inscribing divine response…", sub: "Synthesizing answer from scriptures" },
];

export default function VedicBookLoader() {
  const [stageIndex, setStageIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setStageIndex((prev) => (prev + 1) % PIPELINE_STAGES.length);
    }, 2400);
    return () => clearInterval(interval);
  }, []);

  const currentStage = PIPELINE_STAGES[stageIndex];

  return (
    <div className="vedic-loader-container">
      <div className="vedic-loader-book-wrap">
        {/* Divine Aura Glow */}
        <div className="vedic-aura"></div>

        {/* 3D Animated Sacred Book */}
        <div className="vedic-book">
          {/* Back Cover */}
          <div className="book-cover book-cover-back"></div>

          {/* Static Left Page */}
          <div className="book-page book-page-left">
            <div className="page-ornament top-ornament">卐</div>
            <div className="page-lines">
              <span className="page-line wide highlight"></span>
              <span className="page-line mid"></span>
              <span className="page-line short"></span>
              <span className="page-line wide"></span>
              <span className="page-line mid"></span>
            </div>
            <div className="page-shloka-symbol">ॐ</div>
          </div>

          {/* Flipping Leaf 1 */}
          <div className="book-leaf leaf-1">
            <div className="leaf-face leaf-front">
              <div className="page-lines">
                <span className="page-line wide"></span>
                <span className="page-line short"></span>
                <span className="page-line mid"></span>
              </div>
            </div>
            <div className="leaf-face leaf-back">
              <div className="page-lines">
                <span className="page-line mid"></span>
                <span className="page-line wide"></span>
              </div>
            </div>
          </div>

          {/* Flipping Leaf 2 */}
          <div className="book-leaf leaf-2">
            <div className="leaf-face leaf-front">
              <div className="page-lines">
                <span className="page-line mid"></span>
                <span className="page-line wide"></span>
                <span className="page-line short"></span>
              </div>
            </div>
            <div className="leaf-face leaf-back">
              <div className="page-lines">
                <span className="page-line wide"></span>
                <span className="page-line mid"></span>
              </div>
            </div>
          </div>

          {/* Flipping Leaf 3 */}
          <div className="book-leaf leaf-3">
            <div className="leaf-face leaf-front">
              <div className="page-lines">
                <span className="page-line wide"></span>
                <span className="page-line short"></span>
              </div>
            </div>
            <div className="leaf-face leaf-back">
              <div className="page-lines">
                <span className="page-line mid"></span>
                <span className="page-line wide"></span>
              </div>
            </div>
          </div>

          {/* Static Right Page */}
          <div className="book-page book-page-right">
            <div className="page-ornament top-ornament">卐</div>
            <div className="page-lines">
              <span className="page-line wide"></span>
              <span className="page-line mid"></span>
              <span className="page-line wide highlight"></span>
              <span className="page-line short"></span>
              <span className="page-line mid"></span>
            </div>
            <div className="page-shloka-symbol">॥</div>
          </div>

          {/* Front Cover Spine / Edge */}
          <div className="book-spine"></div>
        </div>
      </div>

      {/* Status & Pipeline Stage Details */}
      <div className="vedic-loader-info">
        <div className="vedic-status-badge">
          <span className="sacred-dot"></span>
          <span className="stage-title">{currentStage.label}</span>
        </div>
        <span className="stage-sub">{currentStage.sub}</span>

        {/* Progress Pipeline Dots */}
        <div className="pipeline-dots">
          {PIPELINE_STAGES.map((s, idx) => (
            <span
              key={idx}
              className={`pipeline-dot ${idx === stageIndex ? "active" : idx < stageIndex ? "passed" : ""}`}
              title={s.label}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
