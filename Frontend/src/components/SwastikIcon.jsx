import React from "react";

const SwastikIcon = ({ size = 24, className = "" }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    style={{ display: "inline-block", verticalAlign: "middle" }}
  >
    {/* Center Horizontal Line */}
    <path d="M4 12h16" />
    {/* Center Vertical Line */}
    <path d="M12 4v16" />
    {/* Arms */}
    <path d="M20 12v8" /> {/* Right bottom arm */}
    <path d="M12 20H4" /> {/* Bottom left arm */}
    <path d="M4 12V4" /> {/* Left top arm */}
    <path d="M12 4h8" /> {/* Top right arm */}
    {/* Dots (Bindus) */}
    <circle cx="8" cy="8" r="0.8" fill="currentColor" stroke="none" />
    <circle cx="16" cy="8" r="0.8" fill="currentColor" stroke="none" />
    <circle cx="8" cy="16" r="0.8" fill="currentColor" stroke="none" />
    <circle cx="16" cy="16" r="0.8" fill="currentColor" stroke="none" />
  </svg>
);

export default SwastikIcon;
