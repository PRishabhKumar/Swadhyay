import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { 
  SignedIn, 
  SignedOut,
  UserButton
} from "@clerk/clerk-react";
import { BookOpen, Home, Sparkles } from 'lucide-react';
import SwastikIcon from "../SwastikIcon";
import './Navbar.css';

function Navbar() {
  const location = useLocation();

  return (
    <header className="home-header">
      <div className="nav-left-group">
        <Link to="/" className="logo-container-nav" title="Swadhyay - Vedic Wisdom">
          <div className="logo-icon-aura">
            <SwastikIcon size={26} />
          </div>
          <span className="logo-text">Swadhyay</span>
        </Link>

        <div className="nav-divider" aria-hidden="true"></div>

        <Link 
          to="/home" 
          className={`nav-pill-link homeButton ${location.pathname === '/home' ? 'active' : ''}`}
          title="Home Dashboard"
        >
          <Home size={16} />
          <span>Home</span>
        </Link>
      </div>

      <div className="header-actions">
        <nav className="nav-links-cluster" aria-label="Main Navigation">
          <Link 
            to="/library" 
            className={`nav-cluster-link ${location.pathname === '/library' ? 'active' : ''}`}
            title="Gyaan Kosha - Scripture Library"
          >
            <BookOpen size={15} />
            <span>Gyaan Kosha</span>
          </Link>

          <Link 
            to="/ask" 
            className={`nav-cluster-link nav-chat-link ${location.pathname === '/ask' ? 'active' : ''}`}
            title="Jigyasa - Scripture Inquiry & Dialogue"
          >
            <Sparkles size={15} />
            <span>Jigyāsā</span>
            <span className="jigyasa-glow-dot"></span>
          </Link>
        </nav>

        <SignedIn>
          <div className="nav-user-wrapper">
            <UserButton afterSignOutUrl="/" />
          </div>
        </SignedIn>

        <SignedOut>
          <div className="nav-auth-buttons">
            <Link to="/sign-in" className="nav-sign-in-btn">
              Sign In
            </Link>
            <Link to="/sign-up" className="nav-get-started-btn">
              <span>Get Started</span>
            </Link>
          </div>
        </SignedOut>
      </div>
    </header>
  );
}

export default Navbar;
