import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useUser, UserButton } from "@clerk/clerk-react";
import { 
  BookOpen, 
  Sparkles, 
  Flame, 
  PlayCircle, 
  Library, 
  Target, 
  Award, 
  ArrowRight 
} from "lucide-react";
import SwastikIcon from "../../components/SwastikIcon";
import "./Home.css";

function Home() {
  const { user, isLoaded } = useUser();
  const [greeting, setGreeting] = useState("");

  useEffect(() => {
    const hour = new Date().getHours();
    if (hour < 12) setGreeting("Suprabhat"); // Good Morning in Hindi/Sanskrit
    else if (hour < 18) setGreeting("Shubh Dophar"); // Good Afternoon
    else setGreeting("Shubh Sandhya"); // Good Evening
  }, []);

  return (
    <div className="home-container">
      {/* Background Ambience Elements */}
      <div className="bg-glow"></div>
      <div className="bg-glow-2"></div>
      
      {/* Top Navigation */}
      <header className="home-header">
        <Link to="/" className="logo-container-nav">
          <SwastikIcon size={28} />
          <span>Swadhyay</span>
        </Link>
        <div className="header-actions">
           <Link to="/library" className="dashboard-link">Library</Link>
           {isLoaded && <UserButton afterSignOutUrl="/" />}
        </div>
      </header>

      {/* Main Content Area */}
      <main className="home-main">
        {/* Welcome Section */}
        <section className="welcome-section fade-in">
          <div className="welcome-text">
            <h2>{greeting}, <span className="highlight-text">{user?.firstName || "Seeker"}</span></h2>
            <p>Welcome back to your spiritual journey.</p>
          </div>
          <div className="streak-badge float-anim">
            <Flame size={20} className="flame-icon" />
            <span>3 Day Streak</span>
          </div>
        </section>

        {/* Shloka of the Day - Hero Card */}
        <section className="shloka-of-day fade-in delay-1">
           <div className="shloka-card-inner glass-panel">
              <div className="card-header">
                <Sparkles size={16} />
                <span>Shloka of the Day</span>
              </div>
              <h3 className="sanskrit-text">कर्मण्येवाधिकारस्ते मा फलेषु कदाचन।</h3>
              <p className="translation-text">
                "You have a right to perform your prescribed duty, but you are not entitled to the fruits of action."
              </p>
              <div className="card-footer">
                 <span className="source-text">— Bhagavad Gita 2.47</span>
                 <button className="home-primary-btn sm-btn">
                   <PlayCircle size={18} />
                   Chant Now
                 </button>
              </div>
           </div>
        </section>

        {/* Quick Stats Grid */}
        <section className="stats-grid fade-in delay-2">
           <div className="stat-card glass-panel">
              <BookOpen size={28} className="stat-icon" />
              <div className="stat-info">
                 <span className="stat-value">12</span>
                 <span className="stat-label">Shlokas Mastered</span>
              </div>
           </div>
           <div className="stat-card glass-panel">
              <Target size={28} className="stat-icon" />
              <div className="stat-info">
                 <span className="stat-value">85%</span>
                 <span className="stat-label">Accuracy Score</span>
              </div>
           </div>
           <div className="stat-card glass-panel">
              <Award size={28} className="stat-icon" />
              <div className="stat-info">
                 <span className="stat-value">Novice</span>
                 <span className="stat-label">Current Rank</span>
              </div>
           </div>
        </section>

        {/* Action Cards / Modules */}
        <section className="modules-grid fade-in delay-3">
            <Link to="/library" className="module-card glass-panel">
               <div className="module-content">
                 <div className="module-icon-wrapper">
                    <Library size={28} />
                 </div>
                 <h3>Explore Library</h3>
                 <p>Browse through ancient scriptures and mantras.</p>
               </div>
               <ArrowRight className="action-arrow" size={24} />
            </Link>

            <Link to="/practice" className="module-card glass-panel">
               <div className="module-content">
                 <div className="module-icon-wrapper">
                    <PlayCircle size={28} />
                 </div>
                 <h3>Resume Practice</h3>
                 <p>Continue from where you left off yesterday.</p>
               </div>
               <ArrowRight className="action-arrow" size={24} />
            </Link>
        </section>

      </main>
    </div>
  );
}

export default Home;