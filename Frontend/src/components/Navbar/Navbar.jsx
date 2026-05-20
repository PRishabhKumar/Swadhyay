import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { 
  SignedIn, 
  SignedOut, 
  UserButton, 
  SignInButton 
} from "@clerk/clerk-react";
import { Book, Home, BookOpen, Flame } from 'lucide-react';
import SwastikIcon from "../SwastikIcon";
import './Navbar.css';

function Navbar() {
  const location = useLocation();

  return (
    <header className="home-header">
      <Link to="/home" className="logo-container-nav">
        <SwastikIcon size={28} />
        <span>Swadhyay</span>
      </Link>
      <div className="header-actions">
         <Link to="/library" className={`dashboard-link ${location.pathname === '/library' ? 'active' : ''}`}>Library</Link>
         <SignedIn>
            <UserButton afterSignOutUrl="/" />
         </SignedIn>
      </div>
    </header>
  );
}

export default Navbar;
