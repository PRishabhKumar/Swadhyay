import React from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@clerk/clerk-react";
import { motion as Motion } from "motion/react";
import ExploreLibraryButton from "../../components/explore-library-button/ExploreLibraryButton";
import "./styles/LandingPage.css";

const heroEase = [0.22, 1, 0.36, 1];

function LandingPage() {
  const { isLoaded, isSignedIn } = useAuth();

  return (
    <div className="landing-container">
      {/* Animated Background Elements */}
      <div className="bg-glow"></div>
      <div className="bg-glow-2"></div>

      {/* Hero Section */}
      <section className="hero-section">
        <Motion.h1
          className="hero-title"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, ease: heroEase }}
        >
          Discover the Power
          <br />
          of Ancient Shlokas
        </Motion.h1>

        <Motion.p
          className="hero-subtitle"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, delay: 0.06, ease: heroEase }}
        >
          Immerse yourself in the profound wisdom of eternal mantras. Learn,
          chant, and elevate your consciousness through guided spiritual
          practice.
        </Motion.p>

        <Motion.div
          className="hero-cta-container"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.12, ease: heroEase }}
        >
          <div className="hero-auth-action">
            {!isLoaded ? (
              <span className="hero-auth-placeholder" role="status" aria-label="Loading account action" />
            ) : isSignedIn ? (
              <Link to="/home" className="primary-btn">Go to Dashboard</Link>
            ) : (
              <Link to="/sign-up" className="primary-btn">Begin Your Journey</Link>
            )}
          </div>
          <ExploreLibraryButton to="/library" />
        </Motion.div>
      </section>
    </div>
  );
}

export default LandingPage;
