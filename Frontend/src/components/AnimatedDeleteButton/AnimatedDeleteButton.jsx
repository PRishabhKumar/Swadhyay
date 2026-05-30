import React, { useRef, useLayoutEffect } from 'react';
import gsap from 'gsap';
import './AnimatedDeleteButton.css';

const AnimatedDeleteButton = ({ onClick, isDeleting, className = "" }) => {
  const buttonRef = useRef(null);
  const lidRef = useRef(null);
  const binRef = useRef(null);
  const textWrapperRef = useRef(null);
  const textRef = useRef(null);
  const tlRef = useRef(null);

  useLayoutEffect(() => {
    let ctx = gsap.context(() => {
      // 1. Initial Setups
      gsap.set(textWrapperRef.current, { width: 0, opacity: 0 });
      gsap.set(textRef.current, { rotationX: 90, transformOrigin: "top center", y: -15, opacity: 0 });
      gsap.set(buttonRef.current, { transformPerspective: 800 });

      // 2. Build the Motion Timeline (Slower as requested)
      tlRef.current = gsap.timeline({ paused: true })
        // Expand width with a smooth spring
        .to(textWrapperRef.current, {
          width: "auto",
          opacity: 1,
          duration: 0.8,
          ease: "back.out(1.2)"
        })
        // Swing the text down like a trapdoor
        .to(textRef.current, {
          rotationX: 0,
          y: 0,
          opacity: 1,
          color: '#ff3333',
          duration: 1.0,
          ease: "bounce.out"
        }, "<0.1")
        // Button glow
        .to(buttonRef.current, {
          backgroundColor: 'rgba(255, 30, 30, 0.15)',
          borderColor: 'rgba(255, 30, 30, 0.6)',
          boxShadow: '0 8px 25px rgba(255, 30, 30, 0.4)',
          duration: 0.6,
          ease: "power2.out"
        }, "<")
        // Pop the trash lid open
        .to(lidRef.current, {
          rotation: -45,
          y: -4,
          x: -2,
          transformOrigin: "left center",
          duration: 0.8,
          ease: "elastic.out(1, 0.4)"
        }, "<")
        // Tilt the bin back slightly
        .to(binRef.current, {
          rotation: 10,
          transformOrigin: "bottom center",
          duration: 0.8,
          ease: "back.out(1.5)"
        }, "<")
        // SVG Color Shift
        .to([lidRef.current, binRef.current], {
          stroke: '#ff3333',
          duration: 0.4
        }, "<");

    }, buttonRef);

    return () => ctx.revert();
  }, []);

  const handleMouseEnter = () => {
    if (!isDeleting && tlRef.current) tlRef.current.play();
  };

  const handleMouseLeave = () => {
    if (!isDeleting && tlRef.current) tlRef.current.reverse();
  };

  useLayoutEffect(() => {
    let ctx = gsap.context(() => {
      if (isDeleting) {
        if (tlRef.current) tlRef.current.pause();
        
        // Transition to deleting state
        gsap.to(textWrapperRef.current, { width: "auto", opacity: 1, duration: 0.3 });
        gsap.to(textRef.current, { rotationX: 0, y: 0, opacity: 1, color: '#ff8080', duration: 0.3 });
        gsap.to([lidRef.current, binRef.current], { stroke: '#ff8080', duration: 0.3 });

        // Aggressive crunching motion
        gsap.to(lidRef.current, {
          rotation: -10,
          y: -2,
          duration: 0.2,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut"
        });
        
        gsap.to(binRef.current, {
          y: 2,
          scaleY: 0.85,
          transformOrigin: "bottom center",
          duration: 0.2,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut"
        });

        gsap.to(buttonRef.current, {
          scale: 0.95,
          borderColor: 'rgba(255, 80, 80, 0.8)',
          backgroundColor: 'rgba(255, 80, 80, 0.2)',
          boxShadow: '0 0 30px rgba(255, 50, 50, 0.8)',
          duration: 0.6,
          repeat: -1,
          yoyo: true,
          ease: "power1.inOut"
        });
      }
      // Removed the else block with clearProps: "all" which was destroying the initial state setup
    }, buttonRef);
    return () => ctx.revert();
  }, [isDeleting]);

  return (
    <button
      ref={buttonRef}
      className={`animated-delete-btn ${className}`}
      onClick={onClick}
      disabled={isDeleting}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      title="Remove this verse"
    >
      <div className="delete-icon-wrapper">
        <svg 
          xmlns="http://www.w3.org/2000/svg" 
          width="18" height="18" 
          viewBox="0 0 24 24" 
          fill="none" 
          stroke="currentColor" 
          strokeWidth="2.5" 
          strokeLinecap="round" 
          strokeLinejoin="round"
        >
          {/* Lid Group (Line + Handle) */}
          <g ref={lidRef}>
            <path d="M3 6h18" />
            <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
          </g>
          {/* Bin Group (Body + Inner Lines) */}
          <g ref={binRef}>
            <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
            <line x1="10" y1="11" x2="10" y2="17" />
            <line x1="14" y1="11" x2="14" y2="17" />
          </g>
        </svg>
      </div>
      <div className="text-wrapper" ref={textWrapperRef}>
        <span className="delete-btn-text" ref={textRef} style={{ display: 'inline-block' }}>
          {isDeleting ? 'Removing...' : 'Remove'}
        </span>
      </div>
    </button>
  );
};

export default AnimatedDeleteButton;
