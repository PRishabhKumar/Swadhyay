import React from "react";

const LotusIcon = ({ size = 24, className = "" }) => (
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
    {/* Center Petal */}
    <path d="M12 4c2.4 3 3.4 6.2 3.4 9.2 0 2.1-1.5 3.8-3.4 4.8-1.9-1-3.4-2.7-3.4-4.8C8.6 10.2 9.6 7 12 4Z" />
    {/* Left & Right Inner Petals */}
    <path d="M8.7 15.8C6.1 14.6 4.4 11.8 4.2 8.2c2.8.6 4.6 2.2 5.4 4.4" />
    <path d="M15.3 15.8c2.6-1.2 4.3-4 4.5-7.6-2.8.6-4.6 2.2-5.4 4.4" />
    {/* Base Petals */}
    <path d="M3 16.5c2.4 2.4 5.6 3.5 9 3.5s6.6-1.1 9-3.5" />
  </svg>
);

export default LotusIcon;
