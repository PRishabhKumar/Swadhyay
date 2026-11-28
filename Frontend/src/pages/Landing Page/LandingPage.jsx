import React from "react";
import { Link, useNavigate} from "react-router-dom";
import { SignedOut, SignedIn, UserButton } from "@clerk/clerk-react";
import { BookOpen, Sparkles } from "lucide-react";
import SwastikIcon from "../../components/SwastikIcon";
import "./styles/LandingPage.css";

function LandingPage() {
  const navigator = useNavigate()
  return (
    <div className="landing-container">
      {/* Animated Background Elements */}
      <div className="bg-glow"></div>
      <div className="bg-glow-2"></div>

      {/* Hero Section */}
      <section className="hero-section">
        <div className="hero-badge">
          <Sparkles size={16} />
          <span>Embark on a Spiritual Journey</span>
        </div>

        <h1 className="hero-title">
          Discover the Power
          <br />
          of Ancient Shlokas
        </h1>

        <p className="hero-subtitle">
          Immerse yourself in the profound wisdom of eternal mantras. Learn,
          chant, and elevate your consciousness through guided spiritual
          practice.
        </p>

        <div className="hero-cta-container">
          <SignedOut>
            <Link to="/sign-up">
              <button className="primary-btn">Begin Your Journey</button>
            </Link>
          </SignedOut>
          <SignedIn>
            <Link to="/home">
              <button className="primary-btn">Go to Dashboard</button>
            </Link>
          </SignedIn>
          <Link to="/library">
            <button className="secondary-btn">
              <BookOpen size={20} />
              Explore Library
            </button>
          </Link>
        </div>
      </section>

      {/* Feature Highlights */}
      <section className="features-section">
        <div className="features-grid">
          <div className="feature-card">
            <div className="icon-wrapper">
              <BookOpen size={28} />
            </div>
            <h3>Authentic Texts</h3>
            <p>
              Access carefully curated collections of shlokas directly from
              original ancient scriptures with accurate translations.
            </p>
          </div>

          <div className="feature-card">
            <div className="icon-wrapper">
              <SwastikIcon size={28} />
            </div>
            <h3>Guided Chanting</h3>
            <p>
              Perfect your pronunciation with interactive audio guides and
              phonetic breakdowns for every single mantra.
            </p>
          </div>

          <div className="feature-card">
            <div className="icon-wrapper">
              <Sparkles size={28} />
            </div>
            <h3>Spiritual Growth</h3>
            <p>
              Track your learning progress and build a daily habit of
              mindfulness through consistent practice.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

export default LandingPage;
