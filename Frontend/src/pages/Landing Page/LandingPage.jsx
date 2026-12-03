import React from "react";
import { Link, useNavigate} from "react-router-dom";
import { SignedOut, SignedIn, UserButton } from "@clerk/clerk-react";
import { BookOpen } from "lucide-react";
import SwastikIcon from "../../components/SwastikIcon";
import LotusIcon from "../../components/LotusIcon";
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
    </div>
  );
}

export default LandingPage;
