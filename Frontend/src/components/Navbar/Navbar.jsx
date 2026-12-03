import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { 
  SignedIn, 
  SignedOut,
  UserButton
} from "@clerk/clerk-react";
import { BookOpen, Home, Globe, ChevronDown, Check } from 'lucide-react';
import SwastikIcon from "../SwastikIcon";
import DiyaIcon from "../DiyaIcon";
import {
  LANGUAGE_OPTIONS,
  getSelectedLanguage,
  setSelectedLanguageAndReload,
} from '../../utils/language';
import './Navbar.css';

function Navbar() {
  const location = useLocation();
  const [selectedLang] = useState(getSelectedLanguage);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const langDropdownRef = useRef(null);

  const activeLangOption =
    LANGUAGE_OPTIONS.find((opt) => opt.code === selectedLang) || LANGUAGE_OPTIONS[0];

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (langDropdownRef.current && !langDropdownRef.current.contains(e.target)) {
        setLangMenuOpen(false);
      }
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') setLangMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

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
            <DiyaIcon size={16} />
            <span>Jigyāsā</span>
            <span className="jigyasa-glow-dot"></span>
          </Link>
        </nav>

        <div className="nav-lang-dropdown" ref={langDropdownRef}>
          <button
            type="button"
            className={`nav-lang-trigger ${langMenuOpen ? 'is-open' : ''}`}
            onClick={() => setLangMenuOpen((prev) => !prev)}
            aria-haspopup="listbox"
            aria-expanded={langMenuOpen}
            aria-label="Select translation language"
          >
            <Globe size={15} className="nav-lang-globe" />
            <span>{activeLangOption.nativeLabel}</span>
            <ChevronDown size={14} className="nav-lang-chevron" />
          </button>

          {langMenuOpen && (
            <ul className="nav-lang-menu" role="listbox" aria-label="Available languages">
              {LANGUAGE_OPTIONS.map((option) => {
                const isSelected = option.code === selectedLang;
                return (
                  <li
                    key={option.code}
                    role="option"
                    aria-selected={isSelected}
                    aria-disabled={!option.available}
                    className={`nav-lang-option ${
                      option.available ? 'is-available' : 'is-disabled'
                    } ${isSelected ? 'is-selected' : ''}`}
                    onClick={() => {
                      if (option.available) {
                        setSelectedLanguageAndReload(option.code);
                      }
                    }}
                  >
                    <span className="nav-lang-option-text">
                      <span className="nav-lang-native">{option.nativeLabel}</span>
                      {option.nativeLabel !== option.label && (
                        <span className="nav-lang-en">{option.label}</span>
                      )}
                    </span>

                    {option.available && isSelected && (
                      <Check size={14} className="nav-lang-check" />
                    )}

                    {!option.available && (
                      <span className="nav-lang-coming-soon" role="tooltip">
                        Coming Soon
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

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
