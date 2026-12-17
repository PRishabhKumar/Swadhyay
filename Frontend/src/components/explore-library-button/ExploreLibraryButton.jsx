"use client";

import React from "react";
import "./styles/ExploreLibraryButton.css";
import { useNavigate } from "react-router-dom";

function PaperWriting({ illuminated = false }) {
  return (
    <svg
      className="explore-library-button__writing"
      viewBox="0 0 30 34"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <g stroke="#855027" strokeWidth="0.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 4h9m4 0h9M4 31h22" opacity="0.55" />
        {illuminated ? (
          <>
            <path d="M11 10h13m-13 3h11m-11 3h13M4 20h20M4 23h18M4 26h20M4 29h13" />
            <path d="M4 9.5h5v8H4z" stroke="#a34427" strokeWidth="1.15" />
            <path d="M5 11.5 6.5 13 8 11.5M5 15.5 6.5 14 8 15.5" stroke="#bc752c" />
            <path d="M13 3.5 15 5l2-1.5" stroke="#a34427" />
          </>
        ) : (
          <>
            <path d="M4 9h20M4 12h17M4 15h20M4 18h18M4 21h20M4 24h17M4 27h20" />
            <path d="M7 9h2m7 3h2m-8 3h2m8 3h2m-9 3h2m7 3h2m-8 3h2" stroke="#fce39a" strokeWidth="1.1" />
            <path d="M13 3.5 15 5l2-1.5" stroke="#a34427" />
          </>
        )}
      </g>
    </svg>
  );
}

function BookLeaf({ order }) {
  return (
    <span className={`explore-library-button__leaf explore-library-button__leaf--${order}`}>
      <span className="explore-library-button__leaf-motion">
        <span className="explore-library-button__leaf-face explore-library-button__leaf-face--front">
          <PaperWriting />
        </span>
        <span className="explore-library-button__leaf-face explore-library-button__leaf-face--back">
          <PaperWriting illuminated />
        </span>
        <span className="explore-library-button__leaf-edge" />
      </span>
    </span>
  );
}

/** Hover or keyboard focus reveals the animated book; the label remains accessible. */
export const ExploreLibraryButton = React.forwardRef(function ExploreLibraryButton(
  { label = "Explore Library", className = "", active = false, type = "button", disabled = false, to, ...props },
  ref,
) {
  // function to handle the click to redirect to the specified URL
  const navigator = useNavigate()
  const handleClick = ()=>{
    navigator(to)
  }
  return (
    <button
      {...props}
      ref={ref}
      type={type}
      disabled={disabled}
      className={["explore-library-button", className].filter(Boolean).join(" ")}
      data-active={active ? "true" : undefined}
      aria-label={props["aria-label"] ?? label}
      onClick={handleClick}
    >
      <span className="explore-library-button__label" aria-hidden="true">
        <svg
          className="explore-library-button__icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          focusable="false"
        >
          <path d="M12 5.2C9.7 3.7 6.3 3.1 2.5 4v15c3.8-.9 7.2-.3 9.5 1.2 2.3-1.5 5.7-2.1 9.5-1.2V4c-3.8-.9-7.2-.3-9.5 1.2Z" />
          <path d="M12 5.2v15" />
        </svg>
        <span>{label}</span>
      </span>

      <span className="explore-library-button__art" aria-hidden="true">
        <span className="explore-library-button__aura" />
        <span className="explore-library-button__shadow" />
        <span className="explore-library-button__scene">
          <span className="explore-library-button__book">
            <span className="explore-library-button__cover" />
            <span className="explore-library-button__page-stack explore-library-button__page-stack--left" />
            <span className="explore-library-button__page-stack explore-library-button__page-stack--right" />
            <span className="explore-library-button__paper explore-library-button__paper--left">
              <PaperWriting illuminated />
            </span>
            <span className="explore-library-button__paper explore-library-button__paper--right">
              <PaperWriting />
            </span>
            <span className="explore-library-button__spine" />
            <BookLeaf order="one" />
            <BookLeaf order="two" />
            <span className="explore-library-button__ribbon" />
          </span>
        </span>
      </span>
    </button>
  );
});

ExploreLibraryButton.displayName = "ExploreLibraryButton";

export default ExploreLibraryButton;
