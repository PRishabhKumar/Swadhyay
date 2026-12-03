import React from "react";

const DiyaIcon = ({ size = 24, className = "" }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    style={{ display: "inline-block", verticalAlign: "middle" }}
  >
    {/* Flame */}
    <path d="M12 3c1.9 2.4 2.8 4.4 2.8 6a2.8 2.8 0 1 1-5.6 0c0-1.6.9-3.6 2.8-6Z" />
    {/* Lamp Bowl */}
    <path d="M4 14h16l-1.5 3.2A4.5 4.5 0 0 1 14.4 20H9.6a4.5 4.5 0 0 1-4.1-2.8L4 14Z" />
    {/* Base */}
    <path d="M8.5 21.5h7" />
  </svg>
);

export default DiyaIcon;
